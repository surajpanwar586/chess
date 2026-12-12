
import { useState, useRef } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";

export default function ChessBoard() {
  const game = useRef(new Chess());
  const [position, setPosition] = useState(game.current.fen());

  function onPieceDrop({ sourceSquare, targetSquare }) {
    if (!targetSquare) return false;

    try {
      game.current.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: "q",
      });

      setPosition(game.current.fen());
      return true;
    } catch {
      return false;
    }
  }

  const options = {
    position,
    onPieceDrop,
    allowDragging: true,
    boardOrientation: "white",
    darkSquareStyle: {
      backgroundColor: "#779556",
    },
    lightSquareStyle: {
      backgroundColor: "#ebecd0",
    },
  };

  return (
    <div className="chess-board-container">
      <Chessboard options={options} />
    </div>
  );
}
