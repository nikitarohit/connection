// controllers/messageController.js

const pool = require("../db");

// GET /api/messages — all conversations (inbox)
exports.getConversations = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT DISTINCT ON (other_user)
        CASE WHEN m.sender_id=$1 THEN m.receiver_id ELSE m.sender_id END AS other_user,
        u.name, u.avatar_url, u.title,
        m.content AS last_message,
        m.created_at AS last_message_time,
        m.is_read,
        (SELECT COUNT(*) FROM messages WHERE receiver_id=$1 AND sender_id=other_user AND is_read=false) AS unread_count
       FROM messages m
       JOIN users u ON u.id = CASE WHEN m.sender_id=$1 THEN m.receiver_id ELSE m.sender_id END
       WHERE m.sender_id=$1 OR m.receiver_id=$1
       ORDER BY other_user, m.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// GET /api/messages/:userId — conversation with a user
exports.getConversation = async (req, res) => {
  try {
    const { userId } = req.params;

    // Mark as read
    await pool.query(
      "UPDATE messages SET is_read=true WHERE sender_id=$1 AND receiver_id=$2 AND is_read=false",
      [userId, req.user.id]
    );

    const result = await pool.query(
      `SELECT m.*, u.name AS sender_name, u.avatar_url AS sender_avatar
       FROM messages m JOIN users u ON u.id=m.sender_id
       WHERE (m.sender_id=$1 AND m.receiver_id=$2)
          OR (m.sender_id=$2 AND m.receiver_id=$1)
       ORDER BY m.created_at ASC
       LIMIT 100`,
      [req.user.id, userId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// POST /api/messages/:userId — send a message (REST fallback, prefer WebSocket)
exports.sendMessage = async (req, res) => {
  try {
    const { content } = req.body;
    if (!content?.trim())
      return res.status(400).json({ error: "Message cannot be empty" });

    const result = await pool.query(
      `INSERT INTO messages (sender_id, receiver_id, content)
       VALUES ($1, $2, $3) RETURNING *`,
      [req.user.id, req.params.userId, content.trim()]
    );

    await pool.query(
      "INSERT INTO notifications (user_id, type, from_user_id, reference_id) VALUES ($1, 'message', $2, $3)",
      [req.params.userId, req.user.id, result.rows[0].id]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};
