import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { supabase } from "../utils/supabase";
import "./AchievementsPage.css";

const groups = [
  { key:"win", icon:"♜", label:"Online wins", count:"wins", path:"/play/online", action:"Play online",
    badges:[[1,"First victory"],[10,"Ten wins"],[50,"Fifty wins"]] },
  { key:"solve", icon:"♞", label:"Puzzles solved", count:"solves", path:"/puzzles", action:"Solve puzzles",
    badges:[[1,"First solution"],[10,"Tactical eye"],[100,"Puzzle century"]] },
  { key:"visit", icon:"★", label:"Consecutive days", count:"best",
    badges:[[1,"First visit"],[7,"Perfect week"],[30,"Thirty days"]] },
];
const days = n => n + (n===1 ? " day" : " days");
const format = new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeZone:"Asia/Kolkata"});

function Progress() {
  const [data,setData] = useState(null);
  const [attempt,retry] = useState(0);
  useEffect(()=>{
    const controller = new AbortController();
    async function load() {
      try {
        const result = await supabase.rpc("my_achievements").abortSignal(controller.signal);
        if (result.error || !result.data?.awards) throw Error();
        if (!controller.signal.aborted) setData(result.data);
      } catch {
        if (!controller.signal.aborted) setData(false);
      }
    }
    load();
    return ()=>controller.abort();
  },[attempt]);
  if (data===null) return <p role="status">Loading achievements…</p>;
  if (!data) return <p role="alert">Could not load achievements. <button onClick={()=>retry(n=>n+1)}>Retry</button></p>;
  return <>
    <dl>
      <div><dt>Current streak</dt><dd>{days(data.streak)}</dd></div>
      <div><dt>Best streak</dt><dd>{days(data.best)}</dd></div>
      <div><dt>Badges earned</dt><dd>{Object.keys(data.awards).length} / {groups.reduce((n,g)=>n+g.badges.length,0)}</dd></div>
    </dl>
    <p>Visit while signed in each day before midnight IST. A missed day resets your current streak. Earned badges stay with you.</p>
    {groups.map(group=><section key={group.key}>
      <header><h2>{group.label}</h2>{group.path && <Link to={group.path}>{group.action} →</Link>}</header>
      <div className="badge-grid">{group.badges.map(([goal,name])=>{
        const key=group.key+"_"+goal;
        const earned=data.awards[key];
        const count=Math.min(goal,Math.max(data[group.count],earned?goal:0));
        return <article key={key} className={earned ? "earned" : ""}>
          <span aria-hidden="true">{group.icon}</span>
          <div><h3>{name}</h3>
            <small>{count} / {goal} {group.key==="visit"?"days":group.key==="solve"?"puzzles":"wins"}</small>
            <progress aria-label={name} value={count} max={goal}/>
            {earned && <small>Earned {format.format(new Date(earned))}</small>}
          </div>
        </article>;
      })}</div>
    </section>)}
    <p>Completed online wins and distinct solved training and daily puzzles count. Visit badges use your best streak.</p>
  </>;
}

export default function AchievementsPage() {
  const {authReady,userId}=useSettings();
  return <section className="page-content achievements">
    <Link to="/profile">← Profile</Link>
    <h1>Achievements</h1>
    {authReady && (userId ? <Progress key={userId}/> :
      <p><Link to="/profile">Sign in</Link> to earn badges for online wins, puzzles and daily visits.</p>)}
  </section>;
}
