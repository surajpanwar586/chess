import {useEffect,useMemo,useRef,useState} from "react";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {Chess} from "chess.js";
import {Chessboard} from "react-chessboard";
import {useSettings} from "../context/useSettings";
import {boardThemes} from "../utils/boardThemes";
import {createCustomPieces} from "../utils/pieceThemes";
import "./ArenaPage.css";
import "./VotePage.css";

const path="/community/vote";
const key=id=>"chess-vote-"+id;
const label=side=>side==="white"?"White":"Black";
async function api(input) {
  const response=await fetch("/api/variant",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({...input,mode:"vote"}),signal:AbortSignal.timeout(10000)});
  if(!response.ok) throw new Error("Unavailable");
  const data=await response.json();
  if(data.state?.mode!=="vote") throw new Error("Unavailable");
  return data;
}

function Entry({id,invite}) {
  const navigate=useNavigate();
  const [busy,setBusy]=useState(false);
  const [error,warn]=useState("");
  async function enter(event) {
    event.preventDefault();
    const seconds=Number(new FormData(event.currentTarget).get("seconds"));
    setBusy(true);
    try {
      const data=await api(invite?{id,token:invite}:{seconds});
      if(!data.token) throw new Error();
      const room=id||data.id;
      sessionStorage.setItem(key(room),data.token);
      navigate(path+"?room="+room,{replace:true});
    } catch {
      warn(invite?"This invite may already be used or expired. Ask the host for a new seat.":"Could not open the room. Try again.");
    } finally {setBusy(false);}
  }
  return <>
    <p>Two teams, up to three players each. Vote for a legal move. When time runs out, the most popular move is played.</p>
    <p>Each seat gets one vote and can change it. Ties use chess notation in alphabetical order. A team with no votes loses the game.</p>
    <form onSubmit={enter}>
      {!invite && <label>Voting time per move<select name="seconds" defaultValue="60">
        <option value="30">30 seconds</option><option value="60">1 minute</option><option value="300">5 minutes</option>
      </select></label>}
      <button disabled={busy}>{invite?"Join team":"Create private room"}</button>
    </form>
    <small>Rooms last 24 hours. Keep this tab open to retain your seat.</small>
    {error && <p role="alert">{error}</p>}
  </>;
}

function Invites({id,invites}) {
  const [copied,setCopied]=useState("");
  return <details open>
    <summary>Invite teammates and opponents</summary>
    <p>Send each link to one person. Each link works once.</p>
    <div className="vote-invites">{invites.map((token,i)=>{
      if (!token) return null;
      const url=location.origin+path+"#"+id+"."+token;
      return <button key={i} onClick={async()=>{
        try { await navigator.clipboard.writeText(url); setCopied(token); }
        catch {window.prompt("Copy this private link",url);}
      }}>{copied===token?"Copied":"Copy"} {i<3?"White":"Black"} {i%3+1}</button>;
    })}</div>
  </details>;
}

