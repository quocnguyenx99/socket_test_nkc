require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CORS_ORIGIN || "*" },
});

// Client FE sẽ join phòng theo entity_type + entity_id
io.on("connection", (socket) => {
  socket.on("join_post", ({ entity_type, entity_id }) => {
    const room = `${entity_type}_${entity_id}`;
    socket.join(room);
  });

  socket.on("join_room", ({ room }) => {
    socket.join(room);
    console.log(`Socket ${socket.id} joined room ${room}`);
  });
});

// API nội bộ để API server gọi broadcast
app.post("/publish-comment", (req, res) => {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  try {
    // verify token bằng key chung
    const decoded = jwt.verify(token, process.env.SOCKET_TOKEN_KEY);

    // Nếu verify thành công → broadcast
    const body = req.body || {};
    const room = `${body.entity_type}_${body.entity_id}`;
    io.to(room).emit("new_comment", body);

    return res.json({ status: true, decoded });
  } catch (err) {
    return res.status(401).json({ status: false, message: "Unauthorized" });
  }
});

app.post("/publish-news", (req, res) => {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  try {
    const decoded = jwt.verify(token, process.env.SOCKET_TOKEN_KEY);
    const body = req.body || {};

    console.log("Publishing news to room:", body.visibility === "public" ? "news_public" : "news_private");
    

    if (body.visibility === "public") {
      console.log("nhận đata public", body);
      
      io.to("news_public").emit("news_notification", body);
    } else {
      console.log("nhận đata private", body);

      io.to("news_private").emit("news_notification", body);
    }

    return res.json({ status: true, decoded });
  } catch (err) {
    console.error("Publish news error:", err.message);
    return res.status(401).json({ status: false, message: "Unauthorized" });
  }
});


const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Socket server running on :${PORT}`));
