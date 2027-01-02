import {useEffect,useMemo,useRef,useState} from "react";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {Chess} from "chess.js";
import {Chessboard} from "react-chessboard";
import {useSettings} from "../context/useSettings";
import {supabase} from "../utils/supabase";
import {boardThemes} from "../utils/boardThemes";
import {createCustomPieces} from "../utils/pieceThemes";
import "./ArenaPage.css";
import "./ClassroomPage.css";

const path="/learn/classroom";
const storageKey=id=>"classroom-host-"+id;
async function request(input) {
  const response=await fetch("/api/variant",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({...input,mode:"classroom"}),signal:AbortSignal.timeout(8000)});
  if(!response.ok) throw new Error("Room unavailable");
  const result=await response.json();
  if(result?.state?.mode!=="classroom") throw new Error("Invalid room");
  return result;
}

function Directory({userId}) {
  const [coaches,setCoaches]=useState(null);
  const [admin,setAdmin]=useState(false);
  const [mine,setMine]=useState("");
  const [notice,notify]=useState("");
  const [busy,setBusy]=useState(false);
  const [version,refresh]=useState(0);
  useEffect(()=>{
    let active=true;
    async function load() {
      const {data,error}=await supabase.rpc("list_chess_coaches");
      if(active) setCoaches(error?false:data);
    }
    load();
    return ()=>{active=false;};
  },[version]);
  useEffect(()=>{
    if(!userId) return;
    let active=true;
    supabase.rpc("can_publish_news").then(({data})=>{if(active) setAdmin(data===true);});
    supabase.from("profiles").select("username").eq("id",userId).maybeSingle().then(({data})=>{
      if(active) setMine(data?.username||"");
    });
    return ()=>{active=false;};
  },[userId]);
  async function edit(args,form) {
    if(busy) return;
    if(!form && !window.confirm("Remove this listing from the coach directory?")) return;
    setBusy(true);
    try {
      const {data,error}=await supabase.rpc("edit_chess_coach",args);
      if(error || !data) throw error;
      form?.reset();
      refresh(n=>n+1);
      notify(form?"Coach listing saved.":"Listing removed.");
    } catch {notify("Could not update the directory. Check the username and permissions.");}
    finally {setBusy(false);}
  }
  return <section aria-label="Coach directory">
    <h2>Coach directory</h2>
    {admin && <details className="arena-card">
      <summary>Add or update a coach</summary>
      <form onSubmit={event=>{
        event.preventDefault();
        const form=event.currentTarget;
        const values=new FormData(form);
        edit({p_action:"list",p_username:values.get("username"),p_specialty:values.get("specialty"),
          p_languages:values.get("languages"),p_permission:values.has("permission")},form);
      }}>
        <label>Player username<input name="username" required maxLength={30}/></label>
        <label>Teaching focus<input name="specialty" required minLength={3} maxLength={120}/></label>
        <label>Languages<input name="languages" required minLength={2} maxLength={60}/></label>
        <label className="coach-permission"><input type="checkbox" name="permission" required/> The coach agreed to this public listing.</label>
        <button disabled={busy}>Save listing</button>
      </form>
    </details>}
    {notice && <p role="status">{notice}</p>}
    {coaches===null && <p>Loading coaches…</p>}
    {coaches===false && <p role="alert">Directory unavailable. <button onClick={()=>refresh(n=>n+1)}>Retry</button></p>}
    {coaches?.length===0 && <p>No coaches listed yet. You can still start a private lesson.</p>}
    {coaches && coaches.map(c=><article key={c.username} className="arena-card">
      <div className="arena-row">
        <Link to={"/community/players/"+c.username}>{c.display_name||c.username} · @{c.username}</Link>
        {(admin||mine===c.username) && <button disabled={busy} onClick={()=>edit({p_action:"remove",p_username:c.username})}>Remove listing</button>}
      </div>
      <p>{c.specialty}</p><small>{c.languages}</small>
    </article>)}
  </section>;
}

