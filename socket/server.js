require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CORS_ORIGIN || "*" }
});

// Client FE sẽ join phòng theo entity_type + entity_id
io.on("connection", (socket) => {
  socket.on("join_post", ({ entity_type, entity_id }) => {
    const room = `${entity_type}_${entity_id}`;
    socket.join(room);
  });
});

// API nội bộ để API server gọi broadcast
app.post("/publish-comment", (req, res) => {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  if (token !== process.env.SOCKET_TOKEN) {
    return res.status(401).json({ status: false, message: "Unauthorized" });
  }

  const payload = req.body || {};
  const room = `${payload.entity_type}_${payload.entity_id}`;
  io.to(room).emit("new_comment", payload);

  res.json({ status: true });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Socket server running on :${PORT}`));
