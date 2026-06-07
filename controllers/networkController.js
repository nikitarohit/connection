// controllers/networkController.js

const pool = require("../db");

// POST /api/connections/request/:userId
exports.sendRequest = async (req, res) => {
  try {
    const { userId } = req.params;
    if (userId === req.user.id)
      return res.status(400).json({ error: "Cannot connect with yourself" });

    const existing = await pool.query(
      `SELECT id, status FROM connections
       WHERE (requester_id=$1 AND receiver_id=$2) OR (requester_id=$2 AND receiver_id=$1)`,
      [req.user.id, userId]
    );
    if (existing.rows.length > 0)
      return res.status(409).json({ error: "Connection already exists", status: existing.rows[0].status });

    await pool.query(
      "INSERT INTO connections (requester_id, receiver_id, status) VALUES ($1, $2, 'pending')",
      [req.user.id, userId]
    );

    await pool.query(
      "INSERT INTO notifications (user_id, type, from_user_id) VALUES ($1, 'connection', $2)",
      [userId, req.user.id]
    );

    res.status(201).json({ message: "Connection request sent" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// PUT /api/connections/accept/:userId
exports.acceptRequest = async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE connections SET status='accepted'
       WHERE requester_id=$1 AND receiver_id=$2 AND status='pending'
       RETURNING *`,
      [req.params.userId, req.user.id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "Request not found" });

    await pool.query(
      "INSERT INTO notifications (user_id, type, from_user_id) VALUES ($1, 'connection_accepted', $2)",
      [req.params.userId, req.user.id]
    );

    res.json({ message: "Connection accepted" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// DELETE /api/connections/:userId — disconnect or reject
exports.removeConnection = async (req, res) => {
  try {
    await pool.query(
      `DELETE FROM connections
       WHERE (requester_id=$1 AND receiver_id=$2) OR (requester_id=$2 AND receiver_id=$1)`,
      [req.user.id, req.params.userId]
    );
    res.json({ message: "Connection removed" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// GET /api/connections — my connections list
exports.getMyConnections = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.title, u.company, u.avatar_url,
        c.status, c.created_at AS connected_at
       FROM connections c
       JOIN users u ON u.id = CASE WHEN c.requester_id=$1 THEN c.receiver_id ELSE c.requester_id END
       WHERE (c.requester_id=$1 OR c.receiver_id=$1) AND c.status='accepted'
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// GET /api/connections/pending — incoming requests
exports.getPendingRequests = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.title, u.avatar_url, c.created_at
       FROM connections c JOIN users u ON u.id=c.requester_id
       WHERE c.receiver_id=$1 AND c.status='pending'
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// POST /api/follows/:userId
exports.toggleFollow = async (req, res) => {
  try {
    const { userId } = req.params;
    if (userId === req.user.id)
      return res.status(400).json({ error: "Cannot follow yourself" });

    const existing = await pool.query(
      "SELECT id FROM follows WHERE follower_id=$1 AND following_id=$2",
      [req.user.id, userId]
    );

    if (existing.rows.length > 0) {
      await pool.query("DELETE FROM follows WHERE follower_id=$1 AND following_id=$2", [req.user.id, userId]);
      return res.json({ following: false });
    } else {
      await pool.query("INSERT INTO follows (follower_id, following_id) VALUES ($1, $2)", [req.user.id, userId]);
      await pool.query(
        "INSERT INTO notifications (user_id, type, from_user_id) VALUES ($1, 'follow', $2)",
        [userId, req.user.id]
      );
      return res.json({ following: true });
    }
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};
