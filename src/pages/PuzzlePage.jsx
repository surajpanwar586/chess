import { Label } from "../context/Language";
import { useLanguage } from "../context/useLanguage";
import { useCallback, useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { supabase } from "../utils/supabase";
import { createCustomPieces } from "../utils/pieceThemes";
import { boardThemes } from "../utils/boardThemes";
import { useSettings } from "../context/useSettings";
import "./PuzzlePage.css";
import PuzzleBattle from "./PuzzleBattle";
import PuzzleTrainers from "./PuzzleTrainers";
import SaveToLibrary from "../components/SaveToLibrary";
import { rememberMiss } from "../utils/guestPuzzleMisses";
import { PuzzleReview, RatingRange } from "./PuzzleReview";
import { useSearchParams } from "react-router-dom";

const bands = ["Beginner", "Easy", "Intermediate", "Advanced", "Expert"];
const themes = {
  fork: "Fork", pin: "Pin", skewer: "Skewer", discoveredAttack: "Discovered attack",
  doubleCheck: "Double check", hangingPiece: "Hanging piece", sacrifice: "Sacrifice",
  mate: "Checkmate", mateIn1: "Mate in one", mateIn2: "Mate in two",
  endgame: "Endgame", promotion: "Promotion",
};

async function request(body) {
  const { data, error } = await supabase.functions.invoke("puzzle-play", { body });
  if (error || !data || data.error) throw new Error("Puzzle request failed");
  return data;
}

export function Practice({ puzzle, onSolve, account, setChecking, onTimed, inLibrary = false }) {
  const [outcome, setOutcome] = useState(null);
  const { settings } = useSettings();
  const [fen, setFen] = useState(puzzle.fen);
  const [history, setHistory] = useState([]);
  const [selected, select] = useState(null);
  const [promotion, promote] = useState(null);
  const [message, say] = useState("Find the best move.");
  const [busy, setBusy] = useState(false);
  const [done, finish] = useState(false);
  const active = useRef(true);
  const lock = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const side = puzzle.fen.split(" ")[1] === "w" ? "white" : "black";
  const board = new Chess(fen);
  const theme = boardThemes[settings?.boardTheme] || boardThemes.green;
  const styles = {};
  if (selected) {
    styles[selected] = { backgroundColor: "#e7bc54" };
    if (settings?.showLegalMoves !== false) {
      for (const option of board.moves({ square: selected, verbose: true })) {
        styles[option.to] = {
          backgroundImage: option.captured
            ? "radial-gradient(circle, transparent 58%, rgba(0,0,0,0.3) 60%)"
            : "radial-gradient(#14263866 20%,transparent 22%)",
        };
      }
    }
  }

  async function submit(move) {
    if (lock.current || done) return;
    lock.current = true;
    setBusy(true);
    if (!onTimed) setChecking(true);
    select(null);
    promote(null);
    say("Checking…");
    try {
      if (onTimed) {
        await onTimed(move);
        if (active.current) say("Find the best move.");
        return;
      }
      const result = await request({
        action: puzzle.day ? "dailyMove" : "move", day: puzzle.day,
        id: puzzle.id, history, move, account,
      });
      if (!active.current) return;
      if (result.expired) {
        say("A new day has started. Reload to play today's puzzle.");
        return;
      }
      if (result.outcome) setOutcome(first => first ?? result.outcome);
      if (!result.correct) {
        if (!account && !puzzle.day && !puzzle.review) rememberMiss(puzzle);
        say("Try another move.");
        return;
      }
      const next = new Chess(fen);
      next.move(move);
      setFen(next.fen());
      if (result.solved) {
        finish(true);
        say("Solved! Well played.");
        onSolve(result.daily);
        return;
      }
      say("Correct. Opponent replies…");
      next.move(result.reply);
      await new Promise(resolve => setTimeout(resolve, 450));
      if (!active.current) return;
      setHistory([...history, move, result.reply]);
      setFen(next.fen());
      say("Correct. Find the next move.");
    } catch {
      if (active.current) {
        setFen(fen);
        say("Could not check the move. Try again.");
      }
    } finally {
      lock.current = false;
      if (active.current) { setBusy(false); if (!onTimed) setChecking(false); }
    }
  }

  function attempt(from, to) {
    if (busy || done || promotion || !from || !to) return;
    const choices = board.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (!choices.length) {
      say("That move is illegal.");
      select(null);
    } else if (choices[0].promotion) {
      promote(choices);
    } else {
      submit(choices[0].lan);
    }
  }

  function click({ square }) {
    if (busy || done || promotion) return;
    if (board.get(square)?.color === board.turn()) select(selected === square ? null : square);
    else if (selected) attempt(selected, square);
  }

  return (
    <div className="pz-layout">
      <div className="pz-board">
        <Chessboard options={{
          id: "puzzle-board", position: fen, boardOrientation: side,
          allowDragging: !busy && !done && !promotion,
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            attempt(sourceSquare, targetSquare);
            return false;
          },
          onSquareClick: click, squareStyles: styles,
          pieces: createCustomPieces(settings?.pieceTheme || "cburnett"),
          darkSquareStyle: { backgroundColor: theme.dark },
          lightSquareStyle: { backgroundColor: theme.light },
        }} />
      </div>
      <div className="pz-info">
        <small>#{puzzle.id} · Puzzle difficulty {puzzle.rating}</small>
        {account && !puzzle.day && !puzzle.timed && (
          <div className="pz-score">
            Your puzzle rating
            <strong>{outcome?.playerRating ?? puzzle.playerRating}</strong>
            {outcome?.recorded && <span>{outcome.delta > 0 ? "+" : ""}{outcome.delta} points</span>}
            <small>{!puzzle.rated || (outcome && !outcome.recorded) ? "Practice · Already rated" :
              outcome ? "Result saved · Further tries are practice" :
              "Rated · First mistake or full solution counts"}</small>
          </div>
        )}
        <h2><Label>{done ? "Puzzle solved" : side === "white" ? "Play as White" : "Play as Black"}</Label></h2>
        <p role="status"><Label>{message}</Label></p>
        {!inLibrary && !onTimed && !puzzle.timed && <SaveToLibrary kind="puzzle" source={puzzle.id} />}
        {promotion && <div className="pz-promote">
          {promotion.map(m => <button key={m.lan} onClick={() => submit(m.lan)}>
            {({ q:"Queen", r:"Rook", b:"Bishop", n:"Knight" })[m.promotion]}
          </button>)}
          <button onClick={() => promote(null)}><Label>Cancel</Label></button>
        </div>}
      </div>
    </div>
  );
}

