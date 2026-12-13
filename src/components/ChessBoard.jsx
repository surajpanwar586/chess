import MoveHistory from "./MoveHistory";
import { useState, useRef } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";

export default function ChessBoard() {
  const game = useRef(new Chess());

  const [position, setPosition] = useState(game.current.fen());
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [squareStyles, setSquareStyles] = useState({});
  const [promotion, setPromotion] = useState(null);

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
      game.current.move({
        from,
        to,
        ...(promotionPiece
          ? { promotion: promotionPiece }
          : {}),
      });

      setPosition(game.current.fen());
      clearSelection();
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

  const displaySquareStyles = { ...squareStyles };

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
    boardOrientation: "white",
    darkSquareStyle: {
      backgroundColor: "#779556",
    },
    lightSquareStyle: {
      backgroundColor: "#ebecd0",
    },
  };

  const promotionPieces = [
    { type: "q", name: "Queen", white: "♕", black: "♛" },
    { type: "r", name: "Rook", white: "♖", black: "♜" },
    { type: "b", name: "Bishop", white: "♗", black: "♝" },
    { type: "n", name: "Knight", white: "♘", black: "♞" },
  ];

  return (
    <div className="chess-board-container">
      <div className={`game-status ${isGameOver ? "game-over" : ""}`}>
  <span>{getGameStatus()}</span>

  <button onClick={restartGame}>
    Restart
  </button>
</div>

<Chessboard options={options} />

<MoveHistory moves={game.current.history()} />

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
  );
}
