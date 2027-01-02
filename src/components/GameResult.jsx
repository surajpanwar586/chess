import { Label } from "../context/Language";
export default function GameResult({
  game,
  repeated = false,
  resignedColor = null,
  onNewGame,
  onReview,
}) {
  let title = "Draw";
  let reason = "Game drawn";
  let score = "½ – ½";

  if (resignedColor !== null) {
    const whiteWins = resignedColor === "b";

    title = whiteWins
      ? "White Wins!"
      : "Black Wins!";

    reason = resignedColor === "w"
      ? "White resigned"
      : "Black resigned";

    score = whiteWins ? "1 – 0" : "0 – 1";

  } else if (game.isCheckmate()) {
    const whiteWins = game.turn() === "b";

    title = whiteWins ? "White Wins!" : "Black Wins!";
    reason = "By checkmate";
    score = whiteWins ? "1 – 0" : "0 – 1";

  } else if (game.isStalemate()) {
    reason = "By stalemate";

  } else if (game.isInsufficientMaterial()) {
    reason = "Insufficient material";

  } else if (repeated || game.isThreefoldRepetition()) {
    reason = "Threefold repetition";

  } else if (game.isDrawByFiftyMoves()) {
    reason = "50-move rule";
  }

  return (
    <div className="game-result-overlay">
      <div
        className="game-result-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="result-title"
      >
        <button
          className="result-close"
          onClick={onReview}
          aria-label="Close result"
        >
          ×
        </button>

        <div className="result-icon">
          {resignedColor !== null || game.isCheckmate()
            ? "🏆"
            : "🤝"}
        </div>

        <h2 id="result-title"><Label>{title}</Label></h2>

        <p className="result-reason"><Label>{reason}</Label></p>

        <div className="result-score">{score}</div>

        <button
          className="result-new-game"
          onClick={onNewGame}
        >
          <Label>New Game</Label>
        </button>

        <button
          className="result-review"
          onClick={onReview}
        >
          <Label>Review Game</Label>
        </button>
      </div>
    </div>
  );
}