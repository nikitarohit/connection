// routes/index.js

const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");

const authCtrl = require("../controllers/authController");
const userCtrl = require("../controllers/userController");
const postCtrl = require("../controllers/postController");
const networkCtrl = require("../controllers/networkController");
const msgCtrl = require("../controllers/messageController");

// ─── AUTH ────────────────────────────────────────
router.post("/auth/register", authCtrl.register);
router.post("/auth/login", authCtrl.login);
router.get("/auth/me", auth, authCtrl.me);

// ─── USERS ───────────────────────────────────────
router.get("/users", auth, userCtrl.getAllUsers);
router.get("/users/search", auth, userCtrl.search);
router.get("/users/:id", auth, userCtrl.getProfile);
router.put("/users/me", auth, userCtrl.updateProfile);
router.get("/users/:userId/posts", auth, postCtrl.getUserPosts);

// ─── POSTS ───────────────────────────────────────
router.get("/posts/feed", auth, postCtrl.getFeed);
router.post("/posts", auth, postCtrl.createPost);
router.delete("/posts/:id", auth, postCtrl.deletePost);
router.post("/posts/:id/like", auth, postCtrl.likePost);
router.get("/posts/:id/comments", auth, postCtrl.getComments);
router.post("/posts/:id/comments", auth, postCtrl.addComment);
router.post("/posts/:id/share", auth, postCtrl.sharePost);

// ─── NETWORK ─────────────────────────────────────
router.get("/connections", auth, networkCtrl.getMyConnections);
router.get("/connections/pending", auth, networkCtrl.getPendingRequests);
router.post("/connections/request/:userId", auth, networkCtrl.sendRequest);
router.put("/connections/accept/:userId", auth, networkCtrl.acceptRequest);
router.delete("/connections/:userId", auth, networkCtrl.removeConnection);
router.post("/follows/:userId", auth, networkCtrl.toggleFollow);

// ─── MESSAGES ────────────────────────────────────
router.get("/messages", auth, msgCtrl.getConversations);
router.get("/messages/:userId", auth, msgCtrl.getConversation);
router.post("/messages/:userId", auth, msgCtrl.sendMessage);

module.exports = router;
