
import { useState } from "react";
import ChessBoard from "../components/ChessBoard";

export default function ComputerPage() {
  const [playerColor, setPlayerColor] = useState(null);

  function startGame(color) {
    const selectedColor =
      color === "random"
        ? Math.random() < 0.5
          ? "w"
          : "b"
        : color;

    setPlayerColor(selectedColor);
  }

  return (
    <section className="page-content">
      <div className="page-label">
        Challenge the chess engine
      </div>

      <h1>Play Computer</h1>
      <p>Practice against Stockfish 19.</p>

      {!playerColor ? (
        <div className="computer-setup">
          <h2>Choose your colour</h2>

          <div className="computer-color-options">
            <button onClick={() => startGame("w")}>
              <span>♔</span>
              Play White
            </button>

            <button onClick={() => startGame("random")}>
              <span>♔♚</span>
              Random
            </button>

            <button onClick={() => startGame("b")}>
              <span>♚</span>
              Play Black
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="computer-game-header">
            <span>
              You: {playerColor === "w" ? "White" : "Black"}
              {" | "}
              Opponent: Stockfish
            </span>

            <button
              className="primary-button"
              onClick={() => setPlayerColor(null)}
            >
              Change Colour
            </button>
          </div>

          <ChessBoard
            mode="computer"
            playerColor={playerColor}
          />
        </>
      )}
    </section>
  );
}
