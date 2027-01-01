import { Label } from "../context/Language";
import { useLanguage } from "../context/useLanguage";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { useSettings } from "../context/useSettings";
import { boardThemes } from "../utils/boardThemes";
import { createCustomPieces } from "../utils/pieceThemes";
import { checkPosition, draftFrom, editorFen, parseStudy, snapshot } from "../utils/positionTools";
import EvaluationBar from "../components/EvaluationBar";
import ChessBoard from "../components/ChessBoard";
import PracticeSources from "../components/PracticeSources";
import OpeningExplorer from "../components/OpeningExplorer";
import Tablebase from "../components/Tablebase";
import MoveExplanation from "../components/MoveExplanation";
import { bots } from "../utils/bots";
import "./AnalysisPage.css";

const initial = new Chess().fen();
const symbols = { K:"♔", Q:"♕", R:"♖", B:"♗", N:"♘", P:"♙", k:"♚", q:"♛", r:"♜", b:"♝", n:"♞", p:"♟", ".":"" };
const names = { k:"king", q:"queen", r:"rook", b:"bishop", n:"knight", p:"pawn" };
const describe = code => code === "." ? "empty" :
  (code === code.toUpperCase() ? "White " : "Black ") + names[code.toLowerCase()];

function download(format, text) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text + "\n"], { type: "text/plain;charset=utf-8" }));
  link.download = "analysis." + format;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

function Editor({ fen, apply, cancel }) {
  const [draft, setDraft] = useState(() => draftFrom(fen));
  const [piece, setPiece] = useState("K");
  const [error, setError] = useState("");
  function place(i) {
    const cells = [...draft.cells];
    cells[i] = piece;
    setDraft({ ...draft, cells, rights: "-", ep: "-" });
  }
  return (
    <div className="study-grid">
      <div className="study-editor">
        {draft.cells.map((code, i) => {
          const rank = 8 - Math.floor(i / 8);
          const square = "abcdefgh"[i % 8] + rank;
          return <button key={square} className={(rank + i) % 2 ? "dark" : ""}
            aria-label={square + " " + describe(code)} onClick={() => place(i)}>
            <small>{square}</small>{symbols[code]}
          </button>;
        })}
      </div>
      <div className="study-panel">
        <h2><Label>Position editor</Label></h2>
        <p>Select a piece, then click a square. Editing clears castling and en passant rights.</p>
        <div className="study-pieces">
          {[..."KQRBNPkqrbnp"].map(code => <button key={code} aria-label={describe(code)}
            aria-pressed={piece === code} onClick={() => setPiece(code)}>{symbols[code]}</button>)}
        </div>
        <div className="study-actions">
          <button aria-pressed={piece === "."} onClick={() => setPiece(".")}><Label>Erase</Label></button>
          <button onClick={() => setDraft(draftFrom("8/8/8/8/8/8/8/8 w - - 0 1"))}><Label>Clear board</Label></button>
          <button onClick={() => setDraft(draftFrom(initial))}><Label>Starting position</Label></button>
        </div>
        <label><Label>Side to move</Label> <select value={draft.turn} onChange={e => setDraft({ ...draft, turn: e.target.value, ep: "-" })}>
          <option value="w"><Label>White</Label></option><option value="b"><Label>Black</Label></option>
        </select></label>
        <fieldset><legend><Label>Castling rights</Label></legend>
          {["K","Q","k","q"].map((flag, i) => <label key={flag}>
            <input type="checkbox" checked={draft.rights.includes(flag)}
              onChange={e => setDraft({ ...draft, rights: e.target.checked ?
                draft.rights + flag : draft.rights.replace(flag, "") })} />
            {i < 2 ? "White" : "Black"} {i % 2 ? "O-O-O" : "O-O"}
          </label>)}
        </fieldset>
        <code>{editorFen(draft)}</code>
        {error && <p role="alert">{error}</p>}
        <div className="study-actions">
          <button className="study-primary" onClick={() => {
            try { apply(snapshot(checkPosition(editorFen(draft)))); }
            catch (err) { setError(err.message); }
          }}><Label>Apply position</Label></button>
          <button onClick={() => window.location.assign("/variants/custom.html?fen=" + encodeURIComponent(editorFen(draft)))}>
            Custom game
          </button>
          <button onClick={cancel}><Label>Cancel</Label></button>
        </div>
      </div>
    </div>
  );
}

