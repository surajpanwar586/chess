import {useEffect,useState} from "react";
import {Link,useNavigate,useParams} from "react-router-dom";
import {useSettings} from "../context/useSettings";
import {supabase} from "../utils/supabase";
import {glossary} from "../utils/chessGlossary";
import Leaderboard from "../components/Leaderboard";
import {PlayerFlair} from "../components/PlayerFlair";
import "./ArenaPage.css";
import "./ChessGuide.css";

function News({userId}) {
  const [admin,setAdmin]=useState(false);
  const [items,setItems]=useState(null);
  const [revision,refresh]=useState(0);
  const [busy,setBusy]=useState(false);
  const [notice,notify]=useState("");
  const [title,setTitle]=useState("");
  const [body,setBody]=useState("");
  useEffect(()=>{
    let active=true;
    if(userId) supabase.rpc("can_publish_news").then(({data,error})=>{
      if(active) setAdmin(!error && data===true);
    });
    return ()=>{active=false;};
  },[userId]);
  useEffect(()=>{
    const controller=new AbortController();
    supabase.from("chess_news").select("id,title,body,published_at")
      .order("published_at",{ascending:false}).limit(30).abortSignal(controller.signal)
      .then(({data,error})=>{
        if(!controller.signal.aborted) setItems(error?false:data);
      });
    return ()=>controller.abort();
  },[revision]);
  async function edit(id) {
    if(busy || (id && !window.confirm("Withdraw this article from public view?"))) return;
    setBusy(true);
    notify("");
    try {
      const {error,data}=await supabase.rpc("edit_chess_news",id?{p_action:"withdraw",p_id:id}:
        {p_action:"publish",p_title:title.trim(),p_body:body.trim()});
      if(error || !data) throw new Error();
      if(!id){setTitle("");setBody("");}
      notify(id?"Article withdrawn.":"Article published.");
      refresh(v=>v+1);
    } catch { notify("Could not confirm the change. Refresh the news before retrying."); }
    finally {setBusy(false);}
  }
  return <>
    <div className="arena-row"><h1>Chess News</h1>
      <button disabled={busy} onClick={()=>refresh(v=>v+1)}>Refresh news</button>
    </div>
    {admin && <details className="arena-card">
      <summary>Write news</summary>
      <form onSubmit={e=>{e.preventDefault();edit(null);}}>
        <label>Headline<input required minLength={3} maxLength={120} value={title}
          disabled={busy} onChange={e=>setTitle(e.target.value)}/></label>
        <label>Article<textarea required rows={7} minLength={10} maxLength={6000}
          disabled={busy} value={body} onChange={e=>setBody(e.target.value)}/></label>
        <small>Publishing makes this article visible to everyone.</small>
        <button disabled={busy||title.trim().length<3||body.trim().length<10}>Publish news</button>
      </form>
    </details>}
    {notice && <p role="status">{notice}</p>}
    {items===null && <p>Loading news…</p>}
    {items===false && <p role="alert">News unavailable. Try Refresh news.</p>}
    {items?.length===0 && <p>No announcements yet. Check back for updates.</p>}
    {items && items.map(item=><article className="arena-card" key={item.id}>
      <small><time dateTime={item.published_at}>{new Date(item.published_at).toLocaleDateString(undefined,{dateStyle:"long"})}</time></small>
      <h2>{item.title}</h2><p>{item.body}</p>
      {admin && <button disabled={busy} onClick={()=>edit(item.id)}>Withdraw</button>}
    </article>)}
  </>;
}

function Profile({username}) {
  const [profile,show]=useState(undefined);
  useEffect(()=>{
    const controller=new AbortController();
    supabase.rpc("chess_player_card",{p_username:username}).abortSignal(controller.signal)
      .then(({data,error})=>{if(!controller.signal.aborted) show(error?false:data);});
    return ()=>controller.abort();
  },[username]);
  if(profile===undefined) return <p>Looking up player…</p>;
  if(!profile) return <p role="status">{profile===false?"Player lookup unavailable.":"No player found with that username."}</p>;
  return <article className="arena-card">
    <h2><bdi>{profile.display_name||profile.username}</bdi> <PlayerFlair value={profile.flair}/></h2>
    <small>@{profile.username}{profile.country && " · "+profile.country}</small>
    {profile.bio && <p>{profile.bio}</p>}
    <div className="player-pools">{["Bullet","Blitz","Rapid"].map(pool=>{
      const entry=profile.ratings[pool.toLowerCase()];
      return <div key={pool}><strong>{pool}</strong>
        <b>{entry?Number(entry.rating).toFixed(2):"—"}</b>
        <small>{entry?entry.games+" games":"Unranked"}</small>
      </div>;
    })}</div>
  </article>;
}

function Players() {
  const {username}=useParams();
  const navigate=useNavigate();
  return <>
    <h1>Players &amp; Ratings</h1>
    <form key={username||""} onSubmit={e=>{
      e.preventDefault();
      const name=new FormData(e.target).get("username").trim().replace(/^@/,"").toLowerCase();
      navigate("/community/players/"+encodeURIComponent(name));
    }}>
      <label>Find by username<input name="username" defaultValue={username} required
        placeholder="Enter a username" pattern="@?[a-zA-Z0-9_]{3,30}" title="3–30 letters, numbers or underscores"/></label>
      <button>Find player</button>
    </form>
    {username && <Profile key={"profile-"+username} username={username}/>}
    <p>Ratings come from games played on Chess Master. A player needs 10 rated games in a category before their rating appears.</p>
    <Leaderboard/>
  </>;
}

function Glossary() {
  const [query,search]=useState("");
  const matches=glossary.filter(pair=>pair.join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <h1>Chess Glossary</h1>
    <label>Search terms and definitions<input type="search" value={query} onChange={e=>search(e.target.value)} placeholder="Try fork or castling"/></label>
    <p role="status">{matches.length} of {glossary.length} terms</p>
    <dl>{matches.map(([term,definition])=><div key={term} className="arena-card">
      <dt>{term}</dt><dd>{definition}</dd>
    </div>)}</dl>
  </>;
}

export default function ChessGuide({view}) {
  const {userId}=useSettings();
  return <section className="page-content arena66 chess-guide">
    <nav aria-label="Chess resources">
      {view==="glossary"?<Link to="/learn">← Learn</Link>:<Link to="/community">← Community</Link>}
      {view!=="news" && <Link to="/community/news">Chess News</Link>}
      {view!=="players" && <Link to="/community/players">Players &amp; Ratings</Link>}
      {view!=="glossary" && <Link to="/learn/glossary">Glossary</Link>}
    </nav>
    {view==="news"?<News userId={userId} key={userId||"guest"}/>:view==="players"?<Players/>:<Glossary/>}
  </section>;
}
