"use client";

import { useEffect, useMemo, useState } from "react";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  createdAt: string;
  readAt: string | null;
};

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastShownId, setLastShownId] = useState("");

  async function load(includeCheck = false) {
    const res = await fetch(`/api/notifications?includeCheck=${includeCheck ? "1" : "0"}`);
    if (!res.ok) return;
    const data = await res.json();
    setItems(data.notifications ?? []);
    setUnreadCount(data.unreadCount ?? 0);
  }

  useEffect(() => {
    void load(true);
    const timer = setInterval(() => {
      void load(true);
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const newestUnread = useMemo(
    () => items.find((x) => !x.readAt),
    [items],
  );

  useEffect(() => {
    if (!newestUnread) return;
    if (newestUnread.id === lastShownId) return;
    setLastShownId(newestUnread.id);
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission === "granted") {
      new Notification(newestUnread.title, { body: newestUnread.message });
      return;
    }
    if (Notification.permission !== "denied") {
      Notification.requestPermission().catch(() => null);
    }
  }, [newestUnread, lastShownId]);

  async function markRead(id: string) {
    await fetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    await load(false);
  }

  async function markAllRead() {
    await fetch("/api/notifications/read-all", { method: "POST" });
    await load(false);
  }

  return (
    <div style={{ position: "fixed", top: 16, right: 18, zIndex: 1100 }}>
      <button
        className="btn"
        onClick={() => setOpen((x) => !x)}
        style={{
          position: "relative",
          background: "#fff5f6",
          color: "#b3122f",
          border: "1px solid #f0cbd2",
          borderRadius: 14,
          padding: "0.55rem 0.75rem",
          fontWeight: 700,
        }}
      >
        <span style={{ fontSize: "1.1rem" }}>🔔</span>
        {unreadCount > 0 ? (
          <span
            style={{
              position: "absolute",
              top: -6,
              right: -6,
              minWidth: 22,
              height: 22,
              borderRadius: 999,
              background: "#c2173a",
              color: "white",
              fontSize: 12,
              display: "grid",
              placeItems: "center",
              border: "2px solid white",
            }}
          >
            {unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className="card"
          style={{
            marginTop: 8,
            width: 360,
            maxHeight: "70vh",
            overflow: "auto",
            padding: "0.7rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong>Notifications</strong>
            <button className="btn btnGhost" onClick={markAllRead}>
              Mark all read
            </button>
          </div>
          <div className="grid" style={{ marginTop: "0.6rem" }}>
            {items.length === 0 ? (
              <div className="helper">No notifications yet.</div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className="sectionItem"
                  style={{
                    borderLeft: n.readAt ? "4px solid #d7e2f2" : "4px solid #c2173a",
                    paddingLeft: "0.55rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <strong style={{ fontSize: "0.95rem" }}>{n.title}</strong>
                    {!n.readAt ? (
                      <button className="btn btnGhost" onClick={() => markRead(n.id)}>
                        Read
                      </button>
                    ) : null}
                  </div>
                  <div className="helper">{n.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

