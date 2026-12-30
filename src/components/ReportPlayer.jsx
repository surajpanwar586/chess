import { useRef, useState } from "react";
import { supabase } from "../utils/supabase";
import "./Moderation.css";

export default function ReportPlayer({ player, name, gameId = null }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [notice, notify] = useState("");
  const [sent, done] = useState(false);

  async function send(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    notify("");
    try {
      const { error } = await supabase.rpc("report_player", {
        p_player: player, p_game: gameId, p_reason: form.get("reason"),
        p_details: form.get("details").trim(),
      });
      if (error) throw error;
      done(true);
      notify("Report sent for moderator review.");
    } catch (err) {
      notify(err?.code === "23505" ? "You already have an open report about this player."
        : err?.message === "Report limit reached" ? "Report limit reached. Try again later."
        : "Could not confirm your report. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" onClick={() => {
      notify("");
      done(false);
      dialog.current.showModal();
    }}>{gameId ? "Report opponent" : "Report player"}</button>
    <dialog ref={dialog} aria-label="Report player" className="mod70"
      onCancel={e => { if (busy) e.preventDefault(); }}>
      <h2>Report {name}</h2>
      {notice && <p role="status">{notice}</p>}
      {!sent && <form onSubmit={send}>
        <label>Reason<select required name="reason" defaultValue="">
          <option disabled value="">Choose a reason</option>
          <option value="harassment">Harassment</option><option value="spam">Spam</option>
          <option value="cheating">Suspected cheating</option>
          <option value="inappropriate">Inappropriate content</option><option value="other">Other</option>
        </select></label>
        <label>Details (optional)<textarea name="details" maxLength={1000} placeholder="Describe what happened. Avoid personal information." /></label>
        {gameId && <small>This report includes the game ID.</small>}
        <button type="submit" disabled={busy}>Send report</button>
      </form>}
      <button type="button" disabled={busy} onClick={() => dialog.current.close()}>{sent ? "Close" : "Cancel"}</button>
    </dialog>
  </>;
}