function VoteBoard({s,send,busy,time}) {
  const {settings}=useSettings();
  const theme=boardThemes[settings?.boardTheme]||boardThemes.green;
  const [from,pick]=useState("");
  const [san,select]=useState(s.choice||"");
  const legal=useMemo(()=>new Chess(s.fen).moves({verbose:true}),[s.fen]);
  const voting=s.deadline && s.turn===s.team && time>0;
  const options=legal.filter(m=>m.from===from);
  const styles={};
  if(from) styles[from]={backgroundColor:"#dba630"};
  for(const move of options) styles[move.to]={boxShadow:"inset 0 0 0 4px #eeb843"};
  const candidate=legal.find(m=>m.san===san);
  if(candidate) for(const square of [candidate.from,candidate.to]) styles[square]={backgroundColor:"#eeb843"};
  function tap({square}) {
    if(!voting) return;
    const moves=options.filter(m=>m.to===square);
    const move=moves.find(m=>m.promotion==="q")||moves[0];
    select(move?.san||"");
    pick(!move && from!==square && legal.some(m=>m.from===square)?square:"");
  }
  return <div className="vote-grid">
    <div className="vote-board"><Chessboard options={{id:"vote-board",position:s.fen,
      boardOrientation:s.team,allowDragging:false,onSquareClick:tap,squareStyles:styles,
      pieces:createCustomPieces(settings?.pieceTheme||"cburnett"),
      darkSquareStyle:{backgroundColor:theme.dark},lightSquareStyle:{backgroundColor:theme.light}}}/></div>
    <div>
      {s.result?<h2>{s.result}</h2>:s.deadline?<div className="arena-row">
        <strong>{label(s.turn)} voting</strong><b>{time}s left</b>
      </div>:<p>{!s.black?"Waiting for Black to join.":"Waiting for the host to start."}</p>}
      {voting ? <>
        <p>Tap two squares or select a move, then vote.</p>
        <label>Legal moves<select value={san} onChange={e=>{pick("");select(e.target.value);}}>
          <option value="">Choose a move</option>
          {legal.map(m=><option key={m.san}>{m.san}</option>)}
        </select></label>
        <button disabled={!san || busy || san===s.choice} onClick={()=>send({type:"vote",san,ply:s.ply})}>
          {s.choice?"Change vote":"Vote"}</button>
        <p role="status">{s.choice?"Your vote · "+s.choice:"You haven’t voted yet."}</p>
        {s.totals.map(([move,count])=><div className="arena-row arena-card" key={move}>
          <strong>{move}</strong><b>{count===1?"1 vote":count+" votes"}</b>
        </div>)}
      </>:null}
      {s.moves.length>0 && <><h2>Recent moves</h2><p>{s.moves.map(m=>m.san+" ("+m.count+")").join(" · ")}</p>
        <small>Winning votes in parentheses</small></>}
    </div>
  </div>;
}

function Room({id,token}) {
  const [data,show]=useState(null);
  const [error,warn]=useState("");
  const [busy,setBusy]=useState(false);
  const [time,setTime]=useState(0);
  const request=useRef(null);
  useEffect(()=>{
    let active=true, pending=false, queued=null, deadline=0, done=false;
    const tick=()=>setTime(Math.max(0,Math.ceil((deadline-Date.now())/1000)));
    async function sync(action) {
      if(!active || done || (!action && document.hidden)) return;
      if(pending) { if(action) queued=action; return; }
      pending=true;
      if(action) setBusy(true);
      try {
        const result=await api({id,token,action});
        if(!active) return;
        const s=result.state;
        done=!!s.result;
        deadline=s.deadline ? Date.now()+s.deadline-s.now : 0;
        tick();
        show(result);
        warn(result.rejected?"Vote or start was not accepted. Check the current turn.":"");
      } catch {if(active) warn("Room unavailable. Check your connection or whether the room expired.");}
      finally {
        pending=false;
        if(active && action) setBusy(false);
        if(queued){const next=queued;queued=null;sync(next);}
      }
    }
    request.current=sync;
    const refresh=()=>sync();
    refresh();
    const poll=setInterval(refresh,2000);
    const clock=setInterval(tick,500);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{active=false;clearInterval(poll);clearInterval(clock);document.removeEventListener("visibilitychange",refresh);};
  },[id,token]);
  const s=data?.state;
  return <>
    {error && <p role="alert">{error}</p>}
    {!s && !error && <p>Opening room…</p>}
    {s && <>
      <div className="arena-row"><b>You play {label(s.team)}</b><span>White {s.white}/3 · Black {s.black}/3 · {s.seconds}s per move</span></div>
      {s.host && !s.result && <>
        <Invites id={id} invites={data.invites}/>
        {!s.deadline && <button disabled={busy||!s.black} onClick={()=>request.current({type:"start"})}>Start voting</button>}
      </>}
      <VoteBoard key={s.ply} s={s} time={time} busy={busy} send={action=>request.current(action)}/>
    </>}
    <p><Link to={path}>New room</Link></p>
  </>;
}

export default function VotePage() {
  const {hash,search}=useLocation();
  const [inviteId,invite]=hash.slice(1).split(".");
  const id=invite?inviteId:new URLSearchParams(search).get("room");
  const token=id && sessionStorage.getItem(key(id));
  return <section className="page-content arena66 vote-page">
    <Link to="/community">← Community</Link>
    <h1>Vote Chess</h1>
    {token?<Room key={id} id={id} token={token}/>:id && !invite?
      <p>This tab has no seat in this room. Use a private invite or <Link to={path}>create a room</Link>.</p>:
      <Entry id={id} invite={invite}/>}
  </section>;
}
