import { useState } from "react";
import ChessBoard from "../components/ChessBoard";
import { bots } from "../utils/bots";

export default function ComputerPage() {
  const [playerColor, setPlayerColor] = useState(null);
  const [selectedBot, setSelectedBot] = useState(bots[0]);
  const [chosenColor, setChosenColor] = useState("w");

  function startGame() {
    const color =
      chosenColor === "random"
        ? Math.random() < 0.5
          ? "w"
          : "b"
        : chosenColor;

    setPlayerColor(color);
  }

  return (
    <section className="page-content">
      <div className="page-label">
        Challenge the chess engine
      </div>

      <h1>Play Computer</h1>
      <p>Choose your opponent and improve your chess skills.</p>

      {!playerColor ? (
        <div className="computer-setup">

          <h2>Choose your opponent</h2>

          <div className="bot-grid">
            {bots.map((bot) => (
              <button
                key={bot.id}
                className={`bot-card ${
                  selectedBot.id === bot.id ? "selected" : ""
                }`}
                onClick={() => setSelectedBot(bot)}
                aria-pressed={selectedBot.id === bot.id}
              >
                <div
                  className="bot-avatar"
                  style={{ backgroundColor: bot.color }}
                >
                  {bot.icon}
                </div>

                <h3>{bot.name}</h3>

                <span className="bot-difficulty">
                  {bot.difficulty}
                </span>

                <p>{bot.description}</p>
              </button>
            ))}
          </div>

          <div className="selected-bot-info">
            Selected opponent: {selectedBot.name}
          </div>

          <h2>Choose your colour</h2>

          <div className="computer-color-options">
            <button
              className={chosenColor === "w" ? "selected" : ""}
              onClick={() => setChosenColor("w")}
              aria-pressed={chosenColor === "w"}
            >
              <span>♔</span>
              Play White
            </button>

            <button
              className={chosenColor === "random" ? "selected" : ""}
              onClick={() => setChosenColor("random")}
              aria-pressed={chosenColor === "random"}
            >
              <span>♔♚</span>
              Random
            </button>

            <button
              className={chosenColor === "b" ? "selected" : ""}
              onClick={() => setChosenColor("b")}
              aria-pressed={chosenColor === "b"}
            >
              <span>♚</span>
              Play Black
            </button>
          </div>

          <button
            className="start-computer-button"
            onClick={startGame}
          >
            Start Game
          </button>

        </div>
      ) : (
        <>
          <div className="computer-game-header">
            <span>
              You: {playerColor === "w" ? "White" : "Black"}
              {" | "}
              Opponent: {selectedBot.name}
              {" — "}
              {selectedBot.difficulty}
            </span>

            <button
              className="primary-button"
              onClick={() => setPlayerColor(null)}
            >
              Change Opponent / Colour
            </button>
          </div>

          <ChessBoard
            mode="computer"
            playerColor={playerColor}
            bot={selectedBot}
          />
        </>
      )}
    </section>
  );
}