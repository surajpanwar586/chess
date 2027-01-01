import { Chess } from "chess.js";

const side = i => i < 3 ? "white" : "black";
const other = team => team === "white" ? "black" : "white";
const positionKey = fen => fen.split(" ").slice(0,4).join(" ");

export function voteRoom(seconds, until) {
  if (![30,60,300].includes(seconds)) return null;
  const chess=new Chess();
  const fen=chess.fen();
  return {mode:"vote", until, seconds, fen, turn:"white", deadline:null, result:null,
    seats:Array.from({length:6},()=>crypto.randomUUID()),
    invites:[null,...Array.from({length:5},()=>crypto.randomUUID())],
    moves:[], positions:[positionKey(fen)], votes:{}};
}

function tally(room) {
  const counts=new Map();
  for (const san of Object.values(room.votes)) counts.set(san,(counts.get(san)||0)+1);
  return [...counts].sort(([a,x],[b,y])=>y-x || (a<b?-1:a>b?1:0));
}

// Anchor the next turn to the original deadline, even after a late poll.
export function advanceVote(room,now) {
  while (room.deadline && now>=room.deadline && room.deadline<room.until) {
    const top=tally(room)[0];
    const next=other(room.turn);
    if (!top) {
      room.result=next+" wins · no votes";
    } else {
      const chess=new Chess(room.fen);
      chess.move(top[0],{strict:true});
      room.fen=chess.fen();
      room.moves.push({san:top[0],count:top[1]});
      const key=positionKey(room.fen);
      room.positions.push(key);
      if (chess.isCheckmate()) room.result=room.turn+" wins · checkmate";
      else if (chess.isDraw() || room.positions.filter(p=>p===key).length>=3) room.result="Draw";
    }
    room.votes={};
    room.turn=next;
    room.deadline=room.result ? null : room.deadline+room.seconds*1000;
  }
}

export function voteResponse(room,{token,action},now) {
  if (typeof token!=="string") return null;
  const invite=room.invites.indexOf(token);
  const index=invite>0 ? invite : room.seats.indexOf(token);
  if (index<0 || (room.invites[index] && (invite<0 || action))) return null;
  if (invite>0) room.invites[index]=null;
  advanceVote(room,now);
  const team=side(index);
  const white=room.invites.slice(0,3).filter(x=>!x).length;
  const black=room.invites.slice(3).filter(x=>!x).length;
  let rejected=false;
  if (action) {
    if (action.type==="start" && index===0 && black && !room.deadline && !room.result) {
      room.deadline=now+room.seconds*1000;
    } else if (action.type==="vote" && room.deadline && team===room.turn &&
      action.ply===room.moves.length && new Chess(room.fen).moves().includes(action.san)) {
      room.votes[index]=action.san;
    } else rejected=true;
  }
  const state={mode:"vote",team,host:index===0,white,black,turn:room.turn,fen:room.fen,
    now,deadline:room.deadline,until:room.until,result:room.result,seconds:room.seconds,
    moves:room.moves.slice(-12),ply:room.moves.length,choice:room.votes[index]||null,
    totals:team===room.turn?tally(room):[]};
  return {state,rejected,...(invite>0?{token:room.seats[index]}:{}),
    ...(index===0?{invites:room.invites}: {})};
}
