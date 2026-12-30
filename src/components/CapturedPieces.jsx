import { Label } from "../context/Language";
const values = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
};

export default function CapturedPieces({
  moves,
  color,
  pieceTheme = "cburnett",
}) {
  const whiteCaptures = moves.filter(
    (move) => move.color === "w" && move.captured
  );

  const blackCaptures = moves.filter(
    (move) => move.color === "b" && move.captured
  );

  const whiteScore = whiteCaptures.reduce(
    (total, move) => total + values[move.captured],
    0
  );

  const blackScore = blackCaptures.reduce(
    (total, move) => total + values[move.captured],
    0
  );

  const captures =
    color === "w" ? whiteCaptures : blackCaptures;

  const capturedColor = color === "w" ? "b" : "w";

  const advantage =
    color === "w"
      ? whiteScore - blackScore
      : blackScore - whiteScore;

  return (
    <div className="captured-pieces">
      <span className="player-label">
        <Label>{color === "w" ? "White" : "Black"}</Label>
      </span>

      <div className="captured-icons">
        {captures.map((move, index) => (
          <img
            key={index}
            className="captured-piece-image"
            src={`/pieces/${pieceTheme}/${capturedColor}${move.captured.toUpperCase()}.svg`}
            alt={`${capturedColor === "w" ? "White" : "Black"} ${move.captured}`}
            draggable={false}
          />
        ))}

        {advantage > 0 && (
          <span className="material-advantage">
            +{advantage}
          </span>
        )}
      </div>
    </div>
  );
}