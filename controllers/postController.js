// controllers/postController.js

const pool = require("../db");

// GET /api/posts/feed — posts from connections + follows + own
exports.getFeed = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const result = await pool.query(
      `SELECT p.*, u.name AS author_name, u.title AS author_title, u.avatar_url AS author_avatar,
        (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count,
        EXISTS(SELECT 1 FROM post_likes WHERE post_id=p.id AND user_id=$1) AS liked_by_me
       FROM posts p
       JOIN users u ON u.id = p.author_id
       WHERE p.author_id = $1
         OR (p.is_public = true AND (
           p.author_id IN (
             SELECT CASE WHEN requester_id=$1 THEN receiver_id ELSE requester_id END
             FROM connections WHERE (requester_id=$1 OR receiver_id=$1) AND status='accepted'
           )
           OR p.author_id IN (SELECT following_id FROM follows WHERE follower_id=$1)
         ))
       ORDER BY p.created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.user.id, limit, offset]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// POST /api/posts
exports.createPost = async (req, res) => {
  try {
    const { content, is_public = true } = req.body;
    if (!content?.trim())
      return res.status(400).json({ error: "Content is required" });

    const result = await pool.query(
      `INSERT INTO posts (author_id, content, is_public)
       VALUES ($1, $2, $3)
       RETURNING *, (SELECT name FROM users WHERE id=$1) AS author_name`,
      [req.user.id, content.trim(), is_public]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// DELETE /api/posts/:id
exports.deletePost = async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM posts WHERE id=$1 AND author_id=$2 RETURNING id",
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "Post not found or not authorized" });
    res.json({ message: "Post deleted" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// POST /api/posts/:id/like
exports.likePost = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await pool.query(
      "SELECT id FROM post_likes WHERE user_id=$1 AND post_id=$2",
      [req.user.id, id]
    );

    if (existing.rows.length > 0) {
      // Unlike
      await pool.query("DELETE FROM post_likes WHERE user_id=$1 AND post_id=$2", [req.user.id, id]);
      await pool.query("UPDATE posts SET likes_count = likes_count - 1 WHERE id=$1", [id]);
      return res.json({ liked: false });
    } else {
      // Like
      await pool.query("INSERT INTO post_likes (user_id, post_id) VALUES ($1, $2)", [req.user.id, id]);
      await pool.query("UPDATE posts SET likes_count = likes_count + 1 WHERE id=$1", [id]);

      // Notify post author
      const post = await pool.query("SELECT author_id FROM posts WHERE id=$1", [id]);
      if (post.rows[0]?.author_id !== req.user.id) {
        await pool.query(
          "INSERT INTO notifications (user_id, type, from_user_id, reference_id) VALUES ($1, 'like', $2, $3)",
          [post.rows[0].author_id, req.user.id, id]
        );
      }
      return res.json({ liked: true });
    }
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// GET /api/posts/:id/comments
exports.getComments = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, u.name AS author_name, u.avatar_url AS author_avatar
       FROM comments c JOIN users u ON u.id = c.author_id
       WHERE c.post_id = $1 ORDER BY c.created_at ASC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// POST /api/posts/:id/comments
exports.addComment = async (req, res) => {
  try {
    const { content } = req.body;
    if (!content?.trim())
      return res.status(400).json({ error: "Comment cannot be empty" });

    const result = await pool.query(
      `INSERT INTO comments (post_id, author_id, content) VALUES ($1, $2, $3)
       RETURNING *, (SELECT name FROM users WHERE id=$2) AS author_name`,
      [req.params.id, req.user.id, content.trim()]
    );

    // Notify post author
    const post = await pool.query("SELECT author_id FROM posts WHERE id=$1", [req.params.id]);
    if (post.rows[0]?.author_id !== req.user.id) {
      await pool.query(
        "INSERT INTO notifications (user_id, type, from_user_id, reference_id) VALUES ($1, 'comment', $2, $3)",
        [post.rows[0].author_id, req.user.id, req.params.id]
      );
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// POST /api/posts/:id/share
exports.sharePost = async (req, res) => {
  try {
    await pool.query(
      "INSERT INTO shares (user_id, post_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [req.user.id, req.params.id]
    );
    await pool.query("UPDATE posts SET shares_count = shares_count + 1 WHERE id=$1", [req.params.id]);
    res.json({ shared: true });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// GET /api/users/:userId/posts
exports.getUserPosts = async (req, res) => {
  try {
    const isOwn = req.params.userId === req.user.id;
    const result = await pool.query(
      `SELECT p.*, u.name AS author_name, u.avatar_url AS author_avatar,
        (SELECT COUNT(*) FROM comments WHERE post_id=p.id) AS comments_count,
        EXISTS(SELECT 1 FROM post_likes WHERE post_id=p.id AND user_id=$1) AS liked_by_me
       FROM posts p JOIN users u ON u.id=p.author_id
       WHERE p.author_id=$2 ${isOwn ? "" : "AND p.is_public=true"}
       ORDER BY p.created_at DESC`,
      [req.user.id, req.params.userId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};
