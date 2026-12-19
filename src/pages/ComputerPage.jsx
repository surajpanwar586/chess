import { useState } from "react";
import ChessBoard from "../components/ChessBoard";
import { bots } from "../utils/bots";
import { Chess } from "chess.js";
import { useSettings } from "../context/useSettings";
import {
  gameStorageKey,
  readSavedGame,
  saveUnfinishedGame,
  clearSavedGame,
} from "../utils/gamePersistence";

export default function ComputerPage() {
  const { authReady, userId } = useSettings();
  if (!authReady) return <p role="status">Loading game…</p>;
  const storageKey = gameStorageKey(userId, "computer");
  return <ScopedComputerPage key={storageKey} storageKey={storageKey} />;
}

function ScopedComputerPage({ storageKey }) {
  const [resume] = useState(() => {
    const saved = readSavedGame(storageKey, "computer");
    const bot = saved && bots.find((item) => item.id === saved.botId);
    return bot ? { ...saved, bot } : null;
  });
  const [playerColor, setPlayerColor] = useState(resume?.playerColor ?? null);
  const [selectedBot, setSelectedBot] = useState(resume?.bot ?? bots[0]);
  const [chosenColor, setChosenColor] = useState(resume?.playerColor ?? "w");
  const [initialGame, setInitialGame] = useState(resume?.game ?? null);
  const [saveFailed, setSaveFailed] = useState(false);

  function startGame() {
    const color =
      chosenColor === "random"
        ? Math.random() < 0.5
          ? "w"
          : "b"
        : chosenColor;

    const game = new Chess();
    setSaveFailed(!saveUnfinishedGame(storageKey, game, {
      mode: "computer", playerColor: color, botId: selectedBot.id,
    }));
    setInitialGame(game);
    setPlayerColor(color);
  }

  function changeOpponent() {
    setSaveFailed(!clearSavedGame(storageKey));
    setInitialGame(null);
    setPlayerColor(null);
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
          {saveFailed && (
            <p role="alert">Unable to clear the previous game from this browser.</p>
          )}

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
              onClick={changeOpponent}
            >
              Change Opponent / Colour
            </button>
          </div>

          <ChessBoard
            mode="computer"
            playerColor={playerColor}
            bot={selectedBot}
            initialGame={initialGame}
            initialSaveFailed={saveFailed}
          />
        </>
      )}
    </section>
  );
}