import { Chess } from "chess.js";

export function generatePGN({
  game,
  computerMode = false,
  playerColor = "w",
  botName = "Stockfish",
  resignedColor = null,
}) {
  const history = game.history({ verbose: true });

  // Create an independent copy of the original game.
  const exportGame = new Chess(
    history[0]?.before || game.fen()
  );

  for (const move of history) {
    exportGame.move({
      from: move.from,
      to: move.to,
      ...(move.promotion
        ? { promotion: move.promotion }
        : {}),
    });
  }

  let result = "*";
  let termination = "Unterminated";

  if (resignedColor !== null) {
    result = resignedColor === "w" ? "0-1" : "1-0";
    termination = "Normal";

  } else if (game.isCheckmate()) {
    result = game.turn() === "w" ? "0-1" : "1-0";
    termination = "Normal";

  } else if (game.isDraw()) {
    result = "1/2-1/2";
    termination = "Normal";
  }

  let whiteName = "Player 1";
  let blackName = "Player 2";

  if (computerMode) {
    whiteName = playerColor === "w"
      ? "Player"
      : botName;

    blackName = playerColor === "b"
      ? "Player"
      : botName;
  }

  const now = new Date();

  const date = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join(".");

  exportGame.setHeader(
    "Event",
    computerMode ? "Computer Game" : "Local Game"
  );

  exportGame.setHeader("Site", "Chess");
  exportGame.setHeader("Date", date);
  exportGame.setHeader("Round", "?");
  exportGame.setHeader("White", whiteName);
  exportGame.setHeader("Black", blackName);
  exportGame.setHeader("Result", result);
  exportGame.setHeader("Termination", termination);

  return exportGame.pgn({
    maxWidth: 80,
    newline: "\n",
  });
}

export function downloadPGN(pgn) {
  const blob = new Blob([pgn], {
    type: "application/x-chess-pgn",
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-");

  link.href = url;
  link.download = `chess-game-${timestamp}.pgn`;

  document.body.appendChild(link);

  link.click();
  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}