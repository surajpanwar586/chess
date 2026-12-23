import { useEffect, useState } from "react";

function formatTime(ms) {
  const seconds = Math.ceil(
    Math.max(0, ms) / 1000
  );

  return String(Math.floor(seconds / 60))
    .padStart(2, "0")
    + ":" +
    String(seconds % 60).padStart(2, "0");
}

function Countdown({ ms, stamp, offset }) {
  const [now, setNow] = useState(
    () => performance.now()
  );

  const deadline = stamp + ms - offset;

  useEffect(() => {
    const timer = setInterval(() => {
      const tick = performance.now();

      setNow(tick);

      if (tick >= deadline) {
        clearInterval(timer);
      }
    }, 100);

    return () => clearInterval(timer);
  }, [deadline]);

  const left = Math.min(ms, deadline - now);
  return (
    <>
      {left <= 10000 && (
        <em className="clock-alert" role="status">
          {left > 0 ? "Low time" : "Time up"}
        </em>
      )}
      {formatTime(left)}
    </>
  );
}

export default function OnlineClock({
  game,
  side,
  mine,
  offset,
}) {
  const ms = game[side + "_remaining_ms"];

  if (!Number.isFinite(ms)) return null;

  const name = side === "white"
    ? "White"
    : "Black";

  const turn = game.move_number % 2 === 0
    ? "white"
    : "black";

  const stamp = Date.parse(game.last_move_at);

  const running =
    game.status === "active" &&
    game.move_number >= 2 &&
    side === turn &&
    Number.isFinite(stamp);

  return (
    <div
      className={
        running
          ? "online-clock running"
          : "online-clock"
      }
    >
      <span>
        {mine ? "You" : "Opponent"} · {name}
      </span>

      <strong
        role="timer"
        aria-label={name + " time remaining"}
      >
        {!running ? (
          formatTime(ms)
        ) : Number.isFinite(offset) ? (
          <Countdown
            key={stamp}
            ms={ms}
            stamp={stamp}
            offset={offset}
          />
        ) : (
          "Syncing…"
        )}
      </strong>
    </div>
  );
}