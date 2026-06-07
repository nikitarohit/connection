# ConnectPro Backend — Setup Guide

## Tech Stack
- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: PostgreSQL
- **Auth**: JWT (JSON Web Tokens)
- **Real-time**: Socket.IO (WebSockets for messaging)
- **Password hashing**: bcryptjs

---

## Prerequisites
Make sure you have these installed:
- [Node.js](https://nodejs.org/) v18+
- [PostgreSQL](https://www.postgresql.org/) v14+

---

## Step-by-Step Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Create PostgreSQL database
Open your terminal and run:
```bash
psql -U postgres
CREATE DATABASE connectpro;
\q
```

### 3. Configure environment
```bash
cp .env.example .env
```
Open `.env` and fill in your values:
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=connectpro
DB_USER=postgres
DB_PASSWORD=your_actual_password

JWT_SECRET=some_long_random_string_here
```

### 4. Create all database tables
```bash
npm run db:setup
```
You should see: `✅ All tables created successfully!`

### 5. Start the server
```bash
# Development (auto-restarts on file changes)
npm run dev

# Production
npm start
```

Server runs on: `http://localhost:5000`

---

## API Reference

### Auth
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login, get JWT token |
| GET | `/api/auth/me` | Get current user |

### Users
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/users` | All users (network tab) |
| GET | `/api/users/search?q=name` | Search users |
| GET | `/api/users/:id` | Get profile |
| PUT | `/api/users/me` | Update your profile |

### Posts
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/posts/feed` | Get news feed |
| POST | `/api/posts` | Create post |
| DELETE | `/api/posts/:id` | Delete your post |
| POST | `/api/posts/:id/like` | Like / unlike |
| GET | `/api/posts/:id/comments` | Get comments |
| POST | `/api/posts/:id/comments` | Add comment |
| POST | `/api/posts/:id/share` | Share post |

### Network
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/connections` | My connections |
| GET | `/api/connections/pending` | Pending requests |
| POST | `/api/connections/request/:userId` | Send request |
| PUT | `/api/connections/accept/:userId` | Accept request |
| DELETE | `/api/connections/:userId` | Remove connection |
| POST | `/api/follows/:userId` | Follow / unfollow |

### Messages
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/messages` | All conversations |
| GET | `/api/messages/:userId` | Chat with a user |
| POST | `/api/messages/:userId` | Send message (REST) |

---

## Real-time Messaging (WebSocket)
Connect from frontend using Socket.IO client:
```javascript
import { io } from "socket.io-client";

const socket = io("http://localhost:5000", {
  auth: { token: "your_jwt_token" }
});

// Send a message
socket.emit("send_message", { receiverId: "user-uuid", content: "Hello!" });

// Receive messages
socket.on("new_message", (msg) => console.log(msg));

// Typing indicator
socket.emit("typing", { receiverId: "user-uuid" });
socket.on("user_typing", ({ name }) => console.log(`${name} is typing...`));
```

---

## Deployment (Production)

### Option A: Simple VPS (DigitalOcean / Linode)
1. Upload code to server
2. Install Node.js and PostgreSQL
3. Set environment variables
4. Run `npm run db:setup`
5. Use **PM2** to keep it running: `pm2 start server.js`
6. Use **Nginx** as reverse proxy

### Option B: Railway.app (Easiest)
1. Push code to GitHub
2. Connect repo to [Railway](https://railway.app)
3. Add a PostgreSQL plugin
4. Set environment variables in dashboard
5. Deploy — done!

### Option C: Render.com
1. Push to GitHub
2. Create Web Service on [Render](https://render.com)
3. Add PostgreSQL database
4. Set env vars — auto-deploys on push

---

## Project Structure
```
connectpro/
├── server.js              ← Entry point + WebSocket
├── package.json
├── .env.example
├── db/
│   ├── index.js           ← DB connection pool
│   └── setup.js           ← Creates all tables
├── middleware/
│   └── auth.js            ← JWT auth middleware
├── controllers/
│   ├── authController.js  ← Register, login
│   ├── userController.js  ← Profiles, search
│   ├── postController.js  ← Posts, likes, comments
│   ├── networkController.js ← Connect, follow
│   └── messageController.js ← Chat
└── routes/
    └── index.js           ← All API routes
```
