import { Label } from "../context/Language";
import { useEffect, useRef, useState } from "react";
import { useSettings } from "../context/useSettings";
import { supabase } from "../utils/supabase";
import "./Clubs.css";
import ClubEvents from "./ClubEvents";

function ClubPanel({ userId }) {
  const [club, open] = useState(null);
  const [creating, create] = useState(false);
  const [query, search] = useState("");
  const [version, update] = useState(0);
  const [result, setResult] = useState(null);
  const [failed, setFailed] = useState(false);
  const [error, warn] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, write] = useState("");
  const lock = useRef(false);
  const refresh = () => update(n => n + 1);

  useEffect(() => {
    if (creating) return;
    let active = true;
    let pending = false;
    async function load() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const { data, error } = club
          ? await supabase.rpc("club_room", { p_club: club })
          : await supabase.rpc("club_directory", { p_query: query });
        if (error) throw error;
        if (active) {
          setResult({ club, query, data });
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      } finally {
        pending = false;
      }
    }
    load();
    const timer = setInterval(load, club ? 12000 : 30000);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("online", load);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("online", load);
    };
  }, [club, query, creating, version]);

  function show(id = null, form = false) {
    warn("");
    setFailed(false);
    setResult(null);
    write("");
    create(form);
    open(id);
    refresh();
  }

  async function act(action, id = club, text = "", description = "", target = null) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    warn("");
    try {
      const { data, error } = await supabase.rpc("club_action", {
        p_action: action, p_club: id, p_text: text,
        p_description: description, p_target: target,
      });
      if (error) throw error;
      if (action === "create" || action === "join") show(data);
      else if (action === "leave") show();
      else {
        if (action === "post") write("");
        refresh();
      }
    } catch (err) {
      warn(err?.code === "23505" ? "That club name is taken. Choose another name."
        : "Could not confirm the change. Check your connection and refresh before retrying.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const ready = result?.club === club && result.query === query;
  const room = ready && club && result.data;
  const owner = room?.owner_id === userId;
  return <>
    <div className="club-row">
      <h2><Label>Clubs</Label></h2>
      {!creating && <button disabled={busy} onClick={refresh}><Label>Refresh clubs</Label></button>}
      {club || creating
        ? <button disabled={busy} onClick={() => show()}><Label>Back to clubs</Label></button>
        : <button disabled={busy} className="club-gold" onClick={() => show(null, true)}><Label>Create club</Label></button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {creating ? <form onSubmit={event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const name = form.get("name").trim().replace(/\s+/g, " ");
      if (name.length < 3) return warn("Enter at least three characters.");
      act("create", null, name, form.get("description"));
    }}>
      <label><Label>Club name</Label><input name="name" required minLength={3} maxLength={60} disabled={busy} /></label>
      <label><Label>Description (optional)</Label><textarea name="description" maxLength={500} disabled={busy} /></label>
      <p>Any signed-in player can join. Only members can see posts and the member list.
        As owner, you cannot leave your club.</p>
      <button className="club-gold" disabled={busy}><Label>Create and open</Label></button>
    </form> : <>
      {!club && <form className="club-row" onSubmit={event => {
        event.preventDefault();
        search(new FormData(event.currentTarget).get("query").trim());
        warn("");
        refresh();
      }}>
        <input type="search" name="query" aria-label="Find a club" placeholder="Find a club by name"
          maxLength={60} defaultValue={query} disabled={busy} />
        <button disabled={busy}><Label>Search clubs</Label></button>
        {query && <button type="button" disabled={busy} onClick={event => {
          event.currentTarget.form.elements.namedItem("query").value = "";
          search("");
          refresh();
        }}><Label>All clubs</Label></button>}
      </form>}
      {failed && <p role="alert">Could not refresh clubs. Check your connection and try again.</p>}
      {!ready && !failed && <p role="status">Loading clubs…</p>}
      {ready && !club && <>
        {!result.data.length && <p>{query ? "No matching clubs." : "No clubs yet. Create the first one!"}</p>}
        {result.data.map(row => <div className="club-row club-card" key={row.id}>
          <div>
            <h3>{row.name}</h3>
            <small>{row.member_count} {Number(row.member_count) === 1 ? "member" : "members"}
              {row.role_name === "owner" ? " · Owner" : row.role_name === "member" ? " · Joined" : ""}</small>
            {row.description && <p>{row.description}</p>}
          </div>
          {row.role_name === "visitor"
            ? <button className="club-gold" disabled={busy} onClick={() => act("join", row.id)}><Label>Join club</Label></button>
            : <button disabled={busy} onClick={() => show(row.id)}><Label>Open club</Label></button>}
        </div>)}
        {result.data.length === 50 && <p>Showing 50 clubs. Search by name to narrow the list.</p>}
      </>}
      {ready && club && !room && <p>This club is no longer available to you.</p>}
      {room && <>
        <div className="club-row club-card">
          <div><h3>{room.name}</h3><p>{room.description}</p></div>
          {!owner && <button disabled={busy} onClick={() => {
            if (window.confirm("Leave this club? Your posts will remain.")) act("leave");
          }}><Label>Leave club</Label></button>}
        </div>
        <ClubEvents key={club} club={club} owner={owner} room={room}/>
        <details>
          <summary>Members ({room.members.length})</summary>
          {room.members.map(m => <div className="club-row" key={m.id}>
            <span>{m.name} {m.username && m.username !== m.name && "@" + m.username}
              {m.id === userId && " (you)"}{m.id === room.owner_id && " · Owner"}</span>
            {owner && m.id !== userId && <button disabled={busy} onClick={() => {
              if (window.confirm("Remove " + m.name + "? They can join again.")) act("remove_member", club, "", "", m.id);
            }}><Label>Remove</Label></button>}
          </div>)}
        </details>
        <form onSubmit={event => { event.preventDefault(); if (draft.trim()) act("post", club, draft); }}>
          <label><Label>Club posts</Label><textarea placeholder="Share a game or ask a question…" maxLength={1500}
            value={draft} disabled={busy} onChange={e => write(e.target.value)} /></label>
          <button className="club-gold" disabled={busy || !draft.trim()}><Label>Post</Label></button>
        </form>
        {!room.posts.length && <p>No posts yet. Start the discussion.</p>}
        {room.posts.length === 50 && <p>Showing the latest 50 posts.</p>}
        {room.posts.map(post => <article className="club-card" key={post.id}>
          <div className="club-row">
            <div><strong>{post.author_name}</strong> <small>{new Date(post.created_at).toLocaleString()}</small></div>
            {(owner || post.author_id === userId) && <button disabled={busy} onClick={() => {
              if (window.confirm("Delete this post?")) act("delete_post", club, "", "", post.id);
            }}><Label>Delete post</Label></button>}
          </div>
          <p>{post.body}</p>
        </article>)}
      </>}
    </>}
  </>;
}

export default function Clubs() {
  const { authReady, userId } = useSettings();
  return <section className="community-clubs" aria-label="Clubs">
    {authReady && userId ? <ClubPanel key={userId} userId={userId} /> :
      <><h2><Label>Clubs</Label></h2><p><Label>{authReady ? "Sign in to create or join a chess club." : "Checking account…"}</Label></p></>}
  </section>;
}
