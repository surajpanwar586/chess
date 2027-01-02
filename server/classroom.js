import {Chess} from "chess.js";

export function classroom({meeting=""},until) {
  if(typeof meeting!=="string" || (meeting && !/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(meeting))) return null;
  return {mode:"classroom",until,meeting,coach:crypto.randomUUID(),student:crypto.randomUUID(),
    fen:new Chess().fen(),history:[],revision:0,ended:false};
}

export function classroomResponse(room,{token,action}) {
  const coach=token===room.coach;
  if(!coach && token!==room.student) return null;
  if(action) {
    if(!coach || room.ended || action.revision!==room.revision) return null;
    if(action.type==="move") {
      const board=new Chess(room.fen);
      if(!board.moves().includes(action.san) || room.history.length>=500) return null;
      const move=board.move(action.san,{strict:true});
      room.history.push({fen:room.fen,san:move.san,from:move.from,to:move.to});
      room.fen=board.fen();
    } else if(action.type==="undo" && room.history.length) {
      room.fen=room.history.pop().fen;
    } else if(action.type==="reset") {
      room.history=[];
      room.fen=new Chess().fen();
    } else if(action.type==="end") {
      room.ended=true;
      room.meeting="";
    } else return null;
    room.revision++;
  }
  const last=room.history.at(-1);
  return {state:{mode:room.mode,coach,ended:room.ended,revision:room.revision,until:room.until,
    fen:room.fen,meeting:room.meeting,ply:room.history.length,
    last:last?{from:last.from,to:last.to,san:last.san}:null,
    moves:room.history.slice(-12).map(m=>m.san)},
    ...(coach && !room.ended?{invite:room.student}:{})};
}
