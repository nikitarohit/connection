// server.js — Main entry point

require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const pool = require("./db");
const routes = require("./routes");

const app = express();
const server = http.createServer(app);

// ─── SOCKET.IO (Real-time messaging) ────────────
const io = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || "http://localhost:3000", credentials: true },
});

// Authenticate socket connections
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error("No token"));
  try {
    socket.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    next(new Error("Invalid token"));
  }
});

const onlineUsers = new Map(); // userId -> socketId

io.on("connection", (socket) => {
  const userId = socket.user.id;
  onlineUsers.set(userId, socket.id);
  socket.join(`user:${userId}`);
  console.log(`✅ User connected: ${socket.user.name}`);

  // Send a real-time message
  socket.on("send_message", async ({ receiverId, content }) => {
    if (!content?.trim()) return;
    try {
      const result = await pool.query(
        "INSERT INTO messages (sender_id, receiver_id, content) VALUES ($1, $2, $3) RETURNING *",
        [userId, receiverId, content.trim()]
      );
      const message = result.rows[0];
      // Emit to receiver if online
      io.to(`user:${receiverId}`).emit("new_message", { ...message, sender_name: socket.user.name });
      // Confirm to sender
      socket.emit("message_sent", message);
    } catch (err) {
      socket.emit("error", { message: "Failed to send message" });
    }
  });

  // Typing indicator
  socket.on("typing", ({ receiverId }) => {
    io.to(`user:${receiverId}`).emit("user_typing", { userId, name: socket.user.name });
  });

  socket.on("disconnect", () => {
    onlineUsers.delete(userId);
    console.log(`❌ User disconnected: ${socket.user.name}`);
  });
});

// ─── MIDDLEWARE ──────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:3000", credentials: true }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static("uploads")); // serve profile photos

// ─── ROUTES ──────────────────────────────────────
app.use("/api", routes);

// Health check
app.get("/health", (req, res) => res.json({ status: "ok", uptime: process.uptime() }));

// 404
app.use((req, res) => res.status(404).json({ error: "Route not found" }));

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Internal server error" });
});

// ─── START ───────────────────────────────────────
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 ConnectPro API running on http://localhost:${PORT}`);
  console.log(`📡 WebSocket server ready`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV}`);
});
