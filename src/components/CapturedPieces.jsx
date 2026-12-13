
const symbols = {
  w: {
    p: "♙",
    n: "♘",
    b: "♗",
    r: "♖",
    q: "♕",
  },
  b: {
    p: "♟",
    n: "♞",
    b: "♝",
    r: "♜",
    q: "♛",
  },
};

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
        {color === "w" ? "White" : "Black"}
      </span>

      <div className="captured-icons">
        {captures.map((move, index) => (
          <span key={index}>
            {symbols[capturedColor][move.captured]}
          </span>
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
