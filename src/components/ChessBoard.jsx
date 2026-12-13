import CapturedPieces from "./CapturedPieces";
import BoardSettings from "./BoardSettings";
import { boardThemes } from "../utils/boardThemes";
import { playChessSound } from "../utils/chessSounds";
import MoveHistory from "./MoveHistory";
import { useState, useRef, useEffect } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";

export default function ChessBoard() {
  const game = useRef(new Chess());

  const [position, setPosition] = useState(game.current.fen());
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [squareStyles, setSquareStyles] = useState({});
  const [promotion, setPromotion] = useState(null);
  
const [soundEnabled, setSoundEnabled] = useState(
  () => localStorage.getItem("chess-sound") !== "false"
);

const [boardTheme, setBoardTheme] = useState(
  () => localStorage.getItem("chess-theme") || "green"
);

const [showLegalMoves, setShowLegalMoves] = useState(
  () => localStorage.getItem("chess-dots") !== "false"
);

useEffect(() => {
  localStorage.setItem("chess-sound", String(soundEnabled));
  localStorage.setItem("chess-theme", boardTheme);
  localStorage.setItem("chess-dots", String(showLegalMoves));
}, [soundEnabled, boardTheme, showLegalMoves]);

const activeTheme =
  boardThemes[boardTheme] || boardThemes.green;

  const [boardOrientation, setBoardOrientation] = useState(
  () => localStorage.getItem("chess-orientation") === "black"
    ? "black"
    : "white"
);

useEffect(() => {
  localStorage.setItem(
    "chess-orientation",
    boardOrientation
  );
}, [boardOrientation]);

function flipBoard() {
  setBoardOrientation((previous) =>
    previous === "white" ? "black" : "white"
  );
}


  const currentGame = game.current;
const isGameOver = currentGame.isGameOver();

function getGameStatus() {
  const chess = game.current;
  const turn = chess.turn() === "w" ? "White" : "Black";

  if (chess.isCheckmate()) {
    const winner = chess.turn() === "w" ? "Black" : "White";
    return `Checkmate! ${winner} wins.`;
  }

  if (chess.isStalemate()) {
    return "Draw — Stalemate";
  }

  if (chess.isInsufficientMaterial()) {
    return "Draw — Insufficient material";
  }

  if (chess.isThreefoldRepetition()) {
    return "Draw — Threefold repetition";
  }

  if (chess.isDrawByFiftyMoves()) {
    return "Draw — Fifty-move rule";
  }

  if (chess.isDraw()) {
    return "Game drawn";
  }

  if (chess.isCheck()) {
    return `${turn} is in check!`;
  }

  return `${turn} to move`;
}

function restartGame() {
  game.current.reset();
  setPosition(game.current.fen());
  setPromotion(null);
  clearSelection();
}

  function clearSelection() {
    setSelectedSquare(null);
    setSquareStyles({});
  }

  
function makeMove(from, to, promotionPiece) {
  try {
    const move = game.current.move({
      from,
      to,
      ...(promotionPiece
        ? { promotion: promotionPiece }
        : {}),
    });

    setPosition(game.current.fen());
    clearSelection();

    if (soundEnabled) {
      if (game.current.isGameOver()) {
        playChessSound("gameOver");
      } else if (move.promotion) {
        playChessSound("promotion");
      } else if (game.current.isCheck()) {
        playChessSound("check");
      } else if (
        move.flags.includes("k") ||
        move.flags.includes("q")
      ) {
        playChessSound("castle");
      } else if (move.captured) {
        playChessSound("capture");
      } else {
        playChessSound("move");
      }
    }

    return true;
  } catch {
    return false;
  }
}


  function attemptMove(from, to) {
if (promotion || !to || game.current.isGameOver()) {
  return false;
}
    const moves = game.current.moves({
      square: from,
      verbose: true,
    });

    const matchingMoves = moves.filter(
      (move) => move.to === to
    );

    if (matchingMoves.length === 0) return false;

    if (matchingMoves.some((move) => move.promotion)) {
      setPromotion({
        from,
        to,
        color: game.current.turn(),
      });

      clearSelection();
      return false;
    }

    return makeMove(from, to);
  }

  function choosePromotion(piece) {
    if (!promotion) return;

    makeMove(promotion.from, promotion.to, piece);
    setPromotion(null);
  }

  function highlightMoves(square) {
    const moves = game.current.moves({
      square,
      verbose: true,
    });

    if (moves.length === 0) {
      clearSelection();
      return;
    }

    const styles = {};

    styles[square] = {
      backgroundColor: "rgba(255, 215, 0, 0.55)",
    };

    moves.forEach((move) => {
      styles[move.to] = {
        background: game.current.get(move.to)
          ? "radial-gradient(circle, transparent 58%, rgba(0,0,0,0.3) 60%)"
          : "radial-gradient(circle, rgba(0,0,0,0.25) 22%, transparent 24%)",
      };
    });

    setSelectedSquare(square);
    setSquareStyles(styles);
  }

  function onSquareClick({ square }) {
    if (promotion || game.current.isGameOver()) return;

    if (selectedSquare === square) {
      clearSelection();
      return;
    }

    if (selectedSquare) {
      const moves = game.current.moves({
        square: selectedSquare,
        verbose: true,
      });

      if (moves.some((move) => move.to === square)) {
        attemptMove(selectedSquare, square);
        return;
      }
    }

    const piece = game.current.get(square);

    if (piece && piece.color === game.current.turn()) {
      highlightMoves(square);
    } else {
      clearSelection();
    }
  }

  function onPieceDrop({ sourceSquare, targetSquare }) {
    if (!targetSquare || promotion) return false;

    return attemptMove(sourceSquare, targetSquare);
  }

  const displaySquareStyles = showLegalMoves
  ? { ...squareStyles }
  : selectedSquare
    ? {
        [selectedSquare]: {
          backgroundColor: "rgba(255, 215, 0, 0.55)",
        },
      }
    : {};

   // NEW CODE STARTS HERE

const moveHistory = game.current.history({
  verbose: true,
});

const lastMove = moveHistory[moveHistory.length - 1];

if (lastMove) {
  [lastMove.from, lastMove.to].forEach((square) => {
    displaySquareStyles[square] = {
      backgroundColor: "rgba(235, 215, 45, 0.45)",
      ...displaySquareStyles[square],
    };
  });
}

// NEW CODE ENDS HERE

    

if (currentGame.isCheck()) {
  currentGame.board().flat().forEach((piece) => {
    if (
      piece &&
      piece.type === "k" &&
      piece.color === currentGame.turn()
    ) {
      displaySquareStyles[piece.square] = {
        background:
          "radial-gradient(circle, #ff3333, #991b1b)",
      };
    }
  });
}

  const options = {
    position,
    onPieceDrop,
    onSquareClick,
    squareStyles: displaySquareStyles,
    allowDragging: !promotion && !isGameOver,
    boardOrientation: boardOrientation,
    darkSquareStyle: {
      backgroundColor: activeTheme.dark,
  },
    lightSquareStyle: {
      backgroundColor: activeTheme.light,
},
  };

  const promotionPieces = [
    { type: "q", name: "Queen", white: "♕", black: "♛" },
    { type: "r", name: "Rook", white: "♖", black: "♜" },
    { type: "b", name: "Bishop", white: "♗", black: "♝" },
    { type: "n", name: "Knight", white: "♘", black: "♞" },
  ];

  return (
    <div className="chess-game-layout">
    <div className="chess-board-container">
      <div className={`game-status ${isGameOver ? "game-over" : ""}`}>
  <span>{getGameStatus()}</span>

  <div className="game-controls">
    <button
  onClick={flipBoard}
  title="Flip board"
  aria-label="Flip board"
>
  ⇅
</button>
  <button
    onClick={() => setSoundEnabled(!soundEnabled)}
    title={soundEnabled ? "Mute sound" : "Enable sound"}
    aria-pressed={soundEnabled}
  >
    {soundEnabled ? "🔊" : "🔇"}
  </button>

  <button onClick={restartGame}>
    Restart
  </button>
</div>
</div>


<CapturedPieces
  moves={game.current.history({ verbose: true })}
  color={boardOrientation === "white" ? "b" : "w"}
/>

<Chessboard options={options} />

<CapturedPieces
  moves={game.current.history({ verbose: true })}
  color={boardOrientation === "white" ? "w" : "b"}
/>




      {promotion && (
        <div className="promotion-overlay">
          <div className="promotion-dialog">
            <h3>Promote your pawn</h3>
            <p>Choose a piece</p>

            <div className="promotion-options">
              {promotionPieces.map((piece) => (
                <button
                  key={piece.type}
                  onClick={() => choosePromotion(piece.type)}
                >
                  <span>
                    {promotion.color === "w"
                      ? piece.white
                      : piece.black}
                  </span>
                  {piece.name}
                </button>
              ))}
            </div>

            <button
              className="promotion-cancel"
              onClick={() => setPromotion(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>

    
<div className="chess-side-panel">
  <MoveHistory moves={game.current.history()} />

  <BoardSettings
    boardTheme={boardTheme}
    setBoardTheme={setBoardTheme}
    soundEnabled={soundEnabled}
    setSoundEnabled={setSoundEnabled}
    showLegalMoves={showLegalMoves}
    setShowLegalMoves={setShowLegalMoves}
  />
</div>

  </div>
  );
}
