import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {supabase} from "../utils/supabase";
import {useSettings} from "../context/useSettings";
import "./ArenaPage.css";
import "./WatchPage.css";
import "./EventPage.css";

function Stream({item,admin,remove,busy}) {
  const [playing,play]=useState(false);
  if(!/^[\w-]{11}$/.test(item.video_id)) return null;
  return <article className="arena-card">
    <div className="arena-row">
      <strong>{item.streamer}</strong>
      <button onClick={()=>play(!playing)}>{playing?"Close video":"Load YouTube stream"}</button>
    </div>
    {playing && <>
      <iframe title={item.streamer+" stream"} src={"https://www.youtube-nocookie.com/embed/"+item.video_id}
        referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>
      <a href={"https://www.youtube.com/watch?v="+item.video_id} target="_blank" rel="noopener noreferrer">Open on YouTube ↗</a>
    </>}
    <div className="arena-row">
      <small>Listed until {new Date(item.expires_at).toLocaleString()}</small>
      {admin && <button disabled={busy} onClick={()=>remove(item.id)}>End listing</button>}
    </div>
  </article>;
}

function Broadcasts({userId,items,refresh}) {
  const [admin,setAdmin]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,notify]=useState("");
  useEffect(()=>{
    let active=true;
    if(userId) supabase.rpc("can_publish_news").then(({data,error})=>{
      if(active) setAdmin(!error && data===true);
    });
    return ()=>{active=false;};
  },[userId]);
  async function manage(args,form) {
    if(busy) return;
    setBusy(true);
    notify("");
    try {
      const {data,error}=await supabase.rpc("manage_broadcast",args);
      if(error || !data) throw error;
      form?.reset();
      refresh();
      notify(form?"Stream listed.":"Listing ended.");
    } catch (err) {
      notify(err?.message==="Already listed"?"This stream is already listed.":"Could not confirm the change. Refresh before retrying.");
    } finally {setBusy(false);}
  }
  return <section aria-label="Streamers">
    <h2>Streamers</h2>
    {admin && <details className="arena-card">
      <summary>List a stream</summary>
      <form onSubmit={event=>{
        event.preventDefault();
        const form=event.currentTarget;
        const values=new FormData(form);
        manage({p_action:"list",p_name:values.get("name").trim(),p_video:values.get("video"),
          p_hours:Number(values.get("hours")),p_permission:values.has("permission")},form);
      }}>
        <label>Streamer name<input name="name" required minLength={2} maxLength={60}/></label>
        <label>YouTube video ID<input name="video" required pattern="[A-Za-z0-9_\-]{11}" maxLength={11} title="11 characters from the video ID"/></label>
        <label>List for<select name="hours">{[1,2,4,8].map(h=><option key={h} value={h}>{h} {h===1?"hour":"hours"}</option>)}</select></label>
        <label className="stream-consent"><input type="checkbox" required name="permission"/> I have permission to embed this chess stream and verified that it is live.</label>
        <button disabled={busy}>Publish stream</button>
      </form>
    </details>}
    {notice && <p role="status">{notice}</p>}
    {items===false && <p role="alert">Could not load streams. Retrying.</p>}
    {items?.length===0 && <p>No streams listed right now.</p>}
    {items?.length>0 && <p>Loading a stream connects your browser to YouTube.</p>}
    {items && items.map(item=><Stream key={item.id} item={item} admin={admin} busy={busy}
      remove={id=>manage({p_action:"end",p_id:id})}/>)}
  </section>;
}

export default function EventPage() {
  const {userId}=useSettings();
  const [boards,setBoards]=useState(null);
  const [streams,setStreams]=useState(null);
  const [version,bump]=useState(0);
  const refresh=()=>bump(n=>n+1);
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    let pending=false;
    async function load() {
      if(pending || document.hidden) return;
      pending=true;
      try {
        const [games,shows]=await Promise.all([
          supabase.rpc("live_event_boards").abortSignal(signal),
          supabase.from("chess_broadcasts").select("id,streamer,video_id,expires_at")
            .order("expires_at").limit(20).abortSignal(signal)
        ]);
        if(signal.aborted) return;
        setBoards(games.error?false:games.data);
        setStreams(shows.error?false:shows.data);
      } catch {
        if(!signal.aborted){setBoards(false);setStreams(false);}
      } finally {pending=false;}
    }
    load();
    const timer=setInterval(load,10000);
    document.addEventListener("visibilitychange",load);
    return ()=>{clearInterval(timer);controller.abort();document.removeEventListener("visibilitychange",load);};
  },[version]);
  return <section className="page-content arena66 event-page">
    <div className="arena-row"><Link to="/watch">← All live games</Link><button onClick={refresh}>Refresh</button></div>
    <h1>Events &amp; Streamers</h1>
    <h2>Live event boards</h2>
    <p>Follow public Arena, Swiss and Daily tournament games. This list refreshes every 10 seconds.</p>
    {boards===null && <p>Loading events…</p>}
    {boards===false && <p role="alert">Could not load events. Retrying.</p>}
    {boards?.length===0 && <p>No event games in progress. <Link to="/community">Explore tournaments</Link></p>}
    <div className="watch-list">
      {boards && boards.map(g=><Link key={g.id} className="watch-card" to={"/watch/"+g.id+"?from=events"}>
        <span className="watch-meta"><b>{g.format_name}</b> Move {Math.floor(g.move_number/2)+1}</span>
        <strong>{g.event_title}</strong>
        <span><bdi>{g.white_name}</bdi> vs <bdi>{g.black_name}</bdi></span>
        <span className="watch-open">Watch board →</span>
      </Link>)}
    </div>
    <Broadcasts key={userId||"guest"} userId={userId} items={streams} refresh={refresh}/>
  </section>;
}
