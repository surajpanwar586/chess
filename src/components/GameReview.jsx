import ReviewChart from "./ReviewChart";
import MoveExplanation from "./MoveExplanation";
import { useEffect, useRef, useState } from "react";
import { reviewGame } from "../utils/reviewGame";
import "./GameReview.css";

export default function GameReview({ moves, ply, onSelect }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("idle");
  const stop = useRef(null);
  useEffect(() => () => stop.current?.(), []);

  function start() {
    setRows([]);
    setStatus("running");
    try {
      stop.current = reviewGame(moves, row => {
        setRows(old => [...old, row]);
      }, () => setStatus("error"));
    } catch {
      setStatus("error");
    }
  }

  const complete = rows.length === moves.length;
  return (
    <section className="review-report" aria-label="Game review">
      {status === "idle" && <button type="button" onClick={start}>Review game</button>}
      {status === "error" && (
        <div role="alert">Review interrupted. <button type="button" onClick={start}>Retry review</button></div>
      )}
      {status === "running" && !complete && (
        <div>
          Reviewing {rows.length} / {moves.length}{" "}
          <button type="button" onClick={() => {
            stop.current?.();
            setRows([]);
            setStatus("idle");
          }}>Cancel review</button>
        </div>
      )}
      {complete && rows.length > 0 && <ReviewChart rows={rows} ply={ply} onSelect={onSelect} />}
      {rows.length > 0 && (
        <>
          <p>Estimated winning chance lost in percentage points. Select a move to replay it.</p>
          {rows[ply - 1]?.loss >= 5 && rows[ply - 1].label !== "Best" &&
            <MoveExplanation move={moves[ply - 1]} best={rows[ply - 1].best} />}
          <div className="review-grades">
            {rows.map((row, i) => (
              <button type="button" key={i} aria-current={ply === i + 1 ? "step" : undefined}
                onClick={() => onSelect(i + 1)}>
                <span>{Math.floor(i / 2) + 1}{i % 2 ? "... " : ". "}{row.san}</span>
                <strong data-grade={row.label}>{row.label}</strong>
                <span>{row.loss.toFixed(1)}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
