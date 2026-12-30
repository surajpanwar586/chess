import FairPlay from "../components/FairPlay";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { supabase } from "../utils/supabase";
import "../components/Moderation.css";

const tabs = { reports: "Open reports", bans: "Active bans", history: "Action history" };
const actions = { dismiss: "Dismiss", warn: "Warn", ban: "Ban", unban: "Unban" };

function Dashboard({ userId }) {
  const [tab, setTab] = useState("reports");
  const [page, setPage] = useState(0);
  const [version, refresh] = useState(0);
  const [rows, setRows] = useState(null);
  const [issue, setIssue] = useState("");
  const [notice, notify] = useState("");
  const [review, select] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (tab === "fair") return;
        const { data, error } = await supabase.rpc("moderation_dashboard", { p_tab: tab, p_page: page });
        if (error || !Array.isArray(data)) throw error;
        if (active) setRows(data);
      } catch (err) {
        if (active) setIssue(err?.code === "42501" ? "Moderator access required." : "Could not load moderation data.");
      }
    }
    load();
    return () => { active = false; };
  }, [tab, page, version]);

  function show(next, number, text = "") {
    setIssue("");
    notify(text);
    setTab(next);
    setPage(number);
    setRows(null);
    select(null);
    refresh(v => v + 1);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !review) return;
    const reason = new FormData(event.currentTarget).get("reason").trim().replace(/\s+/g, " ");
    if (reason.length < 3) return notify("Enter a reason of at least three characters.");
    const { row, action } = review;
    if (!window.confirm(actions[action] + " · " + row.name + " (" + (row.reported_id || row.player_id) + ")?")) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("review_player", {
        p_player: row.reported_id || row.player_id, p_action: action,
        p_report: action === "unban" ? null : row.id, p_reason: reason,
      });
      if (error) throw error;
      show(tab, rows.length === 1 && page ? page - 1 : page, "Action recorded.");
    } catch {
      notify("Action not confirmed. Refresh the list to check access and report status.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="mod-actions">
      {Object.entries(tabs).map(([key,label]) => <button key={key} disabled={busy}
        aria-pressed={key === tab} onClick={() => show(key,0)}>{label}</button>)}
      <button disabled={busy} aria-pressed={tab === "fair"} onClick={() => show("fair",0)}>Fair play</button>
      <button disabled={busy} onClick={() => show(tab,page)}>Refresh</button>
    </div>
    {issue && <p role="alert">{issue}</p>}
    {notice && <p role="status">{notice}</p>}
    {tab === "fair" && <FairPlay key={version} userId={userId} />}
    {tab !== "fair" && !rows && !issue && <p role="status">Checking access…</p>}
    {rows?.length === 0 && <p>No entries on this page.</p>}
    {rows?.map(row => {
      const target = row.reported_id || row.player_id;
      const choices = tab === "history" ? [] : tab === "bans" ? ["unban"]
        : row.banned ? ["dismiss"] : ["dismiss", "warn", "ban"];
      return <article key={row.id}>
        <h2>{row.name} {row.username && "@" + row.username}</h2>
        <small>Player · {target}</small>
        <p><strong>{row.action ? actions[row.action] : row.reason}</strong>
          {" · "}{new Date(row.reported_at || row.acted_at).toLocaleString()}</p>
        {row.action && <><p>{row.reason}</p><small>Moderator · {row.moderator_id}</small></>}
        {row.reporter_id && <small>Reporter · {row.reporter_id}</small>}
        {row.game_id && <small>Game · {row.game_id}</small>}
        {row.details && <p>{row.details}</p>}
        {row.message_body && <blockquote>{row.message_body}</blockquote>}
        {row.banned && <p>Already banned from online play</p>}
        {target !== userId && <div className="mod-actions">
          {choices.map(action => <button key={action} disabled={busy}
            className={action === "ban" ? "mod-danger" : ""}
            onClick={() => { notify(""); select({ row, action }); }}>{actions[action]}</button>)}
        </div>}
        {review?.row.id === row.id && <form key={review.action} onSubmit={submit}>
          {review.action === "ban" && <p role="alert">This stops online play, aborts ongoing games and cancels pending invitations.
            Unbanning will not restore those games.</p>}
          {review.action !== "dismiss" && <p>The player will see this reason. Keep the reporter’s identity private.</p>}
          <label>Decision reason<textarea required name="reason" minLength={3} maxLength={500} disabled={busy} /></label>
          <button disabled={busy}>Confirm {review.action}</button>
          <button disabled={busy} type="button" onClick={() => select(null)}>Cancel</button>
        </form>}
      </article>;
    })}
    {rows && (page > 0 || rows.length === 25) && <div className="mod-actions">
      <button disabled={!page || busy} onClick={() => show(tab,page-1)}>Previous</button>
      <span>Page {page+1}</span>
      <button disabled={rows.length < 25 || busy} onClick={() => show(tab,page+1)}>Next</button>
    </div>}
  </>;
}

export default function AdminPage() {
  const { authReady, userId } = useSettings();
  return <section className="mod70">
    <Link to="/profile">← Profile</Link>
    <h1>Admin dashboard</h1>
    {authReady && userId ? <Dashboard key={userId} userId={userId} />
      : <p>{authReady ? "Sign in with your moderator account." : "Checking account…"}</p>}
  </section>;
}
