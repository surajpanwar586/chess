import { useMemo } from "react";
import { explainMove } from "../utils/explainMove";
import "./MoveExplanation.css";

export default function MoveExplanation({ move, best }) {
  const text = useMemo(() => explainMove(move, best), [move, best]);
  if (!text) return null;
  return <aside className="move-explanation" aria-label="Move explanation">
    <strong>After {move.san}</strong> {text}
  </aside>;
}
