
import { useEffect, useRef } from "react";

export default function MoveHistory({
  moves,
  currentIndex,
  onNavigate,
}) {
  const activeMoveRef = useRef(null);

  const rows = [];

  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      number: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
      whiteIndex: i + 1,
      blackIndex: i + 2,
    });
  }

  useEffect(() => {
    activeMoveRef.current?.scrollIntoView({
      block: "nearest",
    });
  }, [currentIndex]);

  function renderMove(move, index) {
    if (!move) return null;

    return (
      <button
        ref={
          currentIndex === index
            ? activeMoveRef
            : null
        }
        className={`history-move ${
          currentIndex === index ? "active" : ""
        }`}
        onClick={() => onNavigate(index)}
      >
        {move}
      </button>
    );
  }

  return (
    <div className="move-history">
      <h3>Move History</h3>

      <div className="move-history-scroll">
        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>White</th>
              <th>Black</th>
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => (
              <tr key={row.number}>
                <td>{row.number}.</td>

                <td>
                  {renderMove(
                    row.white,
                    row.whiteIndex
                  )}
                </td>

                <td>
                  {renderMove(
                    row.black,
                    row.blackIndex
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="history-navigation">
        <button
          title="First move"
          disabled={currentIndex === 0}
          onClick={() => onNavigate(0)}
        >
          |◀
        </button>

        <button
          title="Previous move"
          disabled={currentIndex === 0}
          onClick={() => onNavigate(currentIndex - 1)}
        >
          ◀
        </button>

        <button
          title="Next move"
          disabled={currentIndex === moves.length}
          onClick={() => onNavigate(currentIndex + 1)}
        >
          ▶
        </button>

        <button
          title="Latest position"
          disabled={currentIndex === moves.length}
          onClick={() => onNavigate(moves.length)}
        >
          ▶|
        </button>
      </div>

      <p className="history-status">
        {currentIndex === moves.length
          ? "Current position"
          : `Reviewing: ${currentIndex}/${moves.length}`}
      </p>
    </div>
  );
}
