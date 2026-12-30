import { Label } from "../context/Language";
import { useLocation } from "react-router-dom";
import PrivateChat from "./PrivateChat";
import ReportPlayer from "./ReportPlayer";
import FriendChallenges from "./FriendChallenges";
import { useEffect, useState } from "react";
import { useSettings } from "../context/useSettings";
import { supabase } from "../utils/supabase";
import "./Friends.css";

const controls = {
  none: [["request", "Add friend"]],
  incoming: [["accept", "Accept"], ["decline", "Decline"]],
  outgoing: [["cancel", "Cancel request"]],
  friends: [["remove", "Remove friend"]],
};

const feedback = {
  request: "Friend request sent.",
  accept: "You are now friends.",
  decline: "Request declined.",
  cancel: "Request canceled.",
  remove: "Friend removed.",
};

function playerName(row) {
  return row.display_name?.trim() || row.username || "Player " + row.player_id.slice(0, 6);
}

function Directory({ query, busy, act, challenge, message }) {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let pending = false;
    async function read() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const { data, error } = await supabase.rpc("friend_directory", { p_query: query });
        if (error || !Array.isArray(data)) throw new Error();
        if (active) {
          setRows(data);
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      } finally {
        pending = false;
      }
    }
    read();
    const timer = setInterval(read, 15000);
    document.addEventListener("visibilitychange", read);
    window.addEventListener("online", read);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", read);
      window.removeEventListener("online", read);
    };
  }, [query]);

  if (failed) return <p role="alert">Could not load players. Check your connection and refresh friends.</p>;
  if (!rows) return <p role="status">Loading players…</p>;
  if (!rows.length) return <p>{query ? "No other players found. Try a username or display name."
    : "No friends or requests yet. Search for a player to send a request."}</p>;

  const groups = query ? [["Search results", rows]] : [
    ["Received requests", rows.filter(r => r.relationship === "incoming")],
    ["Sent requests", rows.filter(r => r.relationship === "outgoing")],
    ["My friends", rows.filter(r => r.relationship === "friends")],
  ];
  return groups.map(([label, players]) => players.length > 0 && (
    <div key={label}>
      <h3>{label} ({players.length})</h3>
      <ul>
        {players.map(r => <li key={r.player_id}>
          <div className="friend-identity">
            <strong>{playerName(r)}</strong>
            {r.username && <small>@{r.username}</small>}
            {r.relationship === "friends" && <small className={r.online ? "friend-online" : ""}>
              {r.online ? "● Online" : "○ Offline"}
            </small>}
            {query && r.relationship === "outgoing" && <small><Label>Request sent</Label></small>}
            {query && r.relationship === "incoming" && <small>Wants to be friends</small>}
          </div>
          <div className="friend-actions">
            <ReportPlayer player={r.player_id} name={playerName(r)} />
            {r.relationship === "friends" && <button type="button" disabled={busy}
              onClick={() => message({ id: r.friendship_id, peer: r.player_id, name: playerName(r) })}><Label>Message</Label></button>}
            {r.relationship === "friends" && <button type="button" data-primary="true"
              disabled={busy} onClick={() => challenge({ id: r.friendship_id, name: playerName(r) })}><Label>Challenge</Label></button>}
            {controls[r.relationship]?.map(([action, text]) =>
              <button key={action} type="button" disabled={busy}
                data-primary={action === "request" || action === "accept"}
                onClick={() => act(action, r)}>{text}</button>)}
          </div>
        </li>)}
      </ul>
    </div>
  ));
}

function FriendPanel({ userId, thread }) {
  const [chat, message] = useState(null);
  const [opponent, challenge] = useState(null);
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  const [revision, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, notify] = useState("");
  const search = term.trim().replace(/^@/, "").trim();

  useEffect(() => {
    if (!thread) return;
    let active = true;
    async function openThread() {
      try {
        const { data, error } = await supabase.rpc("friend_directory", { p_query: "" });
        if (error) throw error;
        if (!active) return;
        const row = data.find(r => r.friendship_id === thread && r.relationship === "friends");
        if (row) message({ id: thread, peer: row.player_id, name: playerName(row) });
        else notify("This conversation is no longer available.");
      } catch {
        if (active) notify("Could not open the conversation. Select Message to retry.");
      }
    }
    openThread();
    return () => { active = false; };
  }, [thread]);

  function reset() {
    setTerm("");
    setQuery("");
    notify("");
    refresh(v => v + 1);
  }

  async function act(action, player) {
    if (busy) return;
    if (action === "remove" && !window.confirm("Remove " + playerName(player) + " from your friends?")) return;
    setBusy(true);
    notify("");
    try {
      const { data, error } = await supabase.rpc("friend_action", {
        p_action: action,
        p_id: action === "request" ? player.player_id : player.friendship_id,
      });
      if (error) throw error;
      reset();
      notify(data === "ok" ? feedback[action] : "This request has changed. Check your updated list.");
    } catch {
      notify("Could not confirm the change. Refresh friends before trying again.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="friends-heading">
      <h2><Label>Friends</Label></h2>
      <button type="button" disabled={busy} onClick={() => refresh(v => v + 1)}><Label>Refresh friends</Label></button>
    </div>
    <form onSubmit={event => {
      event.preventDefault();
      if (busy || search.length < 2) return;
      setQuery(search);
      notify("");
      refresh(v => v + 1);
    }}>
      <input type="search" aria-label="Find a player" placeholder="Username or display name"
        maxLength={40} disabled={busy} value={term}
        onChange={e => setTerm(e.target.value)} />
      <button data-primary="true" disabled={busy || search.length < 2}><Label>Search</Label></button>
      {query && <button disabled={busy} type="button" onClick={reset}><Label>Back to friends</Label></button>}
    </form>
    {term && search.length < 2 && <small>Enter at least two characters.</small>}
    {notice && <p role="status">{notice}</p>}
    <FriendChallenges opponent={opponent} close={() => challenge(null)} />
    {chat && <PrivateChat key={chat.id} chat={chat} userId={userId} close={() => message(null)} />}
    <Directory key={revision} query={query} busy={busy} act={act} challenge={challenge} message={message} />
  </>;
}

export default function Friends() {
  const { authReady, userId } = useSettings();
  const { key, state } = useLocation();
  const alert = state?.chessAlert;
  const target = alert?.recipient === userId ? alert : null;
  return <section className="community-friends" aria-label="Friends">
    {authReady && userId ? <FriendPanel key={userId + (target ? key : "")}
      userId={userId} thread={target?.thread} /> : <>
      <h2><Label>Friends</Label></h2>
      <p><Label>{authReady ? "Sign in to find players and manage friend requests." : "Checking account…"}</Label></p>
    </>}
  </section>;
}
