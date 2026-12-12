
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";

const game = new Chess();

export default function ChessBoard() {
  const options = {
    position: game.fen(),
    allowDragging: false,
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