function Round({ band, range, theme, account, recent, remember, onSolve, next, checking, setChecking }) {
  const [empty, setEmpty] = useState(false);
  const [puzzle, setPuzzle] = useState(null);
  const [failed, setFailed] = useState(false);
  const [solved, setSolved] = useState(false);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      const load = range ? supabase.rpc("puzzle_library", {
        p_mode: "custom", p_min: range[0], p_max: range[1], p_theme: theme, p_recent: recent,
      }).then(({ data, error }) => {
        if (error) throw error;
        return data;
      }) : request({ action: "next", band, theme, account, recent });
      load.then(row => {
        if (!active) return;
        if (row.empty) return setEmpty(true);
        if (account && !Number.isInteger(row.playerRating)) throw new Error("Missing rating");
        if (!row.id || !row.fen) throw new Error("Invalid puzzle");
        new Chess(row.fen);
        setPuzzle(row);
      }).catch(() => { if (active) setFailed(true); });
    }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [account, band, theme, recent, range]);
  if (empty) return <p role="status"><Label>No matching puzzles. Change the theme or difficulty.</Label></p>;
  if (failed) return <p role="alert"><Label>Could not load puzzle.</Label> <button onClick={next}><Label>Retry</Label></button></p>;
  if (!puzzle) return <p role="status"><Label>Loading puzzle…</Label></p>;
  return <>
    <Practice puzzle={puzzle} account={account} setChecking={setChecking} onSolve={() => { setSolved(true); onSolve(); }} />
    <button disabled={checking} className="pz-next" onClick={() => { remember(puzzle.id); next(); }}>
      <Label>{solved ? "Next puzzle" : "Skip puzzle"}</Label>
    </button>
  </>;
}

