import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { supabase } from "../utils/supabase";
import "./LeaguePage.css";

const divisions = ["Bronze", "Silver", "Gold"];
const date = value => new Date(value + "T00:00:00Z").toLocaleDateString("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

function movement(row, previous) {
  if (row.nextTier > row.tier) return previous ? "Promoted" : "Promote";
  if (row.nextTier < row.tier) return previous ? "Relegated" : "Relegate";
  return previous ? "Stayed" : "Stay";
}

function Standings({ previous, signedIn }) {
  const [data, setData] = useState(null);
  const [selected, select] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const { data, error } = await supabase.rpc("weekly_leagues", {
          p_previous: previous,
        }).abortSignal(controller.signal);
        if (error || !Array.isArray(data?.rows)) throw new Error();
        if (!controller.signal.aborted) setData(data);
      } catch {
        if (!controller.signal.aborted) setData(false);
      }
    }
    load();
    return () => controller.abort();
  }, [previous, attempt]);

  const mine = data?.rows?.find(row => row.mine);
  const tier = selected ?? mine?.tier ?? 1;
  const rows = data?.rows?.filter(row => row.tier === tier);
  return <>
    <div className="league-tools">
      <strong>{data && (previous ? "Week of " + date(data.start) : "Ends " + date(data.end) + " at 00:00 UTC")}</strong>
      <button disabled={data === null} onClick={() => { setData(null); retry(n => n + 1); }}>Refresh</button>
    </div>
    {data === null ? <p role="status">Loading standings…</p> :
      !data ? <p role="alert">Standings unavailable. Select Refresh to try again.</p> : <>
        {mine ? <p className="league-summary">Your division · {divisions[mine.tier - 1]} · #{mine.place} · {mine.points} pts</p>
          : !previous && <p>{signedIn ? "Finish a rated game to enter this week’s standings." : "Sign in and finish a rated game to join."}</p>}
        <div className="league-tabs" role="group" aria-label="Division">
          {divisions.map((name,i) => <button key={name} aria-pressed={tier === i+1}
            onClick={() => select(i+1)}>{name}</button>)}
        </div>
        {!rows.length ? <p>No results in {divisions[tier-1]} for this week.</p> :
          <table aria-label={divisions[tier-1] + " standings"}>
            <thead><tr><th>#</th><th>Player</th><th>Games</th><th>Pts</th><th>{previous ? "Result" : "Outlook"}</th></tr></thead>
            <tbody>{rows.map((row,i) => <tr key={i} className={row.mine ? "league-me" : ""}>
              <td>{row.place}</td><th scope="row"><bdi>{row.name}</bdi>{row.mine && " (You)"}</th>
              <td>{row.games}</td><td>{row.points}</td>
              <td data-direction={Math.sign(row.nextTier-row.tier)}>{movement(row,previous)}</td>
            </tr>)}</tbody>
          </table>}
      </>}
  </>;
}

export default function LeaguePage() {
  const { authReady, userId } = useSettings();
  const [previous, setPrevious] = useState(false);
  return <section className="page-content leagues">
    <Link to="/community">← Community</Link>
    <h1>Weekly leagues</h1>
    <p>Rated online games earn 3 points for a win, 1 for a draw and 0 for a loss.</p>
    <div className="league-tabs" role="group" aria-label="Week">
      <button aria-pressed={!previous} onClick={() => setPrevious(false)}>This week</button>
      <button aria-pressed={previous} onClick={() => setPrevious(true)}>Last week</button>
    </div>
    {authReady && <Standings key={String(previous) + (userId || "guest")} previous={previous} signedIn={!!userId} />}
    <details>
      <summary>How leagues work</summary>
      <p>Start in Bronze. Each Monday at 00:00 UTC, points reset and final standings decide the next division. Results may take a few minutes to appear.</p>
      <p>The top and bottom 20% of each division move up or down one level, rounding down to at least one place. Players tied on points move together. If everyone ties, everyone stays.</p>
      <p>Gold is the highest division and Bronze is the lowest. Skip a week and you keep your division. League movement does not change your chess rating.</p>
    </details>
    <Link className="league-play" to="/play/online">Play online</Link>
  </section>;
}
