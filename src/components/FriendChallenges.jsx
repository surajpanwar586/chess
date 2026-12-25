import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../utils/supabase";
import TimeControlPicker from "./TimeControlPicker";
import "./FriendChallenges.css";

function ChallengeDialog({ opponent, busy, send, close }) {
  const dialog = useRef(null);
  const [control, setControl] = useState("10+0");
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={dialog} className="challenge-dialog" aria-labelledby="challenge-title"
    onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <h2 id="challenge-title">Challenge {opponent.name}</h2>
    <p>Casual game · You play White · Expires in 2 minutes</p>
    <TimeControlPicker value={control} onChange={setControl} disabled={busy} />
    <div className="friend-actions">
      <button type="button" disabled={busy} data-primary="true"
        onClick={() => send("send", opponent.id, control)}>{busy ? "Sending…" : "Send challenge"}</button>
      <button type="button" disabled={busy} onClick={close}>Cancel</button>
    </div>
  </dialog>;
}

export default function FriendChallenges({ opponent, close }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [notice, notify] = useState("");
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [version, refresh] = useState(0);
  const watching = useRef(new Set());
  const alive = useRef(false);
  const lock = useRef(false);
  const serial = useRef(0);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  useEffect(() => {
    let active = true;
    let pending = false;
    let timer;
    async function read() {
      if (!active || pending) return;
      clearTimeout(timer);
      let delay = 5000;
      try {
        if (document.hidden || lock.current) return;
        pending = true;
        const started = serial.current;
        const { data, error } = await supabase.rpc("list_friend_challenges");
        if (!active || lock.current || started !== serial.current) return;
        if (error || !Array.isArray(data)) throw new Error();
        setOffline(false);
        // Only follow a newly accepted outgoing request. Returning to Community
        // during a game should leave the player free to stay on this page.
        const accepted = data.find(r => r.outgoing && r.game_id && watching.current.has(r.challenge_id));
        if (accepted) {
          watching.current.clear();
          navigate("/play/online/" + accepted.game_id);
          return;
        }
        const outgoing = data.filter(r => r.outgoing && !r.game_id);
        if (outgoing.length) delay = 2000;
        if ([...watching.current].some(id => !data.some(r => r.challenge_id === id))) {
          notify("A challenge expired or was declined.");
        }
        watching.current = new Set(outgoing.map(r => r.challenge_id));
        setRows(data);
      } catch {
        if (active) setOffline(true);
      } finally {
        pending = false;
        if (active) timer = setTimeout(read, delay);
      }
    }
    read();
    document.addEventListener("visibilitychange", read);
    window.addEventListener("online", read);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", read);
      window.removeEventListener("online", read);
    };
  }, [navigate, version]);

  async function act(action, id, control = null) {
    if (lock.current) return;
    lock.current = true;
    serial.current += 1;
    setBusy(true);
    notify("");
    try {
      const { data, error } = await supabase.rpc("friend_challenge_action", {
        p_action: action, p_id: id, p_control: control,
      });
      if (!alive.current) return;
      if (error || !data) throw new Error();
      if (data.status === "active" && data.gameId) {
        navigate("/play/online/" + data.gameId);
        return;
      }
      if (data.status === "sent") {
        watching.current.add(data.challengeId);
        notify("Challenge sent. Stay on Community to open the game automatically.");
      } else if (data.status === "closed") {
        watching.current.delete(id);
        notify(action === "cancel" ? "Challenge canceled." : "Challenge declined.");
      } else if (data.status === "pending") {
        notify("You already have a pending challenge with this friend.");
      } else {
        notify("This challenge expired or is no longer available.");
      }
    } catch {
      if (alive.current) notify("Could not confirm the change. Check the challenge list before retrying.");
    } finally {
      lock.current = false;
      if (alive.current) {
        setBusy(false);
        close();
        refresh(v => v + 1);
      }
    }
  }

  return <>
    {opponent && <ChallengeDialog opponent={opponent} busy={busy} close={close} send={act} />}
    {offline && <p role="alert">Challenge updates interrupted. Retrying…</p>}
    {notice && <p role="status">{notice}</p>}
    {rows.length > 0 && <div className="challenge-list">
      <h3>Game challenges</h3>
      <ul>{rows.map(row => <li key={row.challenge_id}>
        <div className="friend-identity">
          <strong>{row.player_name} · {row.time_control}</strong>
          <small>Casual · You play {row.outgoing ? "White" : "Black"}</small>
          {!row.game_id && <small>{row.outgoing ? "Waiting for reply" : "Incoming challenge"} · {row.seconds_left}s left</small>}
        </div>
        <div className="friend-actions">
          {row.game_id ? <button type="button" data-primary="true"
            onClick={() => navigate("/play/online/" + row.game_id)}>Resume game</button>
            : row.outgoing ? <button type="button" disabled={busy}
              onClick={() => act("cancel", row.challenge_id)}>Cancel challenge</button>
            : <>
              <button type="button" disabled={busy} data-primary="true"
                onClick={() => act("accept", row.challenge_id)}>Accept challenge</button>
              <button type="button" disabled={busy}
                onClick={() => act("decline", row.challenge_id)}>Decline</button>
            </>}
        </div>
      </li>)}</ul>
    </div>}
  </>;
}
