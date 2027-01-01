import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../utils/supabase";

function Standings({rows,title}) {
  if (!rows.length) return null;
  return <table>
    <caption>{title}</caption>
    <thead><tr><th>#</th><th>Player</th><th>Played</th><th>Pts</th></tr></thead>
    <tbody>{rows.map(row=><tr key={row.place} className={row.mine ? "arena-me" : ""}>
      <td>{row.place}</td><td>{row.name}{row.mine && " (you)"}</td>
      <td>{row.played}</td><td>{row.points}</td>
    </tr>)}</tbody>
  </table>;
}

export default function DailyTournament() {
  const [cup,setCup]=useState(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const request=useRef(null);
  useEffect(()=>{
    let active=true;
    let pending=false;
    async function load(action="view") {
      if (pending || (document.hidden && action==="view")) return;
      pending=true;
      setBusy(true);
      try {
        const {data,error}=await supabase.rpc("daily_tournament",{p_action:action});
        if (error || typeof data?.waiting!=="number") throw new Error();
        if (active) { setCup(data); setError(""); }
      } catch {
        if (active) setError("Could not confirm tournament status. Refresh to check your entry.");
      } finally {
        pending=false;
        if (active) setBusy(false);
      }
    }
    request.current=load;
    const refresh=()=>load();
    refresh();
    const timer=setInterval(refresh,30000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{
      active=false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange",refresh);
    };
  },[]);
  const rows=cup?.ranks || [];
  const final=rows.filter(row=>row.round===2);
  const groups=[1,2].map(pool=><Standings key={pool} title={pool===1?"Group A":"Group B"}
    rows={rows.filter(row=>row.round===1 && row.pool===pool)}/>);
  return <section className="arena-card" aria-label="Daily tournament">
    <div className="arena-row"><h2>Daily tournament</h2>
      <button disabled={busy} onClick={()=>request.current()}>Refresh tournament</button>
    </div>
    <p>8 players · 1 day per move · Unrated</p>
    <p>Play three opponents at once. The top two in each group advance to the final.</p>
    <details><summary>Format and scoring</summary>
      <p>Each pair plays once per round. A win earns 1 point and a draw earns ½. Losses and aborted games earn 0.
        Ties go to more wins, then earlier registration. Scores reset in the final.
        The tournament starts when eight players join. You can leave before it starts.</p>
    </details>
    {error && <p role="alert">{error}</p>}
    {cup && <>
      {(!cup.joined || cup.stage===0) && <div className="arena-row">
        <strong role="status">{cup.joined?"You’re in · ":""}{cup.waiting} / 8 joined</strong>
        <button disabled={busy || !!error} onClick={()=>request.current(cup.joined?"leave":"join")}>
          {cup.joined?"Leave tournament":"Join tournament"}</button>
      </div>}
      {cup.stage>0 && <>
        <h3>Tournament #{cup.id} · {cup.stage===1?"Round 1":cup.stage===2?"Round 2 · Final":"Finished"}</h3>
        {cup.stage===3 && <p>{final.length ? "Winner · "+final[0].name : "No eligible final."}</p>}
        {cup.stage===2 && !final.some(row=>row.mine) && <p>You did not advance. Follow the final below.</p>}
        {cup.games?.map(g=><Link key={g.id} className="arena-row" to={"/play/online/"+g.id}>
          <span>vs {g.name}</span><b>{g.turn?"Your turn":"Opponent’s turn"} →</b>
        </Link>)}
        {cup.joined && !cup.games?.length && <p>Waiting for the remaining results.</p>}
        <Standings title="Final standings" rows={final}/>
        {cup.stage===1 ? groups : <details><summary>Round 1 standings</summary>{groups}</details>}
      </>}
    </>}
  </section>;
}
