import { Label } from "../context/Language";
import { useLanguage } from "../context/useLanguage";
import { LearnMenu, LearnExtras } from "./LearnExtras";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { supabase } from "../utils/supabase";
import { createCustomPieces } from "../utils/pieceThemes";
import { boardThemes } from "../utils/boardThemes";
import { useSettings } from "../context/useSettings";
import "./LearnPage.css";

function prepare(row) {
  const board = new Chess(row.fen);
  const side = board.turn() === "w" ? "White" : "Black";
  const move = board.moves({ verbose: true }).find(m => m.lan === row.answer_uci);
  if (!move) throw new Error("Invalid lesson");
  board.move(move);
  return { ...row, side, finalFen: board.fen(), san: move.san,
    mate: board.isCheckmate() };
}

async function loadLessons(drafts) {
  // RLS restricts unpublished courses and lessons to lesson admins.
  const { data, error } = await supabase.from("courses")
    .select("id,title,lessons(id,title,body,fen,hints,answer_uci,sort_order)")
    .eq("published", !drafts).eq("lessons.published", !drafts)
    .order("sort_order").order("id");
  if (error) throw error;
  return data.flatMap(course => course.lessons
    .sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id))
    .flatMap(row => {
      try { return [{ ...prepare(row), course: course.title }]; }
      catch { return []; }
    }));
}

function Exercise({ lesson, next }) {
  const { t, language } = useLanguage();
  const { settings } = useSettings();
  const [selected, select] = useState(null);
  const [message, say] = useState("");
  const [done, finish] = useState(false);
  const [count, show] = useState(0);
  const [choices, choose] = useState([]);
  const board = new Chess(lesson.fen);
  const theme = boardThemes[settings?.boardTheme] || boardThemes.green;
  const styles = {};
  if (selected) {
    styles[selected] = { backgroundColor: "#e7bc54" };
    if (settings?.showLegalMoves !== false) {
      for (const m of board.moves({ square: selected, verbose: true })) {
        styles[m.to] = { backgroundImage: m.captured
          ? "radial-gradient(circle,transparent 58%,rgba(0,0,0,.3) 60%)"
          : "radial-gradient(#14263866 20%,transparent 22%)" };
      }
    }
  }

  function check(move) {
    choose([]);
    select(null);
    if (!move) return say("That move is illegal. Try another square.");
    if (move.lan !== lesson.answer_uci) return say({ san: move.san });
    finish(true);
  }

  function attempt(from, to) {
    if (done || choices.length || !to || from === to) return;
    const moves = board.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (moves.length > 1) choose(moves);
    else check(moves[0]);
  }

  function click({ square }) {
    if (done || choices.length) return;
    if (board.get(square)?.color === board.turn()) {
      select(selected === square ? null : square);
      say("");
    } else if (selected) attempt(selected, square);
  }

  return <div className="lesson-grid">
    <div className="lesson-board">
      <Chessboard options={{
        id: "lesson-board", position: done ? lesson.finalFen : lesson.fen,
        boardOrientation: lesson.side.toLowerCase(),
        allowDragging: !done && !choices.length,
        onSquareClick: click,
        onPieceDrop: ({ sourceSquare, targetSquare }) => {
          attempt(sourceSquare, targetSquare);
          return false;
        },
        squareStyles: styles,
        pieces: createCustomPieces(settings?.pieceTheme || "cburnett"),
        darkSquareStyle: { backgroundColor: theme.dark },
        lightSquareStyle: { backgroundColor: theme.light },
      }} />
    </div>
    <article>
      <small>{lesson.course}</small>
      <h2>{lesson.title}</h2>
      <p>{lesson.body}</p>
      <strong role="status">{done
        ? language === "hi"
          ? "पाठ पूरा हुआ! " + lesson.san + (lesson.mate ? " से मात हुई।" : " सही चाल है।")
          : "Lesson complete! " + lesson.san + (lesson.mate ? " is checkmate." : " is correct.")
        : message?.san
          ? message.san + (language === "hi" ? " वैध है। कोई और चाल आज़माएँ।" : " is legal. Try another move.")
          : t(message || lesson.side + " to move")}</strong>
      {choices.length > 0 && <div>Promote to
        {choices.map(m => <button key={m.lan} onClick={() => check(m)}>
          {{ q: "Queen", r: "Rook", b: "Bishop", n: "Knight" }[m.promotion]}
        </button>)}
        <button onClick={() => choose([])}><Label>Cancel</Label></button>
      </div>}
      {!done && lesson.hints.slice(0, count).map((hint, i) =>
        <p key={hint}><Label>Hint</Label> {i + 1} · {hint}</p>)}
      {!done && count < lesson.hints.length &&
        <button onClick={() => show(count + 1)}><Label>{count ? "Next hint" : "Show hint"}</Label></button>}
      {done && <button onClick={() => { finish(false); show(0); say(""); }}><Label>Try again</Label></button>}
      {done && next && <button onClick={next}><Label>Next lesson</Label></button>}
    </article>
  </div>;
}

