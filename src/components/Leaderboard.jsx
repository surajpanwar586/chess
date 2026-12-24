import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../utils/supabase";
import "./Leaderboard.css";

const categories = ["Bullet", "Blitz", "Rapid"];

function Rankings({ category }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const { data, error } = await supabase.rpc("chess_leaderboard", {
          p_pool: category.toLowerCase(),
        }).abortSignal(controller.signal);
        if (error || !Array.isArray(data)) throw new Error();
        if (!controller.signal.aborted) setRows(data);
      } catch {
        if (!controller.signal.aborted) setRows(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [category]);

  if (rows === null) return <p role="status">Loading {category} rankings…</p>;
  if (!rows) return <p role="alert">Rankings unavailable. Select Refresh to try again.</p>;
  if (!rows.length) {
    return (
      <div className="lb-empty">
        <span aria-hidden="true">♜</span>
        <h3>No ranked {category} players yet</h3>
        <p>Complete 10 rated {category} games to qualify. Casual games don’t count.</p>
        <Link to="/play/online">Find an opponent →</Link>
      </div>
    );
  }
  return (
    <table aria-label={category + " leaderboard"}>
      <thead>
        <tr><th>Rank</th><th>Player</th><th>Rating</th><th>Games</th></tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className={row.position_no <= 3 ? "lb-top" : ""}>
            <td><span>{row.position_no}</span></td>
            <th scope="row">
              <bdi>{row.player_name}</bdi>
              {row.username && row.username !== row.player_name &&
                <small><bdi>@{row.username}</bdi></small>}
            </th>
            <td>{Number(row.rating).toFixed(2)}</td>
            <td>{row.rated_games}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Leaderboard() {
  const [category, setCategory] = useState("Bullet");
  const [revision, setRevision] = useState(0);
  return (
    <section className="chess-lb" aria-label="Leaderboard">
      <div className="lb-heading">
        <h2>Leaderboard</h2>
        <button type="button" onClick={() => setRevision((v) => v + 1)}>Refresh</button>
      </div>
      <p>Top 50 · Minimum 10 rated games per category</p>
      <div className="lb-categories" role="group" aria-label="Time category">
        {categories.map((name) => (
          <button type="button" key={name} aria-pressed={category === name}
            onClick={() => setCategory(name)}>{name}</button>
        ))}
      </div>
      <Rankings key={category + revision} category={category} />
    </section>
  );
}
