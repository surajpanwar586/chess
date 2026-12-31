import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Chess } from "chess.js";
import { useLanguage } from "../context/useLanguage";
import { supabase } from "../utils/supabase";
import "./PuzzleBattle.css";

function currentPuzzle(puzzle) {
  const board = new Chess(puzzle.fen);
  for (const move of puzzle.history) board.move(move);
  return { ...puzzle, fen: board.fen(), timed: true };
}

export default function PuzzleBattle({ account, Board }) {
  const [params, navigate] = useSearchParams();
  const room = params.get("battle");
  const { language } = useLanguage();
  const tr = (en, hi) => language === "hi" ? hi : en;
  const [state, update] = useState(null);
  const [problem, fail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, copy] = useState(false);
  const [now, tick] = useState(Date.now);
  const serial = useRef(0);
  const pending = useRef(false);
  const phase = state?.phase;
  const live = ["waiting", "ready", "playing"].includes(phase);
  const link = window.location.origin + "/puzzles?battle=" + room;

  const sync = useCallback(async (action, revision, move) => {
    // A move supersedes an outstanding poll. Never replay a move after a timeout.
    if (pending.current && action !== "move") return;
    pending.current = true;
    const id = ++serial.current;
    if (action !== "status") setBusy(true);
    try {
      const { data, error } = await supabase.rpc("puzzle_battle", {
        p_action: action, p_room: room || null, p_revision: revision ?? null, p_move: move ?? null,
      }).abortSignal(AbortSignal.timeout(8000));
      if (id !== serial.current) return;
      if (error || !data?.room) throw new Error();
      if (action === "create") {
        navigate({ battle: data.room }, { replace: true });
        return;
      }
      const time = Date.now();
      tick(time);
      update(old => ({ ...data, deadline: time + data.ms,
        feedback: data.feedback || (old && old.revision === data.revision ? old.feedback : null) }));
      fail(false);
    } catch {
      if (id === serial.current) fail(true);
    } finally {
      if (id === serial.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }, [room, navigate]);

  useEffect(() => {
    const timer = setTimeout(() => { if (account && room) sync("status"); }, 0);
    return () => {
      clearTimeout(timer);
      serial.current += 1;
      pending.current = false;
    };
  }, [account, room, sync]);

  useEffect(() => {
    if (!live) return;
    const clock = setInterval(() => tick(Date.now()), 200);
    const refresh = () => { if (!document.hidden) sync("status"); };
    const poll = setInterval(refresh, phase === "waiting" ? 1800 : 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(clock);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [live, phase, sync]);

  const seconds = Math.max(0, Math.ceil(((state?.deadline || now) - now) / 1000));
  const clock = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  const me = state?.seat - 1;
  const difference = state?.points ? state.points[me] - state.points[1 - me] : 0;
  const result = difference === 0 ? tr("Draw", "बराबरी") :
    difference > 0 ? tr("You win", "आप जीते") : tr("Opponent wins", "प्रतिद्वंद्वी जीता");
  const feedback = {
    solved: tr("Solved! +1", "सही! +1"),
    correct: tr("Correct. Find the next move.", "सही। अगली चाल खोजें।"),
    miss: tr("Mistake. Try the next puzzle.", "गलती। अगली पहेली हल करें।"),
  };

  return <section className="battle">
    <div className="battle-panel">
      <small>1 vs 1 · {tr("Unrated", "बिना रेटिंग")}</small>
      <h2>{tr("Puzzle Battle", "पहेली मुकाबला")}</h2>
      {(!state || phase === "waiting") && <p>{tr(
        "Same puzzles, three minutes. Each solution earns one point. A wrong move skips that puzzle. Either player's third mistake ends the match. Highest score wins.",
        "समान पहेलियाँ, तीन मिनट। हर हल का एक अंक। गलत चाल पर अगली पहेली आएगी। किसी भी खिलाड़ी की तीसरी गलती पर मुकाबला खत्म। सबसे अधिक अंक वाला जीतेगा।")}</p>}
      {!account ? <p><Link to="/profile">{tr("Sign in", "साइन इन करें")}</Link> {tr("to play. Then reopen your invite link.", "और फिर निमंत्रण लिंक खोलें।")}</p> :
        !room ? <button disabled={busy} onClick={() => sync("create")}>{tr("Create battle", "मुकाबला बनाएँ")}</button> :
        !state && !problem ? <p role="status">{tr("Opening battle…", "मुकाबला खुल रहा है…")}</p> : null}
      {phase === "invite" && <div>
        <p>{tr("Join a friend's invitation. Full or expired rooms cannot be joined.", "मित्र के निमंत्रण से जुड़ें। भरे हुए या समाप्त कमरे उपलब्ध नहीं हैं।")}</p>
        <button disabled={busy} onClick={() => sync("join")}>{tr("Join battle", "मुकाबले में जुड़ें")}</button>
      </div>}
      {problem && <p role="alert">{tr("Battle unavailable. Check your connection or try again shortly.", "मुकाबला उपलब्ध नहीं है। कनेक्शन जाँचें या बाद में फिर कोशिश करें।")}
        {room && !live && <button onClick={() => sync("status")}>{tr("Retry", "फिर कोशिश करें")}</button>}</p>}
      {phase === "waiting" && <>
        <p role="status">{tr("Waiting for a friend", "मित्र की प्रतीक्षा")} · {clock}</p>
        <input aria-label={tr("Invite link", "निमंत्रण लिंक")} readOnly value={link} onFocus={e => e.target.select()} />
        <button onClick={async () => {
          try { await navigator.clipboard.writeText(link); copy(true); }
          catch { copy("manual"); }
        }}>{copied === "manual" ? tr("Select and copy the link above", "ऊपर का लिंक कॉपी करें") :
          copied ? tr("Copied!", "कॉपी हुआ!") : tr("Copy invite link", "लिंक कॉपी करें")}</button>
      </>}
      {phase === "expired" && <p>{tr("Invitation expired", "निमंत्रण समाप्त")}</p>}
      {["ready","playing","over"].includes(phase) && <>
        <div className="battle-scores">
          {[me, 1 - me].map(i => <div key={i}>
            {i === me ? tr("You", "आप") : tr("Opponent", "प्रतिद्वंद्वी")}
            <strong>{state.points[i]}</strong>
            <small>{tr("Mistakes", "गलतियाँ")} {state.misses[i]}/3</small>
          </div>)}
          <b role="timer">{phase === "over" ? tr("Final", "अंतिम") : clock}</b>
        </div>
        <p role="status">{phase === "over" ? result : phase === "ready" ?
          tr("Get ready!", "तैयार रहें!") : feedback[state.feedback] || tr("Solve the first puzzle.", "पहली पहेली हल करें।")}</p>
      </>}
      {room && (phase === "over" || phase === "expired" || (!state && problem)) &&
        <button onClick={() => navigate({ battle: "" })}>{tr("New battle", "नया मुकाबला")}</button>}
    </div>
    {phase === "playing" && seconds > 0 && !problem &&
      <Board key={state.revision} puzzle={currentPuzzle(state.puzzle)}
        onTimed={move => sync("move", state.revision, move)} />}
  </section>;
}
