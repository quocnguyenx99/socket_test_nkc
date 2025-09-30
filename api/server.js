require("dotenv").config();
const express = require("express");
const cors = require("cors");
const axios = require("axios");
const { PrismaClient } = require("@prisma/client");
const jwt = require("jsonwebtoken");

const prisma = new PrismaClient();
const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));

// Chuyển list comments phẳng -> cây 2 cấp (parent + children)
function toTree(rows) {
  const map = new Map();
  const roots = [];
  rows.forEach((r) => {
    const node = {
      id: r.id,
      entity_type: r.entityType,
      entity_id: r.entityId,
      parent_id: r.parentId,
      content: r.content,
      user: { id: r.user.id, name: r.user.name, avatar: r.user.avatar || null },
      created_at: r.createdAt.toISOString(),
      children: [],
    };
    map.set(r.id, node);
  });
  map.forEach((node) => {
    if (!node.parent_id) roots.push(node);
    else {
      const parent = map.get(node.parent_id);
      if (parent) parent.children.push(node);
      else roots.push(node); // fallback nếu thiếu parent
    }
  });
  // sort theo thời gian tăng dần
  roots.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  roots.forEach((p) =>
    p.children.sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  );
  return roots;
}

/**
 * GET /comments?entity_type=news&entity_id=123
 */
app.get("/comments", async (req, res) => {
  const { entity_type, entity_id } = req.query;
  if (!entity_type || !entity_id) {
    return res.status(400).json({ status: false, message: "Missing params" });
  }
  const rows = await prisma.comment.findMany({
    where: { entityType: String(entity_type), entityId: Number(entity_id) },
    include: { user: true },
    orderBy: { createdAt: "asc" },
  });
  res.json(toTree(rows));
});

/**
 * POST /comments
 * body: { entity_type, entity_id, parent_id?, content, user_id? }
 * Lưu ý: demo lấy user_id từ body cho nhanh (thực tế: parse JWT).
 */
app.post("/comments", async (req, res) => {
  const { entity_type, entity_id, parent_id, content, user_id } =
    req.body || {};
  if (!entity_type || !entity_id || !content) {
    return res.status(400).json({ status: false, message: "Missing fields" });
  }

  const uid = Number(user_id || 1); // DEMO: default user 1
  const user = await prisma.user.findUnique({ where: { id: uid } });
  if (!user)
    return res.status(400).json({ status: false, message: "User not found" });

  // Nếu giới hạn 2 cấp: chỉ cho reply vào comment gốc
  if (parent_id) {
    const parent = await prisma.comment.findUnique({
      where: { id: Number(parent_id) },
    });
    if (!parent || parent.parentId) {
      return res
        .status(400)
        .json({ status: false, message: "Invalid parent_id" });
    }
  }

  const created = await prisma.comment.create({
    data: {
      entityType: String(entity_type),
      entityId: Number(entity_id),
      parentId: parent_id ? Number(parent_id) : null,
      content: String(content),
      userId: uid,
    },
    include: { user: true },
  });

  const payload = {
    id: created.id,
    entity_type: created.entityType,
    entity_id: created.entityId,
    parent_id: created.parentId,
    content: created.content,
    user: { id: user.id, name: user.name, avatar: user.avatar || null },
    created_at: created.createdAt.toISOString(),
  };

  // Sinh JWT ngắn hạn (30 giây)
  const token = jwt.sign(
    { service: "api-server", iat: Math.floor(Date.now() / 1000) },
    process.env.SOCKET_TOKEN_KEY,
    { expiresIn: "30s" }
  );

  // Gọi socket server broadcast
  try {
    await axios.post(`${process.env.SOCKET_URL}/publish-comment`, payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (e) {
    console.error("Broadcast error:", e?.response?.data || e.message);
  }

  res.json(payload);
});

// POST /api/news
app.post("/news", async (req, res) => {
  const { title, shortDesc, picture, content, visibility } = req.body;
  if (!title || !shortDesc || !content || !visibility) {
    return res.status(400).json({ status: false, message: "Missing fields" });
  }

  const created = await prisma.news.create({
    data: { title, shortDesc, picture, content, visibility },
  });

  // Payload notification
  const payload = {
    id: created.id,
    type: "news",
    title: created.title,
    short_desc: created.shortDesc,
    picture: created.picture,
    visibility: created.visibility,
    created_at: created.createdAt.toISOString(),
  };

  // Gọi sang socket server
  const jwt = require("jsonwebtoken");
  const token = jwt.sign(
    { service: "api", scope: "broadcast" },
    process.env.SOCKET_TOKEN_KEY,
    { expiresIn: "30s" }
  );

  try {
    await axios.post(`${process.env.SOCKET_URL}/publish-news`, payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (e) {
    console.error("Socket broadcast failed", e.message);
  }

  res.json(payload);
});

// GET /api/news
app.get("/news", async (req, res) => {
  const list = await prisma.news.findMany({
    orderBy: { createdAt: "desc" },
  });
  res.json(list);
});

const PORT = process.env.API_PORT || 3000;
app.listen(PORT, () => console.log(`API server running on :${PORT}`));
