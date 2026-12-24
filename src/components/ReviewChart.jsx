import "./ReviewChart.css";

// Average a smooth per-move score. Losing 10 percentage points scores about 61.
function accuracy(rows, color) {
  const own = rows.filter(row => row.color === color);
  if (!own.length) return "—";
  const total = own.reduce((sum, row) => sum + 100 * Math.exp(-row.loss / 20), 0);
  return (total / own.length).toFixed(1) + "%";
}

export default function ReviewChart({ rows, ply, onSelect }) {
  const values = [rows[0].initialChance, ...rows.map(row => row.chance)];
  const last = rows.length;
  const current = Math.max(0, Math.min(last, ply));
  const x = index => index * 100 / last;
  const points = values.map((v, i) => x(i) + "," + (100 - v)).join(" ");
  const name = current ? Math.ceil(current / 2) +
    (rows[current - 1].color === "w" ? ". " : "... ") + rows[current - 1].san : "Start";
  const chance = values[current].toFixed(1) + "%";
  return (
    <section className="review-chart" aria-label="Review summary">
      <h4>Estimated accuracy</h4>
      <div className="rc-scores">
        <span>White <b>{accuracy(rows, "w")}</b></span>
        <span>Black <b>{accuracy(rows, "b")}</b></span>
      </div>
      <div className="rc-caption"><span>White winning chance</span><b>{chance}</b></div>
      <div className="rc-plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={"0,100 " + points + " 100,100"} fill="#eef3fa" />
          <path d="M0 50H100" stroke="#8594ac" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          <polyline points={points} stroke="#209e92" fill="none" strokeWidth="2"
            strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <i style={{ left: x(current) + "%", top: (100 - values[current]) + "%" }} />
        <input type="range" aria-label="Review position" min="0" max={last}
          value={current} aria-valuetext={name + ", White winning chance " + chance}
          onChange={event => onSelect(Number(event.target.value))} />
      </div>
      <div className="rc-caption"><b>{name}</b><span>{current} / {last}</span></div>
      <small>Click or drag the graph to replay moves.</small>
      <details>
        <summary>How accuracy works</summary>
        Each move starts at 100 points. Losing about 14 percentage points of winning
        chance halves the score. Accuracy averages these scores for each player.
      </details>
    </section>
  );
}