function Daily({ account, setChecking }) {
  const [puzzle, setPuzzle] = useState(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [solved, setSolved] = useState(false);
  useEffect(() => {
    let active = true;
    let timer = setTimeout(async () => {
      try {
        const row = await request({ action: "daily", account });
        if (!active) return;
        if (!row.day || !row.fen || !Number.isFinite(row.remainingMs)) throw new Error();
        new Chess(row.fen);
        setFailed(false);
        setPuzzle(row);
        setSolved(row.completed);
        timer = setTimeout(() => {
          setPuzzle(null);
          setChecking(false);
          setReload(n => n + 1);
        }, row.remainingMs + 500);
      } catch {
        if (active) setFailed(true);
      }
    }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [account, reload, setChecking]);

  if (failed) return <p role="alert"><Label>Daily puzzle unavailable.</Label> <button onClick={() => {
    setFailed(false);
    setReload(n => n + 1);
  }}><Label>Retry</Label></button></p>;
  if (!puzzle) return <p role="status"><Label>Loading daily puzzle…</Label></p>;
  return <>
    <div className="pz-daily">
      <strong>{puzzle.day} · <Label>{solved ? "Completed today" : "Daily challenge"}</Label></strong>
      {account ? <>
        <span><Label>Current streak</Label> <b>{puzzle.streak}</b></span>
        <span><Label>Best streak</Label> <b>{puzzle.best}</b></span>
      </> : <span><Label>Sign in before solving to save your streak.</Label></span>}
    </div>
    <p>New puzzle at midnight IST. Retry freely. Daily play is unrated.</p>
    <Practice key={puzzle.day} puzzle={puzzle} account={account} setChecking={setChecking}
      onSolve={state => { setPuzzle(state); setSolved(true); }} />
  </>;
}

function Timed({ account, checking, setChecking }) {
  const [round, setRound] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [problem, setProblem] = useState(false);
  const alive = useRef(false);
  const locked = useRef(false);

  const sync = useCallback(async (action, extra = {}) => {
    if (locked.current) return;
    locked.current = true;
    setChecking(true);
    setProblem(false);
    try {
      const row = await request({ account, action, ...extra });
      if (!alive.current) return;
      if (!row.revision || (row.running && !row.puzzle)) throw new Error("Invalid round");
      setRound({ ...row, until: Date.now() + row.remainingMs });
      setSeconds(Math.ceil(row.remainingMs / 1000));
    } catch {
      if (alive.current) setProblem(true);
    } finally {
      locked.current = false;
      if (alive.current) setChecking(false);
    }
  }, [account, setChecking]);

  useEffect(() => {
    alive.current = true;
    const timer = setTimeout(() => sync("timedStatus"), 0);
    return () => { alive.current = false; clearTimeout(timer); };
  }, [sync]);

  useEffect(() => {
    if (!round?.running || problem) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((round.until - Date.now()) / 1000));
      setSeconds(left);
      if (!left) sync("timedStatus");
    }, 200);
    return () => clearInterval(timer);
  }, [round, problem, sync]);

  if (problem) return <p role="alert">Connection interrupted. The clock keeps running.{" "}
    <button disabled={checking} onClick={() => sync("timedStatus")}>Reconnect</button></p>;
  if (!round) return <p role="status">Loading timed puzzles…</p>;
  const { revision, minutes, score, mistakes, running } = round;
  const clock = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  return <>
    <div className="pz-daily">
      <strong><Label>Personal bests</Label></strong>
      <span>3 min <b>{round.bestThree}</b></span>
      <span>5 min <b>{round.bestFive}</b></span>
    </div>
    {running ? <>
      <div className="pz-timer">
        <strong role="timer" className={seconds <= 10 ? "pz-low" : ""}>{clock}</strong>
        <span><Label>Score</Label> <b>{score}</b></span>
        <span><Label>Mistakes</Label> <b>{mistakes} / 3</b></span>
      </div>
      <div className="pz-verdict" role="status">{round.feedback || "Solve as many as you can."}</div>
      {seconds > 0 && <Practice key={revision} puzzle={round.puzzle} account={account}
        setChecking={setChecking} onTimed={move => sync("timedMove", { revision, move })} />}
      <button className="pz-next" disabled={checking} onClick={() => {
        if (window.confirm("End this round? Your best score is saved.")) sync("timedEnd", { revision });
      }}><Label>End round</Label></button>
      <p>Leaving this mode does not pause the clock.</p>
    </> : <>
      {minutes && <div className="pz-daily" role="status">
        <strong>{mistakes === 3 ? "Three mistakes" : "Round over"} · {minutes} min</strong>
        <span><Label>Score</Label> <b>{score}</b></span><span><Label>Mistakes</Label> <b>{mistakes} / 3</b></span>
      </div>}
      <p>Each solved puzzle earns one point. A wrong legal move costs one mistake and
        advances to the next puzzle. The round ends after three mistakes or when time runs out.</p>
      <p>Timed play does not affect your puzzle rating or daily streak.</p>
      <div className="pz-modes">
        {[3, 5].map(duration => <button key={duration} disabled={checking}
          onClick={() => sync("timedStart", { revision, minutes: duration })}>
          Start {duration} minutes
        </button>)}
      </div>
    </>}
  </>;
}

