import { useEffect, useState } from "react";
import { supabase } from "../utils/supabase";
import "./PlayerStats.css";

const pools = ["Bullet", "Blitz", "Rapid"];
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function RatingGraph({ name, series }) {
  const [index, select] = useState(null);
  const points = series?.points || [];
  if (!points.length) return <p>Rating history unavailable.</p>;
  if (points.length === 1) {
    return <p className="ps-empty">{series.games === 0
      ? `Play a rated ${name} game to see your progress here.`
      : "Only one recorded rating is available."}</p>;
  }

  const selected = index ?? points.length - 1;
  const current = points[selected];
  const first = points[0].game_number;
  const last = points.at(-1).game_number;
  const values = points.map((point) => point.rating);
  const low = Math.floor((Math.min(...values) - 10) / 20) * 20;
  const high = Math.ceil((Math.max(...values) + 10) / 20) * 20;
  const x = (p) => 100 * (p.game_number - first) / (last - first);
  const y = (p) => 100 * (high - p.rating) / (high - low);
  const gap = last - first + 1 > points.length;
  const path = points.map((p, i) => {
    const join = i > 0 && points[i - 1].game_number === p.game_number - 1;
    return (join ? "L" : "M") + x(p) + " " + y(p);
  }).join(" ");
  const label = current.game_number ? "Game " + current.game_number : "Start";
  const description = label + " · " + current.rating.toFixed(2) +
    (current.recorded_at ? " · " + date.format(new Date(current.recorded_at)) : "");

  return (
    <div className="ps-graph">
      <output>{description}</output>
      <div className="ps-plot" role="img"
        aria-label={name + " rating by rated game, " + values[0].toFixed(2) +
          " to " + values.at(-1).toFixed(2)}>
        {[high, (high + low) / 2, low].map((tick, i) => (
          <div className="ps-gridline" key={tick} style={{ top: i * 50 + "%" }}>
            <span>{tick}</span>
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d={path} fill="none" stroke="currentColor" strokeWidth="3"
            vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        {points.map((p, i) => (
          <i key={p.game_number} className={i === selected ? "selected" : ""}
            style={{ left: x(p) + "%", top: y(p) + "%" }} />
        ))}
      </div>
      <div className="ps-axis">
        <span>{first ? "Game " + first : "Start"}</span>
        <span>Game {last}</span>
      </div>
      <input type="range" min="0" max={points.length - 1} value={selected}
        aria-label={"Explore " + name + " ratings"} aria-valuetext={description}
        onChange={(e) => select(Number(e.target.value))} />
      {gap && <small>Gaps indicate earlier games without a saved rating.</small>}
    </div>
  );
}

function Dashboard({ data }) {
  const [pool, setPool] = useState("Bullet");
  const series = data.ratings[pool.toLowerCase()];
  const items = [
    ["Games", data.total], ["Wins", data.wins], ["Losses", data.losses],
    ["Draws", data.draws], ["Win rate", data.total ? data.win_percent + "%" : "—"],
  ];
  return (
    <>
      <p>All finished online games · Rated and casual</p>
      <dl className="ps-totals">
        {items.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <h3>Rating history</h3>
      <div className="ps-pools" role="group" aria-label="Rating category">
        {pools.map((name) => (
          <button type="button" key={name} onClick={() => setPool(name)}
            aria-pressed={name === pool}>
            {name}<strong>{data.ratings[name.toLowerCase()]?.rating.toFixed(2) ?? "—"}</strong>
          </button>
        ))}
      </div>
      {series && <p>{series.games} rated {pool} {series.games === 1 ? "game" : "games"}</p>}
      <RatingGraph key={pool} name={pool} series={series} />
    </>
  );
}

export default function PlayerStats() {
  const [data, setData] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = await supabase.rpc("my_game_stats").abortSignal(controller.signal);
        if (result.error || !result.data?.ratings) throw new Error();
        if (!controller.signal.aborted) setData(result.data);
      } catch {
        if (!controller.signal.aborted) setData(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  return (
    <section className="player-stats" aria-label="Player statistics">
      <h2>Game statistics</h2>
      {data === null ? <p>Loading statistics…</p> : data ? <Dashboard data={data} /> :
        <p>Statistics unavailable. <button type="button" onClick={() => {
          setData(null);
          setAttempt(attempt + 1);
        }}>Retry statistics</button></p>}
    </section>
  );
}
