// controllers/userController.js

const pool = require("../db");

// GET /api/users/:id
exports.getProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.title, u.company, u.bio, u.avatar_url, u.cover_color, u.created_at,
        (SELECT COUNT(*) FROM connections WHERE (requester_id = u.id OR receiver_id = u.id) AND status = 'accepted') AS connections_count,
        (SELECT COUNT(*) FROM follows WHERE following_id = u.id) AS followers_count,
        (SELECT COUNT(*) FROM follows WHERE follower_id = u.id) AS following_count,
        (SELECT COUNT(*) FROM posts WHERE author_id = u.id AND is_public = true) AS posts_count
       FROM users u WHERE u.id = $1`,
      [id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "User not found" });

    const user = result.rows[0];

    // Check if current user is connected/following
    const [connRow, followRow] = await Promise.all([
      pool.query(
        `SELECT status FROM connections WHERE (requester_id=$1 AND receiver_id=$2) OR (requester_id=$2 AND receiver_id=$1)`,
        [req.user.id, id]
      ),
      pool.query(
        `SELECT id FROM follows WHERE follower_id=$1 AND following_id=$2`,
        [req.user.id, id]
      ),
    ]);

    user.connection_status = connRow.rows[0]?.status || null;
    user.is_following = followRow.rows.length > 0;

    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// PUT /api/users/me
exports.updateProfile = async (req, res) => {
  try {
    const { name, title, company, bio, cover_color } = req.body;
    const result = await pool.query(
      `UPDATE users SET name=COALESCE($1,name), title=COALESCE($2,title), company=COALESCE($3,company),
       bio=COALESCE($4,bio), cover_color=COALESCE($5,cover_color), updated_at=NOW()
       WHERE id=$6
       RETURNING id, name, email, title, company, bio, avatar_url, cover_color`,
      [name, title, company, bio, cover_color, req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// GET /api/users/search?q=name
exports.search = async (req, res) => {
  try {
    const q = `%${req.query.q || ""}%`;
    const result = await pool.query(
      `SELECT id, name, title, company, avatar_url FROM users
       WHERE (name ILIKE $1 OR title ILIKE $1 OR company ILIKE $1) AND id != $2
       LIMIT 20`,
      [q, req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// GET /api/users — all users (for network tab)
exports.getAllUsers = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.title, u.company, u.avatar_url,
        (SELECT COUNT(*) FROM connections WHERE (requester_id=u.id OR receiver_id=u.id) AND status='accepted') AS connections_count
       FROM users u WHERE u.id != $1 ORDER BY u.created_at DESC LIMIT 50`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};
