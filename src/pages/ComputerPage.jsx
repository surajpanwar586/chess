import { Label } from "../context/Language";
import { Link } from "react-router-dom";
import { useRef, useState } from "react";
import ChessBoard from "../components/ChessBoard";
import { bots } from "../utils/bots";
import BotPortrait from "../components/BotPortrait";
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
  if (!authReady) return <p role="status"><Label>Loading game…</Label></p>;
  const storageKey = gameStorageKey(userId, "computer");
  return <ScopedComputerPage key={storageKey} storageKey={storageKey} />;
}

function ScopedComputerPage({ storageKey }) {
  const page = useRef(null);
  const [resume] = useState(() => {
    const saved = readSavedGame(storageKey, "computer");
    const bot = saved && bots.find((item) => item.id === saved.botId);
    return bot ? { ...saved, bot } : null;
  });
  const [playerColor, setPlayerColor] = useState(resume?.playerColor ?? null);
  const [selectedBot, setSelectedBot] = useState(resume?.bot ?? bots[0]);
  const [expanded, setExpanded] = useState(!!resume?.bot.base);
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
    // The bot picker can be several phone screens tall.
    page.current?.scrollIntoView({ block: "start" });
  }

  function changeOpponent() {
    setSaveFailed(!clearSavedGame(storageKey));
    setInitialGame(null);
    setPlayerColor(null);
  }

  return (
    <section className="page-content" ref={page}>
      <div className="page-label">
        <Label>Challenge the chess engine</Label>
      </div>

      <h1><Label>Play Computer</Label></h1>
      <p><Label>Choose your opponent and improve your chess skills.</Label></p>

      {!playerColor ? (
        <div className="computer-setup">
          <Link to="/analysis"><Label>Practice from a position</Label></Link>
          {saveFailed && (
            <p role="alert">Unable to clear the previous game from this browser.</p>
          )}

          <h2><Label>Choose your opponent</Label></h2>

          <div className="bot-grid">
            {(expanded ? bots : bots.slice(0, 6)).map((bot) => (
              <button
                key={bot.id}
                className={`bot-card ${
                  selectedBot.id === bot.id ? "selected" : ""
                }`}
                onClick={() => setSelectedBot(bot)}
                aria-pressed={selectedBot.id === bot.id}
              >
                <BotPortrait bot={bot} />

                <h3><Label>{bot.name}</Label></h3>

                <span className="bot-difficulty">
                  <Label>{bot.level}</Label> · <Label>{bot.difficulty}</Label>
                </span>

                <p><Label>{bot.description}</Label></p>
              </button>
            ))}
          </div>

          <button className="primary-button" aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}>
            <Label>{expanded ? "Fewer bots" : "More bots"}</Label> {expanded ? "−" : "+12"}
          </button>
          <div className="selected-bot-info">
            <Label>Selected opponent:</Label> <Label>{selectedBot.name}</Label>
          </div>

          <h2><Label>Choose your colour</Label></h2>

          <div className="computer-color-options">
            <button
              className={chosenColor === "w" ? "selected" : ""}
              onClick={() => setChosenColor("w")}
              aria-pressed={chosenColor === "w"}
            >
              <span>♔</span>
              <Label>Play White</Label>
            </button>

            <button
              className={chosenColor === "random" ? "selected" : ""}
              onClick={() => setChosenColor("random")}
              aria-pressed={chosenColor === "random"}
            >
              <span>♔♚</span>
              <Label>Random</Label>
            </button>

            <button
              className={chosenColor === "b" ? "selected" : ""}
              onClick={() => setChosenColor("b")}
              aria-pressed={chosenColor === "b"}
            >
              <span>♚</span>
              <Label>Play Black</Label>
            </button>
          </div>

          <button
            className="start-computer-button"
            onClick={startGame}
          >
            <Label>Start Game</Label>
          </button>

        </div>
      ) : (
        <>
          <div className="computer-game-header">
            <span>
              <Label>You:</Label> <Label>{playerColor === "w" ? "White" : "Black"}</Label>
              {" | "}
              <Label>Opponent:</Label> <Label>{selectedBot.name}</Label>
              {" — "}
              <Label>{selectedBot.difficulty}</Label>
            </span>

            <button
              className="primary-button"
              onClick={changeOpponent}
            >
              <Label>Change Opponent / Colour</Label>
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
