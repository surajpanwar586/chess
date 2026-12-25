import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../utils/supabase";
import "./NotificationBell.css";

const descriptions = {
  friend_request: "sent you a friend request",
  challenge: "challenged you to a game",
  message: "sent you a private message",
  turn: "is waiting for your move",
};

export default function NotificationBell({ userId }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(null);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const refresh = useRef(null);
  const root = useRef(null);
  const button = useRef(null);
  const count = Number(rows?.[0]?.unread_count ?? 0);

  useEffect(() => {
    let active = true;
    let pending = false;
    let again = false;
    async function load() {
      if (!active || document.hidden) return;
      if (pending) {
        again = true;
        return;
      }
      pending = true;
      try {
        const result = await supabase.rpc("chess_notifications");
        if (result.error || !Array.isArray(result.data)) throw new Error();
        if (active && !again) {
          setRows(result.data);
          setOffline(false);
        }
      } catch {
        if (active) setOffline(true);
      } finally {
        pending = false;
        if (again) {
          again = false;
          load();
        }
      }
    }
    refresh.current = load;
    load();
    const filter = { schema: "public", table: "notifications", filter: "recipient_id=eq." + userId };
    // A missing or unavailable Realtime connection must not break the signed-in layout.
    let channel;
    if (typeof supabase.channel === "function") {
      try {
        channel = supabase.channel("alerts-" + userId);
        channel.on("postgres_changes", { ...filter, event: "INSERT" }, load)
          .on("postgres_changes", { ...filter, event: "UPDATE" }, load)
          .subscribe(status => { if (status === "SUBSCRIBED") load(); });
      } catch {
        // The initial request and polling continue independently.
      }
    }
    // Poll for deletions, expired challenges and missed events.
    const timer = setInterval(load, 15000);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("online", load);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      refresh.current = null;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("online", load);
      window.removeEventListener("focus", load);
      if (channel) supabase.removeChannel?.(channel);
    };
  }, [userId]);

  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function read(row) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      if (!row?.read_at) {
        const result = await supabase.rpc("read_chess_notifications", { p_id: row ? row.id : null });
        if (result.error) throw result.error;
        refresh.current?.();
      }
      if (!row || !refresh.current) return;
      setOpen(false);
      if (row.kind === "turn") {
        navigate("/play/online/" + row.target_id);
      } else {
        const thread = row.kind === "message" ? row.target_id : null;
        navigate("/community", { state: { chessAlert: { recipient: userId, thread } } });
      }
    } catch {
      setError("Could not mark as read. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="chess-alerts" ref={root}>
    <button type="button" className="alert-bell" ref={button}
      aria-label={"Notifications, " + count + " unread"} aria-expanded={open}
      onClick={() => {
        if (!open) refresh.current?.();
        setOpen(!open);
      }}>
      <svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true"
        fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M5 10a7 7 0 0 1 14 0c0 5 2 5 2 7H3c0-2 2-2 2-7ZM10 20a2.3 2.3 0 0 0 4 0M12 2v1" />
      </svg>
      {count > 0 && <span className="alert-count">{count > 99 ? "99+" : count}</span>}
    </button>
    {open && <section className="alert-list" aria-label="Notifications">
      <div className="alert-heading">
        <strong>Notifications</strong>
        <button type="button" disabled={busy || !count} onClick={() => read(null)}>Mark all as read</button>
      </div>
      {offline && <p role="alert">Could not refresh notifications. Retrying…</p>}
      {error && <p role="alert">{error}</p>}
      {!rows && !offline && <p role="status">Loading…</p>}
      {rows?.length === 0 && <p>No notifications yet.</p>}
      {rows?.map(row => <button key={row.id} type="button" className="alert-item"
        disabled={busy} onClick={() => read(row)}>
        {!row.read_at && <span className="alert-new">New</span>}
        <strong>{row.actor_name}</strong> {descriptions[row.kind]}
        <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleString(undefined,
          { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</time>
      </button>)}
    </section>}
  </div>;
}
