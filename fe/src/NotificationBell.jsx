import { useEffect, useState, useMemo } from "react";
import { io } from "socket.io-client";

const API = "http://localhost:3000";
const SOCKET = "http://localhost:3001";

export default function NotificationBell({ userType = "public" }) {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);

  const socket = useMemo(() => io(SOCKET, { transports: ["websocket"] }), []);

  useEffect(() => {
    // join room theo user
    if (userType === "public") {
      console.log("Joining public news room");

      socket.emit("join_room", { room: "news_public" });
    } else {
      console.log("Joining private news room");

      socket.emit("join_room", { room: "news_private" });
    }

    socket.on("news_notification", (news) => {
      console.log("Received news:", news);

      setNotifications((prev) => [news, ...prev]);
    });

    return () => socket.off("news_notification");
  }, [socket, userType]);

  return (
    <div style={{ position: "relative" }}>
      <button style={{ fontSize: 24 }} onClick={() => setOpen((o) => !o)}>
        🔔
        {notifications.length > 0 && (
          <span
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              background: "red",
              borderRadius: "50%",
              color: "white",
              fontSize: 12,
              padding: "2px 6px",
            }}
          >
            {notifications.length}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "110%",
            right: 0,
            background: "white",
            border: "1px solid #ddd",
            borderRadius: 8,
            width: 300,
            maxHeight: 400,
            overflowY: "auto",
            boxShadow: "0 4px 10px rgba(0,0,0,.15)",
          }}
        >
          {notifications.map((n) => (
            <div
              key={n.id}
              style={{ padding: 10, borderBottom: "1px solid #eee" }}
            >
              {n.picture && (
                <img
                  src={n.picture}
                  alt=""
                  style={{ width: "100%", borderRadius: 4, marginBottom: 6 }}
                />
              )}
              <strong>{n.title}</strong>
              <p style={{ fontSize: 13, margin: "4px 0" }}>{n.short_desc}</p>
              <span style={{ fontSize: 12, opacity: 0.6 }}>
                {new Date(n.created_at).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
