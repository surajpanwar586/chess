
import { useEffect, useRef } from "react";

export default function MoveHistory({ moves }) {
  const historyRef = useRef(null);
  const rows = [];

  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      number: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1] || "",
    });
  }

  useEffect(() => {
    if (historyRef.current) {
      historyRef.current.scrollTop =
        historyRef.current.scrollHeight;
    }
  }, [moves.length]);

  return (
    <div className="move-history">
      <div className="move-history-header">
        <h3>Move History</h3>
        <span>{moves.length} moves</span>
      </div>

      <div className="move-history-scroll" ref={historyRef}>
        <table className="move-history-table">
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
                <td>{row.white}</td>
                <td>{row.black || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {moves.length === 0 && (
          <p className="empty-history">
            No moves played yet.
          </p>
        )}
      </div>
    </div>
  );
}