export default function AnalysisPage() {
  const { t } = useLanguage();
  const { state } = useLocation();
  const { settings, userId } = useSettings();
  const theme = boardThemes[settings?.boardTheme] || boardThemes.green;
  const [study, setStudy] = useState(() => {
    try {
      if (state?.pgn) return parseStudy(state.pgn);
      return snapshot(checkPosition(state?.fen || initial));
    }
    catch { return snapshot(new Chess()); }
  });
  const [ply, setPly] = useState(() => Number.isInteger(state?.ply) ?
    Math.max(0, Math.min(state.ply, study.moves.length)) : 0);
  const [editing, setEditing] = useState(false);
  const [original, setOriginal] = useState(null);
  const [practice, setPractice] = useState(null);
  const [bot, setBot] = useState(bots.find(item => item.id === "intermediate"));
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [flipped, setFlipped] = useState(false);
  const [engine, setEngine] = useState(false);
  const [suggestion, setSuggestion] = useState(null);
  const { moves } = study;
  const fen = moves[ply - 1]?.after ?? study.start;
  const position = new Chess(fen);
  const orientation = flipped ? "black" : "white";

  function load(next, index = next.moves.length) {
    setOriginal(null);
    setStudy(next);
    setPly(index);
    setEditing(false);
    setError("");
    setSuggestion(null);
  }

  function explore(san) {
    if (moves[ply]?.san === san) {
      setPly(ply + 1);
      return;
    }
    const branch = new Chess(study.start);
    for (const move of moves.slice(0, ply)) branch.move(move.san);
    branch.move(san);
    if (!original) setOriginal({ study, ply });
    setStudy(snapshot(branch));
    setPly(ply + 1);
    setSuggestion(null);
  }

  if (practice) return (
    <section className="page-content">
      <div className="computer-game-header">
        <span><Label>You:</Label> <Label>{practice === "w" ? "White" : "Black"}</Label>
          {" · "}<Label>Opponent:</Label> <Label>{bot.name}</Label> · <Label>{bot.strength}</Label></span>
        <button className="primary-button" onClick={() => setPractice(null)}>
          <Label>Return to analysis</Label>
        </button>
      </div>
      <ChessBoard mode="computer" playerColor={practice} bot={bot} practiceFen={fen} />
    </section>
  );

  return (
    <section className="page-content study">
      <Link to="/play"><Label>← Back to Play</Label></Link>
      <h1><Label>Analysis board</Label></h1>
      <Link className="history-entry" to="/archive"><Label>Game archive</Label></Link>
      {editing ? <Editor fen={fen} apply={load} cancel={() => setEditing(false)} /> :
        <div className="study-grid">
          <div>
            <div style={{ width: "100%", aspectRatio: "1" }}><Chessboard options={{
              id: "study-board", position: fen, boardOrientation: orientation, allowDragging: false,
              pieces: createCustomPieces(settings?.pieceTheme || "cburnett"),
              darkSquareStyle: { backgroundColor: theme.dark },
              lightSquareStyle: { backgroundColor: theme.light },
              arrows: engine && suggestion?.fen === fen ? [suggestion.arrow] : [],
            }} /></div>
            <div className="study-actions">
              <button disabled={!ply} onClick={() => setPly(0)}><Label>First</Label></button>
              <button disabled={!ply} onClick={() => setPly(ply - 1)}><Label>Previous</Label></button>
              <button disabled={ply === moves.length} onClick={() => setPly(ply + 1)}><Label>Next</Label></button>
              <button disabled={ply === moves.length} onClick={() => setPly(moves.length)}><Label>Last</Label></button>
              <button onClick={() => setFlipped(!flipped)}><Label>Flip</Label></button>
            </div>
            <p role="status">{ply} / {moves.length} · {position.isCheckmate() ? "Checkmate" : position.isDraw() ? "Draw" : position.turn() === "w" ? "White to move" : "Black to move"}</p>
            <MoveExplanation move={moves[ply - 1]} />
            {engine && <EvaluationBar key={fen} fen={fen} orientation={orientation}
              gameOver={position.isGameOver()} onSuggestion={setSuggestion} />}
          </div>
          <div className="study-panel">
            <Tablebase key={fen} position={position} play={explore} />
            <OpeningExplorer key={userId || "guest"} userId={userId} fen={position.fen()} play={explore}
              restore={original ? () => load(original.study, original.ply) : null} />
            <h2><Label>Practice from here</Label></h2>
            <PracticeSources load={load} opening={study.opening} />
            <select aria-label={t("Practice opponent")} value={bot.id}
              onChange={e => setBot(bots.find(item => item.id === e.target.value))}>
              {bots.map(item => <option key={item.id} value={item.id}>{t(item.name)} · {t(item.strength)}</option>)}
            </select>
            {position.isGameOver() ? <p><Label>Choose an earlier move to practice.</Label></p> :
              <div className="study-actions">
                {["w", "b"].map(color => <button key={color}
                  className={color === position.turn() ? "study-primary" : ""}
                  onClick={() => { setEngine(false); setSuggestion(null); setPractice(color); }}>
                  <Label>{color === "w" ? "Play White" : "Play Black"}</Label>
                </button>)}
              </div>}
            <h2><Label>Import a game or position</Label></h2>
            <label htmlFor="study-input"><Label>PGN or FEN</Label></label>
            <textarea id="study-input" rows={5} maxLength={100000} spellCheck={false}
              placeholder="1. e4 e5 2. Nf3 Nc6" value={text} onChange={e => setText(e.target.value)} />
            {error && <p role="alert">{error}</p>}
            <div className="study-actions">
              <button className="study-primary" onClick={() => {
                try { load(parseStudy(text)); }
                catch (err) { setError(err.message); }
              }}><Label>Load</Label></button>
              <button onClick={() => setEditing(true)}><Label>Edit position</Label></button>
              <button aria-pressed={engine} onClick={() => {
                setSuggestion(null);
                setEngine(!engine);
              }}>Engine {engine ? "on" : "off"}</button>
            </div>
            {moves.length > 0 && <div className="study-moves">
              {moves.map((move, i) => <button key={i} aria-current={ply === i + 1 ? "step" : undefined}
                onClick={() => setPly(i + 1)}>
                {move.before.split(" ")[5]}{move.color === "w" ? ". " : "... "}{move.san}
              </button>)}
            </div>}
            <strong><Label>Current position</Label></strong>
            <code>{fen}</code>
            <div className="study-actions">
              <button onClick={() => download("fen", fen)}><Label>Export FEN</Label></button>
              <button onClick={() => download("pgn", study.pgn)}><Label>Export PGN</Label></button>
            </div>
            <small>FEN saves the displayed position. PGN saves the entire loaded game. Applying an edit starts a new study. Export before leaving.</small>
          </div>
        </div>}
    </section>
  );
}