function AdminNavigation({ userId, drafts }) {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState(null);

  useEffect(() => {
    let active = true;
    async function checkAccess() {
      const { data, error } = await supabase.from("lesson_admins")
        .select("user_id").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      if (active) setAdmin(data?.user_id === userId);
    }
    checkAccess().catch(() => { if (active) setAdmin("error"); });
    return () => { active = false; };
  }, [userId]);

  if (!drafts || admin === true) {
    return <LessonList key={String(drafts)} drafts={drafts}
      navigation={admin === true && <div><button type="button"
        onClick={() => navigate(drafts ? "/learn" : "/learn?drafts=1")}>
        {drafts ? "Back to published lessons" : "Review drafts"}
      </button></div>} />;
  }
  if (admin === null) return <p role="status">Checking lesson access…</p>;
  return <section className="page-content learn-page">
    <h1><Label>Learn Chess</Label></h1>
    <p>{admin === "error" ? "Could not verify lesson access." : "Only lesson admins can review drafts."}</p>
    <button onClick={() => navigate("/learn")}>Back to published lessons</button>
  </section>;
}

export default function LearnPage() {
  const [params] = useSearchParams();
  const { authReady, userId } = useSettings();
  const drafts = params.get("drafts") === "1";
  const view = params.get("view");
  if (!drafts && ["practice","articles","videos"].includes(view)) {
    return <LearnExtras view={view} />;
  }
  if (authReady && userId) return <AdminNavigation key={userId} userId={userId} drafts={drafts} />;
  if (drafts && !authReady) return <p><Label>Checking account…</Label></p>;
  if (drafts) return <p>Sign in as a lesson admin to review drafts. <a href="/learn">Back to published lessons</a></p>;
  return <LessonList drafts={false} />;
}

function LessonList({ drafts, navigation }) {
  const [rows, setRows] = useState(null);
  const [index, pick] = useState(0);
  const [retry, reload] = useState(0);
  useEffect(() => {
    let active = true;
    loadLessons(drafts).then(data => { if (active) setRows(data); })
      .catch(() => { if (active) setRows(false); });
    return () => { active = false; };
  }, [retry, drafts]);

  return <section className="page-content learn-page">
    <h1><Label>Learn Chess</Label></h1>
    {!drafts && <LearnMenu view="lessons" />}
    {navigation}
    {drafts && <p>Draft review · {rows?.length || 0} unpublished lessons</p>}
    {rows === null && <p role="status"><Label>Loading lessons…</Label></p>}
    {rows === false && <p role="alert"><Label>Could not load lessons.</Label> <button
      onClick={() => { setRows(null); reload(retry + 1); }}><Label>Retry</Label></button></p>}
    {rows?.length === 0 && <p>{drafts ? "No drafts available to this account." : "No lessons available yet."}</p>}
    {rows?.length > 1 && <label><Label>Lesson</Label> <select value={index} onChange={e => pick(Number(e.target.value))}>
      {rows.map((r, i) => <option key={r.id} value={i}>{i + 1}. {r.course} · {r.title}</option>)}
    </select></label>}
    {rows?.[index] && <Exercise key={rows[index].id} lesson={rows[index]}
      next={rows[index + 1] ? () => pick(index + 1) : null} />}
  </section>;
}
