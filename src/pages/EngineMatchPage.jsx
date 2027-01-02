import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {Chess,DEFAULT_POSITION} from "chess.js";
import {Chessboard} from "react-chessboard";
import {bots} from "../utils/bots";
import {runMatch} from "../utils/engineMatch";
import {useSettings} from "../context/useSettings";
import {boardThemes} from "../utils/boardThemes";
import {createCustomPieces} from "../utils/pieceThemes";
import "./ArenaPage.css";
import "./EngineMatchPage.css";

const starts=[
  ["Standard game",DEFAULT_POSITION],
  ["Rook endgame · Mate in two","7k/8/5K2/8/8/8/8/4R3 w - - 0 1"],
  ["Queen endgame · Mate in two","7k/8/5K2/8/8/8/8/3Q4 w - - 0 1"],
];
const name=bot=>bot.name+" · "+bot.strength;

function Strength({side,value,change}) {
  return <label>{side} engine<select value={value.id} onChange={e=>change(bots.find(bot=>bot.id===e.target.value))}>
    {bots.map(bot=><option value={bot.id} key={bot.id}>{name(bot)}</option>)}
  </select></label>;
}

function Match({players,start,reset}) {
  const {settings}=useSettings();
  const theme=boardThemes[settings?.boardTheme]||boardThemes.green;
  const [game]=useState(()=>{
    const board=new Chess(start);
    board.setHeader("Event","Engine match");
    board.setHeader("White",name(players.w));
    board.setHeader("Black",name(players.b));
    return board;
  });
  const [position,setPosition]=useState({fen:start,moves:[],last:null,result:""});
  const [phase,setPhase]=useState("ready");
  const [direction,flip]=useState("white");
  const pace=useRef(1000);
  const stop=useRef(null);
  const log=useRef(null);
  const running=phase==="running";
  const {moves,last,result,fen}=position;
  const white=fen.split(" ")[1]==="w";
  useEffect(()=>{
    if(!running) return;
    const dispose=runMatch({game,players,pace,onMove(move,outcome){
      if(outcome) {
        game.setHeader("Result",game.isCheckmate()?(game.turn()==="w"?"0-1":"1-0"):"1/2-1/2");
        setPhase("finished");
      }
      const nextFen=game.fen();
      setPosition(previous=>({fen:nextFen,moves:[...previous.moves,move.san],last:move,result:outcome}));
    },onError(){setPhase("error");}});
    stop.current=dispose;
    return dispose;
  },[game,players,running]);
  useEffect(()=>{
    if(log.current) log.current.scrollTop=log.current.scrollHeight;
  },[moves.length]);

  const status=result || (phase==="ready"?"Ready to start":phase==="paused"?"Paused":
    phase==="error"?"Match interrupted":!moves.length?"Starting engines…":(white?"White":"Black")+" to move");
  const highlight={backgroundColor:"#e4bd50"};
  return <div className="engine-grid">
    <div>
      <div className="arena-row engine-status"><b role="status">{status}</b>
        <button onClick={()=>flip(direction==="white"?"black":"white")}>Flip board</button>
      </div>
      <div className="engine-board" inert>
        <Chessboard options={{id:"engine-match",position:fen,boardOrientation:direction,
          pieces:createCustomPieces(settings?.pieceTheme||"cburnett"),allowDragging:false,allowDrawingArrows:false,
          showAnimations:false,darkSquareStyle:{backgroundColor:theme.dark},lightSquareStyle:{backgroundColor:theme.light},
          squareStyles:last?{[last.from]:highlight,[last.to]:highlight}:{}}}/>
      </div>
    </div>
    <aside className="arena-card">
      {["w","b"].map(side=><div className="engine-side" key={side}>
        <small>{side==="w"?"White":"Black"}</small><strong>{name(players[side])}</strong>
      </div>)}
      <label>Match speed<select defaultValue="1000" onChange={e=>{pace.current=Number(e.target.value);}}>
        <option value="2000">Slow · 2 seconds</option>
        <option value="1000">Normal · 1 second</option>
        <option value="400">Fast · 0.4 seconds</option>
        <option value="120">Turbo · 0.12 seconds</option>
      </select></label>
      <div className="arena-row engine-actions">
        {!result && <button onClick={()=>{
          if(running){stop.current?.();setPhase("paused");}
          else setPhase("running");
        }}>{running?"Pause":phase==="ready"?"Start match":phase==="error"?"Retry":"Resume"}</button>}
        <button onClick={()=>{
          if((running||moves.length) && !result && !window.confirm("End this match and choose new engines?")) return;
          stop.current?.();
          reset();
        }}>{phase==="ready"?"Change engines":"New match"}</button>
      </div>
      {phase==="error" && <p role="alert">An engine stopped responding. Retry from this position.</p>}
      {!!moves.length && !running && <Link to="/analysis" state={{pgn:game.pgn(),ply:moves.length}}>Analyze game →</Link>}
      <h2>Moves</h2>
      <div className="engine-log" ref={log} aria-label="Match moves">
        {!moves.length && <small>Moves will appear here.</small>}
        {moves.map((move,i)=>i%2===0 && <div key={i}>
          <span>{1+i/2}.</span><span>{move}</span><span>{moves[i+1]}</span>
        </div>)}
      </div>
    </aside>
  </div>;
}

export default function EngineMatchPage() {
  const [white,setWhite]=useState(bots[7]);
  const [black,setBlack]=useState(bots[3]);
  const [start,setStart]=useState(DEFAULT_POSITION);
  const [players,setPlayers]=useState(null);
  return <section className="page-content arena66 engine-match">
    <Link to="/watch">← Watch</Link>
    <h1>Engine Matches</h1>
    {players?<Match players={players} start={start} reset={()=>setPlayers(null)}/>:<>
      <p>Watch two Stockfish engines play on this device. Choose a full game or a short endgame.</p>
      <form className="arena-card" onSubmit={e=>{e.preventDefault();setPlayers({w:white,b:black});}}>
        <Strength side="White" value={white} change={setWhite}/>
        <Strength side="Black" value={black} change={setBlack}/>
        <label>Starting position<select value={start} onChange={e=>setStart(e.target.value)}>
          {starts.map(([title,fen])=><option key={fen} value={fen}>{title}</option>)}
        </select></label>
        <button>Set up board</button>
      </form>
      <small>Levels are approximate. Faster speeds give the engines less thinking time. These games do not affect your rating.</small>
    </>}
  </section>;
}
