import { useEffect, useRef, useState } from "react";
import { supabase } from "../utils/supabase";
import "./GameChat.css";
import { PlayerFlair } from "./PlayerFlair";
import { GameEmote, EmoteBar } from "./GameEmote";

const phrases = ["Good luck!", "Have fun!", "Nice move!", "Well played!", "Thanks!", "Good game!"];

async function request(gameId, action, phrase = null) {
  const { data, error } = await supabase.rpc("game_chat", {
    p_game: gameId, p_action: action, p_phrase: phrase,
  });
  if (error || !data) throw new Error();
  return data;
}

export default function GameChat({ gameId, userId, opponentId }) {
  const [players,setPlayers] = useState([]);
  useEffect(()=>{
    if (!userId || !opponentId) return;
    const controller=new AbortController();
    async function loadPlayers() {
      try {
        const {data,error}=await supabase.from("profiles").select("id,username,flair")
          .in("id",[userId,opponentId]).abortSignal(controller.signal);
        if (!error && !controller.signal.aborted && Array.isArray(data)) setPlayers(data);
      } catch { /* Keep generic labels if profiles are unavailable. */ }
    }
    loadPlayers();
    return ()=>controller.abort();
  },[userId,opponentId]);
  const [state, setState] = useState(null);
  const [lines, setLines] = useState([]);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(false);
  const [failed, setFailed] = useState(false);
  const cooldown = useRef(null);
  const serial = useRef(0);
  const reload = useRef(null);
  const sending = useRef(false);

  useEffect(() => {
    let active = true;
    let loading = false;
    let again = false;
    async function read() {
      if (!active || document.hidden || sending.current) return;
      if (loading) { again = true; return; }
      loading = true;
      const version = serial.current;
      try {
        const status = await request(gameId, "status");
        let rows = [];
        if (status.status === "ready" || status.status === "closed") {
          const { data, error } = await supabase.from("game_messages")
            .select("id,mine,phrase,sent_at").eq("game_id", gameId).eq("player_id", userId)
            .order("sent_at", { ascending: false }).limit(4);
          if (error) throw error;
          rows = data.slice().reverse();
        }
        if (active && serial.current === version) {
          setState(status);
          setLines(rows);
          setFailed(false);
        }
      } catch {
        if (active && serial.current === version) setFailed(true);
      } finally {
        loading = false;
        if (again && active) { again = false; void read(); }
      }
    }
    reload.current = read;
    const channel = supabase.channel("game-chat-" + gameId + "-" + Math.random().toString(36).slice(2))
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "game_messages", filter: "game_id=eq." + gameId,
      }, read)
      .subscribe(status => { if (status === "SUBSCRIBED") void read(); });
    void read();
    const timer = setInterval(read, 15000);
    document.addEventListener("visibilitychange", read);
    window.addEventListener("online", read);
    return () => {
      active = false;
      reload.current = null;
      clearInterval(timer);
      clearTimeout(cooldown.current);
      document.removeEventListener("visibilitychange", read);
      window.removeEventListener("online", read);
      void supabase.removeChannel(channel);
    };
  }, [gameId, userId]);

  async function act(action, phrase) {
    if (sending.current) return;
    sending.current = true;
    serial.current += 1;
    setBusy(true);
    try {
      const result = await request(gameId, action, phrase);
      if (!reload.current) return;
      if (result.status === "sent" || result.status === "wait") {
        setWait(true);
        clearTimeout(cooldown.current);
        cooldown.current = setTimeout(() => setWait(false), 5000);
      } else setState(result);
    } catch {
      setFailed(true);
      return;
    } finally {
      sending.current = false;
      setBusy(false);
    }
    reload.current?.();
  }

  const muted = state?.muted;
  const visible = state?.status === "ready" || state?.status === "closed";
  return <section className="game-chat" aria-label="Game chat">
    <div className="game-chat-top">
      <strong>Game chat</strong>
      {visible || muted ? <button type="button" disabled={busy}
        onClick={() => act(muted ? "unmute" : "mute")}>
        {muted ? "Unmute" : "Mute"}
      </button> : null}
    </div>
    {failed && <small role="alert">Chat update failed. <button type="button"
      onClick={() => reload.current?.()}>Retry</button></small>}
    {muted ? <small>Chat muted for this game.</small> : visible ? <>
      <div className="game-chat-log" role="log" aria-label="Recent phrases">
        {lines.map(line => {
          const player=players.find(p=>p.id===(line.mine ? userId : opponentId));
          return <div key={line.id}>
            <b><bdi>{player?.username || (line.mine ? "You" : "Opponent")}</bdi>
              <PlayerFlair value={player?.flair}/></b> · <GameEmote code={line.phrase}/>
          </div>;
        })}
      </div>
      {state.status === "closed" ? <small>Game chat closed.</small> :
        <><EmoteBar disabled={busy || wait || failed} send={code=>act("send",code)}/>
        <div className="game-chat-phrases">
          {phrases.map(phrase => <button key={phrase} type="button" disabled={busy || wait || failed}
            onClick={() => act("send", phrase)}>{phrase}</button>)}
        </div></>}
      {wait && <small>Wait a few seconds before sending again.</small>}
    </> : <small>{state ? "Chat unavailable." : "Connecting…"}</small>}
  </section>;
}
