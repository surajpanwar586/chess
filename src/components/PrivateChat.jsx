import { useEffect, useRef, useState } from "react";
import { supabase } from "../utils/supabase";
import "./PrivateChat.css";

const batch = 40;

async function history(user, peer, before) {
  // Use both participants so earlier messages survive a renewed friendship.
  let query = supabase.from("private_messages")
    .select("id,sender_id,recipient_id,body,created_at")
    .in("sender_id", [user, peer]).in("recipient_id", [user, peer])
    .order("created_at", { ascending: false }).order("id", { ascending: false });
  if (before) {
    const stamp = before.created_at;
    query = query.or("created_at.lt." + stamp + ",and(created_at.eq." + stamp + ",id.lt." + before.id + ")");
  }
  const { data, error } = await query.limit(batch + 1);
  if (error) throw error;
  return data;
}

function merge(previous, additions) {
  const all = new Map(previous.map(m => [m.id, m]));
  for (const m of additions) all.set(m.id, m);
  if (all.size === previous.length) return previous;
  return [...all.values()].sort((a, b) =>
    a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}

export default function PrivateChat({ chat, userId, close }) {
  const dialog = useRef(null);
  const feed = useRef(null);
  const stick = useRef(true);
  const offset = useRef(null);
  const lock = useRef(false);
  const [rows, setRows] = useState([]);
  const [more, setMore] = useState(false);
  const [older, setOlder] = useState(false);
  const [state, setState] = useState(null);
  const [text, change] = useState("");
  const [notice, notify] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [report, select] = useState(null);
  const reload = useRef(null);
  const loadedOlder = useRef(false);
  const ready = state?.status === "ok" && !failed;
  const blocked = state?.blockedByMe;

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    let active = true;
    let fetching = false;
    let again = false;
    async function sync() {
      if (!active || document.hidden) return;
      if (fetching) { again = true; return; }
      fetching = true;
      try {
        const [messages, result] = await Promise.all([
          history(userId, chat.peer),
          supabase.rpc("private_chat", { p_friendship: chat.id, p_action: "status" }),
        ]);
        if (!active || lock.current) return;
        if (result.error || !result.data) throw new Error();
        setState(result.data);
        setFailed(false);
        setRows(old => merge(old, messages.slice(0, batch)));
        if (messages.length > batch && !loadedOlder.current) setMore(true);
      } catch {
        if (active) setFailed(true);
      } finally {
        fetching = false;
        if (active && again) { again = false; void sync(); }
      }
    }
    reload.current = sync;
    const channel = supabase.channel("messages-" + chat.id + "-" + Math.random().toString(36).slice(2))
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "private_messages",
        filter: "friendship_id=eq." + chat.id,
      }, sync)
      .subscribe(status => { if (status === "SUBSCRIBED") void sync(); });
    void sync();
    const timer = setInterval(sync, 8000);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("online", sync);
    return () => {
      active = false;
      reload.current = null;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("online", sync);
      void supabase.removeChannel(channel);
    };
  }, [chat.id, chat.peer, userId]);

  useEffect(() => {
    const node = feed.current;
    if (offset.current !== null) {
      node.scrollTop = node.scrollHeight - offset.current;
      offset.current = null;
    } else if (stick.current) node.scrollTop = node.scrollHeight;
  }, [rows]);

  async function earlier() {
    setOlder(true);
    try {
      const data = await history(userId, chat.peer, rows[0]);
      if (!feed.current) return;
      loadedOlder.current = true;
      offset.current = feed.current.scrollHeight - feed.current.scrollTop;
      setRows(old => merge(old, data.slice(0, batch)));
      setMore(data.length > batch);
    } catch {
      notify("Could not load earlier messages.");
    } finally {
      setOlder(false);
    }
  }

  async function action(kind, reason) {
    if (lock.current) return;
    if (kind === "send" && (!ready || !text.trim())) return;
    lock.current = true;
    setBusy(true);
    notify("");
    try {
      if (kind === "report") {
        const { data, error } = await supabase.rpc("report_private_message", {
          p_message: report.id, p_reason: reason,
        });
        if (error) throw error;
        notify(data ? "Report submitted." : "Already reported or unavailable.");
        select(null);
        return;
      }
      const { data, error } = await supabase.rpc("private_chat", {
        p_friendship: chat.id, p_action: kind, p_body: kind === "send" ? text.trim() : null,
      });
      if (error || !data) throw new Error();
      if (data.status === "invalid") { notify("Enter 1 to 1,000 characters."); return; }
      setState(data);
      if (data.messageId) {
        stick.current = true;
        change("");
      }
    } catch {
      notify("Could not confirm the change. Check the conversation before retrying.");
    } finally {
      lock.current = false;
      setBusy(false);
      reload.current?.();
    }
  }

  return <dialog ref={dialog} className="private-chat" aria-labelledby="chat-name"
    onCancel={e => { e.preventDefault(); close(); }}>
    <div className="chat-row">
      <h2 id="chat-name">{chat.name}</h2>
      <button type="button" onClick={close}>Close</button>
    </div>
    <div className="chat-row">
      <small>{failed ? "Connection interrupted. Retrying…" : !state ? "Connecting…" :
        ready ? "Private conversation" : blocked ? "You blocked messages." : "Messaging unavailable."}</small>
      {state && state.status !== "unavailable" &&
        <button type="button" disabled={busy} onClick={() => action(blocked ? "unblock" : "block")}>
          {blocked ? "Unblock messages" : "Block messages"}
        </button>}
    </div>
    {more && <button disabled={older} onClick={earlier}>Load earlier messages</button>}
    <div className="chat-feed" role="log" aria-label="Conversation" ref={feed}
      onScroll={e => {
        const node = e.currentTarget;
        stick.current = node.scrollHeight - node.scrollTop - node.clientHeight < 50;
      }}>
      {state && !rows.length && <p>No messages yet.</p>}
      {rows.map(m => <div className="chat-bubble" key={m.id} data-mine={m.sender_id === userId}>
        <div dir="auto">{m.body}</div>
        <div className="chat-row">
          <time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString(undefined,
            { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</time>
          {m.sender_id !== userId && <button type="button" disabled={busy}
            onClick={() => { select(m); notify(""); }}>Report</button>}
        </div>
      </div>)}
    </div>
    {notice && <small role="status">{notice}</small>}
    {report ? <form onSubmit={e => {
      e.preventDefault();
      action("report", new FormData(e.currentTarget).get("reason"));
    }}>
      <small>Report “{report.body.slice(0, 60)}” to moderators</small>
      <select aria-label="Report reason" name="reason" required defaultValue="">
        <option disabled value="">Select a reason</option>
        <option value="spam">Spam</option><option value="harassment">Harassment</option>
        <option value="inappropriate">Inappropriate content</option><option value="other">Other</option>
      </select>
      <button disabled={busy}>Submit report</button>
      <button type="button" disabled={busy} onClick={() => select(null)}>Cancel</button>
    </form> : <form onSubmit={e => { e.preventDefault(); action("send"); }}>
      <textarea aria-label="Message" placeholder="Write a message" rows={2} maxLength={1000}
        value={text} disabled={!ready} readOnly={busy} onChange={e => change(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            action("send");
          }
        }} />
      <button data-primary="true" disabled={!ready || !text.trim() || busy}>Send</button>
    </form>}
  </dialog>;
}
