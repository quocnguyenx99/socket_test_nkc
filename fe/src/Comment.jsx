import { useEffect, useMemo, useState } from "react";
import axios from 'axios';
import { io } from "socket.io-client";
import './App.css';

const API = "http://localhost:3000";
const SOCKET = "http://localhost:3001";

export default function Comments({ entityType = "news", entityId = 123 }) {
  const [list, setList] = useState([]);
  const [content, setContent] = useState("");
  const [replyTo, setReplyTo] = useState(null);

  const socket = useMemo(() => io(SOCKET, { transports: ["websocket"] }), []);

  // Join room + listen realtime
  useEffect(() => {
    socket.emit("join_post", { entity_type: entityType, entity_id: entityId });

    const onNew = (c) => {
      setList((prev) => {
        if (c.parent_id === null) return [...prev, { ...c, children: [] }];
        return prev.map((p) =>
          p.id === c.parent_id
            ? { ...p, children: [...(p.children || []), c] }
            : p
        );
      });
    };
    socket.on("new_comment", onNew);
    return () => socket.off("new_comment", onNew);
  }, [socket, entityType, entityId]);

  // Load initial
  useEffect(() => {
    axios
      .get(`${API}/comments`, { params: { entity_type: entityType, entity_id: entityId } })
      .then((res) => setList(res.data || []));
  }, [entityType, entityId]);

  // Submit
  const submit = async () => {
    if (!content.trim()) return;
    await axios.post(`${API}/comments`, {
      entity_type: entityType,
      entity_id: entityId,
      parent_id: replyTo,
      content,
      user_id: 1 // DEMO: user A
    });
    setContent("");
    setReplyTo(null);
  };

  return (
    <div className="comments-container">
      <h3 className="comments-header">💬 Bình luận ({list.length})</h3>
      
      <div className="input-section">
        {replyTo && (
          <div className="reply-indicator">
            <span>📝 Đang trả lời bình luận #{replyTo}</span>
            <button className="cancel-btn" onClick={() => setReplyTo(null)}>
              ✕ Hủy
            </button>
          </div>
        )}
        <textarea
          className={`comment-textarea ${content.trim() ? 'has-content' : ''}`}
          placeholder="Chia sẻ suy nghĩ của bạn..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        <button 
          className="submit-btn"
          onClick={submit}
          disabled={!content.trim()}
        >
          {replyTo ? '💬 Trả lời' : '📤 Gửi bình luận'}
        </button>
      </div>

      <div className="comments-list">
        {list.map((c) => (
          <div key={c.id} className="comment">
            <div className="comment-header">
              <div className="avatar">
                {c.user?.name?.charAt(0) || 'U'}
              </div>
              <div className="user-name">
                {c.user?.name || 'Người dùng'}
              </div>
              <div className="timestamp">
                {new Date(c.created_at).toLocaleString('vi-VN')}
              </div>
            </div>
            
            <div className="comment-content">{c.content}</div>
            
            <button 
              className="reply-btn"
              onClick={() => setReplyTo(c.id)}
            >
              💬 Trả lời
            </button>

            {(c.children || []).map((ch) => (
              <div key={ch.id} className="child-comment">
                <div className="comment-header">
                  <div className="avatar small">
                    {ch.user?.name?.charAt(0) || 'U'}
                  </div>
                  <div className="user-name">
                    {ch.user?.name || 'Người dùng'}
                  </div>
                  <div className="timestamp">
                    {new Date(ch.created_at).toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="comment-content">{ch.content}</div>
              </div>
            ))}
          </div>
        ))}
      </div>
      
      {list.length === 0 && (
        <div className="empty-state">
          💭 Chưa có bình luận nào. Hãy là người đầu tiên!
        </div>
      )}
    </div>
  );
}
