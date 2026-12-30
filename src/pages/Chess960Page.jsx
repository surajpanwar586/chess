import { Label } from "../context/Language";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { useSettings } from "../context/useSettings";
import { boardThemes } from "../utils/boardThemes";
import { createCustomPieces } from "../utils/pieceThemes";
import { castles960, move960, result960, start960 } from "../utils/chess960";
import "./Chess960Page.css";

function randomStart() {
  return Math.floor(Math.random() * 960);
}

function Match({ number, change }) {
  const { settings } = useSettings();
  const theme = boardThemes[settings.boardTheme] || boardThemes.green;
  const [history, save] = useState(() => [start960(number)]);
  const [selected, select] = useState(null);
  const [choice, promote] = useState(null);
  const [flipped, flip] = useState(false);
  const state = history.at(-1);
  const board = new Chess(state.fen);
  const side = board.turn() === "w" ? "White" : "Black";
  const result = result960(history);
  const options = castles960(state);
  const styles = {};
  if (selected) {
    styles[selected] = { backgroundColor: "#edc34f" };
    if (settings.showLegalMoves !== false) {
      for (const m of board.moves({ square: selected, verbose: true })) {
        styles[m.to] = { background: m.captured
          ? "radial-gradient(circle,transparent 58%,#14223555 59%)"
          : "radial-gradient(circle,#14223566 20%,transparent 22%)" };
      }
      for (const c of options) {
        if (c.king === selected) styles[c.rook] = { boxShadow: "inset 0 0 0 4px #ffbb38" };
      }
    }
  }

  function reset(next) {
    if (history.length > 1 && !window.confirm("End this local game and start again?")) return;
    select(null);
    promote(null);
    save([start960(next)]);
    change(next);
  }

  function commit(next) {
    save([...history, next]);
    select(null);
    promote(null);
  }

  function attempt(from, to) {
    if (!to || result || choice) return;
    if (from && from !== to) {
      const next = move960(state, from, to);
      if (next) {
        if (board.get(from)?.type === "p" && /[18]$/.test(to)) promote({ from, to });
        else commit(next);
        return;
      }
    }
    select(from !== to && board.get(to)?.color === board.turn() ? to : null);
  }

  return <div className="variant960">
    <div className="board960">
      <Chessboard options={{
        id: "local-960", position: state.fen, showAnimations: false,
        boardOrientation: flipped ? "black" : "white",
        pieces: createCustomPieces(settings.pieceTheme),
        lightSquareStyle: { backgroundColor: theme.light },
        darkSquareStyle: { backgroundColor: theme.dark },
        allowDragging: !result && !choice,
        canDragPiece: ({ square }) => board.get(square)?.color === board.turn(),
        onPieceDrop: ({ sourceSquare, targetSquare }) => {
          attempt(sourceSquare, targetSquare);
          return false;
        },
        onSquareClick: ({ square }) => attempt(selected, square),
        squareStyles: styles,
      }} />
    </div>
    <div className="panel960">
      <strong>Position #{number} · Local game</strong>
      <h2 role="status">{result || <><Label>{side + " to move"}</Label>{board.inCheck() && <Label> — Check</Label>}</>}</h2>
      {choice ? <div>
        <p><Label>Promote your pawn</Label></p>
        {Object.entries({ q: "Queen", r: "Rook", b: "Bishop", n: "Knight" }).map(([piece, name]) =>
          <button key={piece} onClick={() => commit(move960(state, choice.from, choice.to, piece))}>{name}</button>)}
        <button onClick={() => promote(null)}><Label>Cancel</Label></button>
      </div> : <>
        <p>Castle with a button or move your king onto its rook. The king finishes on g or c, the rook on f or d.</p>
        {[true, false].map(short => {
          const castle = options.find(c => c.short === short);
          return <button key={String(short)} className="gold960" disabled={!castle || !!result}
            onClick={() => commit(castle)}><Label>{short ? "Kingside O-O" : "Queenside O-O-O"}</Label></button>;
        })}
      </>}
      <p>{history.length > 1 ? history.slice(1).map((m, i) =>
        (i % 2 ? "" : (i / 2 + 1) + ". ") + m.san).join(" ") : "No moves yet"}</p>
      <button disabled={history.length < 2 || !!choice} onClick={() => {
        save(history.slice(0, -1));
        select(null);
      }}><Label>Undo</Label></button>
      <button onClick={() => flip(!flipped)}><Label>Flip board</Label></button>
      <button onClick={() => reset(number)}><Label>Restart</Label></button>
      <hr />
      <button className="gold960" onClick={() => reset((number + 1 + Math.floor(Math.random() * 959)) % 960)}><Label>New random game</Label></button>
      <form key={number} onSubmit={e => {
        e.preventDefault();
        reset(Number(new FormData(e.currentTarget).get("number")));
      }}>
        <label>Position (0–959)
          <input name="number" type="number" min="0" max="959" required defaultValue={number} />
        </label>
        <button><Label>Load position</Label></button>
      </form>
    </div>
  </div>;
}

export default function Chess960Page() {
  const [number, change] = useState(randomStart);
  return <section className="page-content">
    <Link to="/play"><Label>← Back to Play</Label></Link>
    <h1>Chess960</h1>
    <Match key={number} number={number} change={change} />
  </section>;
}