export default function PuzzlePage() {
  const { authReady, userId } = useSettings();
  return (
    <section className="page-content pz">
      <h1><Label>Chess Puzzles</Label></h1>
      {authReady ? <Session key={userId || "guest"} account={userId || null} /> :
        <p role="status"><Label>Checking account…</Label></p>}
    </section>
  );
}

function Session({ account }) {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const [otherMode, setOtherMode] = useState("Practice");
  const mode = params.has("battle") ? "Battle" : otherMode;
  function setMode(name) {
    if (name === mode) return;
    if (name === "Battle") setParams({ battle: "" });
    else {
      setOtherMode(name);
      if (params.has("battle")) setParams({});
    }
  }
  const [band, setBand] = useState(account ? -1 : 0);
  const [range, setRange] = useState([1000,1500]);
  const [theme, setTheme] = useState("");
  const [checking, setChecking] = useState(false);
  const [round, setRound] = useState(0);
  const [recent, setRecent] = useState([]);
  const [count, setCount] = useState(0);
  return (
    <>
      <div className="pz-modes">
        {["Practice", "Daily puzzle", "Timed", "Battle", "Missed", "Archive", "Vision", "Solo chess"].map(name => (
          <button key={name} disabled={checking} aria-pressed={mode === name}
            onClick={() => setMode(name)}><Label>{name}</Label></button>
        ))}
      </div>
      {mode === "Vision" || mode === "Solo chess" ?
        <PuzzleTrainers mode={mode} account={account} /> :
        mode === "Missed" || mode === "Archive" ?
        <PuzzleReview key={mode} mode={mode} account={account} Board={Practice}
          checking={checking} setChecking={setChecking} /> :
        mode === "Battle" ? <PuzzleBattle key={params.get("battle")} account={account} Board={Practice} /> : mode === "Timed" ? (account ?
        <Timed account={account} checking={checking} setChecking={setChecking} /> :
        <p><Label>Sign in to start a timed round and save your personal bests.</Label></p>
      ) : mode === "Daily puzzle" ? <Daily account={account} setChecking={setChecking} /> : <>
      {!account && <p><Label>Guest practice · Sign in to track your puzzle rating.</Label></p>}
      <div className="pz-tools">
        <label><Label>Difficulty</Label> <select disabled={checking} value={band} onChange={e => setBand(Number(e.target.value))}>
          {account && <option value={-1}>{t("Auto · My rating")}</option>}
          {bands.map((name, i) => <option key={name} value={i}>{t(name)}</option>)}
          <option value={5}>{t("Custom rating")}</option>
        </select></label>
        <label><Label>Theme</Label> <select disabled={checking} value={theme} onChange={e => setTheme(e.target.value)}>
          <option value="">{t("All themes")}</option>
          {Object.entries(themes).map(([key, title]) => <option key={key} value={key}>{t(title)}</option>)}
        </select></label>
        <strong><Label>Solved this visit ·</Label> {count}</strong>
      </div>
      {band === 5 && <RatingRange range={range} disabled={checking}
        apply={value => { setRange(value); setRound(n => n + 1); }} />}
      <Round key={[band, theme, round].join("-")} band={band === -1 ? null : band}
        range={band === 5 ? range : null}
        account={account} theme={theme || null} recent={recent}
        checking={checking} setChecking={setChecking}
        remember={id => setRecent(old => [...old.slice(-19), id])}
        onSolve={() => setCount(n => n + 1)} next={() => setRound(n => n + 1)} />
      </>}
    </>
  );
}
