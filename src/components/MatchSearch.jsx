import { useEffect, useState } from "react";
import "./MatchSearch.css";

export default function MatchSearch({ search, onCancel }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds(Math.max(0, Math.floor((Date.now() - search.since) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [search.since]);

  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const remainder = String(seconds % 60).padStart(2, "0");
  return (
    <div className="match-search">
      <div className="match-search-line">
        <strong role="status">
          {search.cancelling ? "Cancelling…" : "Finding opponent…"}
        </strong>
        <span role="timer" aria-label="Search time">{minutes}:{remainder}</span>
      </div>
      <small>
        {search.resumed && "Resumed your existing search · "}
        {search.rated ? "Rated" : "Casual"} · {search.control}
      </small>
      <button type="button" disabled={search.cancelling} onClick={onCancel}>
        {search.retryCancel ? "Retry cancellation" : "Cancel Search"}
      </button>
    </div>
  );
}
