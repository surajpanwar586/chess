import {useEffect, useState} from "react";
import {Link,useNavigate} from "react-router-dom";
import {supabase} from "../utils/supabase";

function CreateEvent({club}) {
  const navigate=useNavigate();
  const [query,search]=useState("");
  const [clubs,list]=useState([]);
  const [battle,toggle]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,warn]=useState("");
  useEffect(()=>{
    if (!battle) return;
    let active=true;
    const timer=setTimeout(async()=>{
      const {data,error}=await supabase.rpc("club_directory",{p_query:query});
      if (!active) return;
      if (error) warn("Club search failed. Try another search.");
      list((data||[]).filter(c=>c.id!==club));
    },250);
    return ()=>{active=false;clearTimeout(timer);};
  },[battle,query,club]);
  async function create(event) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    setBusy(true);
    warn("");
    try {
      const {data,error}=await supabase.rpc("club_arena_create",{
        p_club:club,p_opponent:battle?form.get("opponent"):null,
        p_title:form.get("title").trim(),p_minutes:Number(form.get("duration")),p_seconds:Number(form.get("clock"))
      });
      if (error || !data) throw error;
      navigate("/community/arena/"+data);
    } catch(err) {
      warn(err?.message==="You already host an arena" ? "Your current arena must finish first." :
        "Could not confirm the event. Refresh clubs before trying again.");
    } finally {setBusy(false);}
  }
  return <details>
    <summary>Create club event</summary>
    <form onSubmit={create}>
      <label>Event name<input name="title" required minLength={3} maxLength={60}/></label>
      <label>Format<select value={battle?"battle":"internal"} onChange={e=>toggle(e.target.value==="battle")}>
        <option value="internal">Members only</option><option value="battle">Club vs club</option>
      </select></label>
      {battle && <>
        <label>Search clubs<input type="search" value={query} onChange={e=>{list([]);search(e.target.value);}}/></label>
        <label>Opposing club<select name="opponent" required>
          <option value="">Choose a club</option>
          {clubs.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select></label>
        <p>Both clubs will see the event. Players in both clubs represent the host.</p>
      </>}
      <div className="club-row">
        <label>Duration<select name="duration" defaultValue="10">{[5,10,15,30,60].map(n=><option key={n} value={n}>{n} min</option>)}</select></label>
        <label>Game clock<select name="clock">{[60,180,300].map(n=><option key={n} value={n}>{n/60}+0</option>)}</select></label>
      </div>
      <p>You join automatically. Pairing starts in one minute.</p>
      {error && <p role="alert">{error}</p>}
      <button className="club-gold" disabled={busy}>Start event</button>
    </form>
  </details>;
}

export default function ClubEvents({club,owner,room}) {
  const [events,setEvents]=useState(null);
  useEffect(()=>{
    let active=true;
    supabase.rpc("club_events",{p_club:club}).then(({data,error})=>{
      if (!active) return;
      const now=Date.now();
      setEvents(error?false:data.map(e=>({...e,status:Date.parse(e.ends_at)<=now?"Finished":
        Date.parse(e.starts_at)>now?"Starting soon":"Live"})));
    });
    return ()=>{active=false;};
  },[club,room]);
  return <section className="club-card club-events" aria-label="Club events">
    <h3>Club events</h3>
    {owner && <CreateEvent club={club}/>}
    {events===false && <p role="alert">Could not load events. Refresh clubs to retry.</p>}
    {events?.length===0 && <p>No events yet.</p>}
    {events && events.map(e=><Link key={e.id} to={"/community/arena/"+e.id}>
      <strong>{e.title}</strong>
      <small>{e.away?e.home+" vs "+e.away:"Members only"} · {e.status}</small>
    </Link>)}
  </section>;
}
