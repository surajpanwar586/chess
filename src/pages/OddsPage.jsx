import { useState } from "react";
import { Link } from "react-router-dom";
import { Chess } from "chess.js";
import ChessBoard from "../components/ChessBoard";
import { useSettings } from "../context/useSettings";
import { bots } from "../utils/bots";
import "./OddsPage.css";

const names = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight", p: "Pawn" };
const startingPieces = new Chess().board().flat().filter(piece => piece && piece.type !== "k");

export default function OddsPage() {
  const { settings } = useSettings();
  const [side, setSide] = useState("b");
  const [removed, setRemoved] = useState([]);
  const [opponent, setOpponent] = useState("local");
  const [playerColor, setPlayerColor] = useState("w");
  const [fen, setFen] = useState(null);
  const bot = bots.find(item => item.id === opponent);
  const colour = side === "w" ? "White" : "Black";
  const choices = startingPieces.filter(piece => piece.color === side);
  const selected = choices.filter(piece => removed.includes(piece.square));
  const summary = colour + " starts without " + selected.map(piece =>
    names[piece.type].toLowerCase() + " (" + piece.square + ")").join(", ");

  function toggle(square) {
    setRemoved(current => current.includes(square)
      ? current.filter(item => item !== square) : [...current, square]);
  }

  function start() {
    const board = new Chess();
    // chess.js also clears the castling rights of any removed rook.
    for (const piece of selected) board.remove(piece.square);
    setFen(board.fen());
  }

  return <section className="page-content">
    <Link to="/play">← Back to Play</Link>
    <h1>Odds Chess</h1>
    {fen ? <>
      <div className="odds-header">
        <span>{bot && "You play " + (playerColor === "w" ? "White" : "Black") + " against " + bot.name + ". "}{summary}</span>
        <button className="primary-button" onClick={() => setFen(null)}>Change odds</button>
      </div>
      <ChessBoard practiceFen={fen} mode={bot ? "computer" : "local"} bot={bot} playerColor={playerColor} />
    </> : <div className="odds-setup">
      <p>Give the stronger player fewer pieces. White moves first.</p>
      <div className="odds-fields">
        <label>Opponent
          <select value={opponent} onChange={e => setOpponent(e.target.value)}>
            <option value="local">Two players on this device</option>
            {bots.map(item => <option key={item.id} value={item.id}>{item.name} · {item.strength}</option>)}
          </select>
        </label>
        {bot && <label>Your colour
          <select value={playerColor} onChange={e => setPlayerColor(e.target.value)}>
            <option value="w">White</option><option value="b">Black</option>
          </select>
        </label>}
        <label>Stronger side
          <select value={side} onChange={e => { setSide(e.target.value); setRemoved([]); }}>
            <option value="w">White</option><option value="b">Black</option>
          </select>
        </label>
      </div>
      <h2>Remove pieces from {colour}</h2>
      <div className="odds-pieces">
        {choices.map(({ square, type }) => <button key={square} type="button"
          aria-pressed={removed.includes(square)} onClick={() => toggle(square)}>
          <img src={"/pieces/" + settings.pieceTheme + "/" + side + type.toUpperCase() + ".svg"} alt="" />
          <span>{names[type]} {square}</span>
        </button>)}
      </div>
      <p role="status">{selected.length ? summary : "Choose one or more pieces. Tap again to restore."}</p>
      <button className="primary-button" disabled={!selected.length} onClick={start}>Start odds game</button>
      <small>Unrated practice. Leaving this page ends the game. Your regular saves stay separate.</small>
    </div>}
  </section>;
}
