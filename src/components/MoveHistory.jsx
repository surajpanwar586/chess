import { Label } from "../context/Language";
import { useLanguage } from "../context/useLanguage";

import { useEffect, useRef } from "react";

export default function MoveHistory({
  moves,
  currentIndex,
  onNavigate,
  startFen,
}) {
  const { t, language } = useLanguage();
  const activeMoveRef = useRef(null);
  const listRef = useRef(null);

  const rows = [];

  const fields = startFen?.split(" ");
  const offset = fields?.[1] === "b" ? 1 : 0;
  const firstMove = Number(fields?.[5] ?? 1);
  for (let i = moves.length ? -offset : 0; i < moves.length; i += 2) {
    rows.push({
      number: firstMove + rows.length,
      white: moves[i],
      black: moves[i + 1],
      whiteIndex: i + 1,
      blackIndex: i + 2,
    });
  }

  useEffect(() => {
    const list = listRef.current;
    const active = activeMoveRef.current;
    if (!list || !active) return;

    // Keep the move visible inside the list without scrolling the board away.
    const top = list.getBoundingClientRect().top + list.clientTop;
    const bottom = top + list.clientHeight;
    const move = active.getBoundingClientRect();
    if (move.top < top) list.scrollTop += move.top - top;
    else if (move.bottom > bottom) list.scrollTop += move.bottom - bottom;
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
      <h3><Label>Move History</Label></h3>

      <div className="move-history-scroll" ref={listRef}>
        <table>
          <thead>
            <tr>
              <th><Label>No.</Label></th>
              <th><Label>White</Label></th>
              <th><Label>Black</Label></th>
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
          title={t("First move")}
          disabled={currentIndex === 0}
          onClick={() => onNavigate(0)}
        >
          |◀
        </button>

        <button
          title={t("Previous move")}
          disabled={currentIndex === 0}
          onClick={() => onNavigate(currentIndex - 1)}
        >
          ◀
        </button>

        <button
          title={t("Next move")}
          disabled={currentIndex === moves.length}
          onClick={() => onNavigate(currentIndex + 1)}
        >
          ▶
        </button>

        <button
          title={t("Latest position")}
          disabled={currentIndex === moves.length}
          onClick={() => onNavigate(moves.length)}
        >
          ▶|
        </button>
      </div>

      <p className="history-status">
        {currentIndex === moves.length
          ? t("Current position")
          : `${language === "hi" ? "समीक्षा" : "Reviewing"}: ${currentIndex}/${moves.length}`}
      </p>
    </div>
  );
}