function Start() {
  const navigate=useNavigate();
  const [busy,setBusy]=useState(false);
  const [error,warn]=useState("");
  async function create(event) {
    event.preventDefault();
    const meeting=new FormData(event.currentTarget).get("meeting").trim().replace(/^https:\/\/meet\.google\.com\//i,"").toLowerCase();
    if(meeting && !/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(meeting)) {
      warn("Enter a Google Meet link or leave it blank.");
      return;
    }
    setBusy(true);
    try {
      const data=await request({meeting});
      sessionStorage.setItem(storageKey(data.id),data.token);
      navigate(path+"?room="+data.id);
    } catch {warn("Could not create the classroom. Check your connection and browser storage.");}
    finally {setBusy(false);}
  }
  return <div className="arena-card">
    <h2>Start a private lesson</h2>
    <p>You control both colors. Students follow your moves using a private link. The room lasts up to 24 hours.</p>
    <a href="https://meet.google.com/" target="_blank" rel="noreferrer">Create a Google Meet call ↗</a>
    <form onSubmit={create}>
      <label>Google Meet link (optional)<input name="meeting" placeholder="https://meet.google.com/…" maxLength={100}/></label>
      <button disabled={busy}>Create classroom</button>
    </form>
    {error && <p role="alert">{error}</p>}
  </div>;
}

function TeachingBoard({state,send,busy}) {
  const {settings}=useSettings();
  const [from,pick]=useState("");
  const [orientation,flip]=useState("white");
  const theme=boardThemes[settings?.boardTheme]||boardThemes.green;
  const board=useMemo(()=>new Chess(state.fen),[state.fen]);
  const moves=useMemo(()=>board.moves({verbose:true}),[board]);
  const choices=moves.filter(m=>m.from===from);
  const styles={};
  if(state.last) for(const square of [state.last.from,state.last.to]) styles[square]={backgroundColor:"#dcad4a"};
  if(from) styles[from]={backgroundColor:"#ffe699"};
  for(const m of choices) styles[m.to]={boxShadow:"inset 0 0 0 4px #efbd51"};
  function tap({square}) {
    if(!state.coach || busy) return;
    const targets=choices.filter(m=>m.to===square);
    if(targets.length===1) send("move",targets[0].san);
    else if(targets.length>1) return;
    pick(from!==square && moves.some(m=>m.from===square)?square:"");
  }
  const status=board.isCheckmate()?"Checkmate":board.isStalemate()?"Stalemate":board.turn()==="w"?"White to move":"Black to move";
  return <div className="classroom-grid">
    <div>
      <div className="arena-row"><strong>{status}</strong>
        <button onClick={()=>flip(orientation==="white"?"black":"white")}>Flip board</button></div>
      <div className="classroom-board" inert={!state.coach}>
        <Chessboard options={{id:"classroom-board",position:state.fen,boardOrientation:orientation,
          allowDragging:false,allowDrawingArrows:false,onSquareClick:tap,squareStyles:styles,
          pieces:createCustomPieces(settings?.pieceTheme||"cburnett"),
          lightSquareStyle:{backgroundColor:theme.light},darkSquareStyle:{backgroundColor:theme.dark}}}/>
      </div>
    </div>
    <aside className="arena-card">
      <strong>{state.coach?"Coach controls":"Student view"}</strong>
      {state.coach ? <>
        <p>Tap two squares or select a move. Use the list for promotions.</p>
        <label>Legal moves<select value="" disabled={busy||!moves.length||state.ply>=500}
          onChange={e=>{pick("");send("move",e.target.value);}}>
          <option value="" disabled>Choose a move</option>
          {moves.map(m=><option key={m.san}>{m.san}</option>)}
        </select></label>
        {state.ply>=500 && <p>Move limit reached. Reset the board to continue.</p>}
        <div className="arena-row">
          <button disabled={busy||!state.ply} onClick={()=>{pick("");send("undo");}}>Undo</button>
          <button disabled={busy||!state.ply} onClick={()=>{if(window.confirm("Reset the board for everyone?")){pick("");send("reset");}}}>Reset</button>
        </div>
      </>:<p>The board follows your coach automatically. You can flip your view.</p>}
      <p role="status">{state.last?"Last move · "+state.last.san:"Starting position"}</p>
      {state.ply>0 && <small>{state.moves.join(" · ")}</small>}
      {state.meeting && <p><a target="_blank" rel="noreferrer" href={"https://meet.google.com/"+state.meeting}>Join Google Meet ↗</a></p>}
      {state.coach && <button disabled={busy} onClick={()=>{if(window.confirm("End the lesson for everyone?")) send("end");}}>End lesson</button>}
    </aside>
  </div>;
}

function Room({id,token}) {
  const [data,setData]=useState(null);
  const [error,warn]=useState("");
  const [busy,setBusy]=useState(false);
  const [copied,setCopied]=useState(false);
  const action=useRef(null);
  useEffect(()=>{
    let active=true,pending=false,revision=-1,ended=false,queued=null;
    async function sync(change) {
      if(!active||ended||(!change&&document.hidden)) return;
      if(pending) {if(change) queued=change;return;}
      pending=true;
      if(change) setBusy(true);
      try {
        const next=await request({id,token,action:change});
        if(!active || next.state.revision<revision) return;
        revision=next.state.revision;
        ended=next.state.ended;
        setData(next);
        warn("");
      } catch {if(active) warn(change?"Move not confirmed. Check the board before retrying.":"Room unavailable. Check the link or connection.");}
      finally {
        pending=false;
        if(active && change) setBusy(false);
        if(queued){const next=queued;queued=null;sync(next);}
      }
    }
    action.current=sync;
    const poll=()=>sync();
    poll();
    const timer=setInterval(poll,1500);
    document.addEventListener("visibilitychange",poll);
    return ()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",poll);};
  },[id,token]);
  async function copy() {
    const url=location.origin+path+"#"+id+"."+data.invite;
    try {await navigator.clipboard.writeText(url);setCopied(true);}
    catch {window.prompt("Copy the student link",url);}
  }
  return <>
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p>Opening classroom…</p>}
    {data?.state.ended?<h2>Lesson ended</h2>:data && <>
      {data.state.coach && <div className="arena-row">
        <button onClick={copy}>{copied?"Student link copied":"Copy student link"}</button>
        <small>Keep this tab open. Share the link only with students.</small>
      </div>}
      <TeachingBoard state={data.state} busy={busy} send={(type,san)=>action.current({type,san,revision:data.state.revision})}/>
    </>}
    <p><Link to={path}>Back to classrooms</Link></p>
  </>;
}

export default function ClassroomPage() {
  const {userId}=useSettings();
  const {search,hash}=useLocation();
  const [inviteId,invite]=hash.slice(1).split(".");
  const id=invite?inviteId:new URLSearchParams(search).get("room");
  const token=invite|| (id && sessionStorage.getItem(storageKey(id)));
  return <section className="page-content arena66 classroom-page">
    <Link to="/learn">← Learn</Link>
    <h1>Coaches &amp; Classroom</h1>
    {!id?<><Start/><Directory userId={userId} key={userId||"guest"}/></>:token?
      <Room key={id+token} id={id} token={token}/>:<p>Open the student link or return to the original coach tab.</p>}
  </section>;
}
