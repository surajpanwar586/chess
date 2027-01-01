import {makeFen,makeSan} from "../public/variants/engine.js";
import {loadPosition} from "../public/variants/customRules.js";

export function customStart({rule,fen}) {
  try {
    const pos = loadPosition(rule,fen);
    if (pos.outcome()) return null;
    return {mode:"custom",rule,fen:makeFen(pos.toSetup()),turn:pos.turn,revision:0,winner:null,last:""};
  } catch { return null; }
}

const square = n => Number.isInteger(n) && n>=0 && n<64;
const pieces = ["knight","bishop","rook","queen"];
export function customPlay(game,side,action) {
  if (game.winner || game.turn!==side || game.revision!==action.revision) return false;
  const {from,to,role,promotion} = action;
  if (!square(to)) return false;
  const pos = loadPosition(game.rule,game.fen);
  let move;
  if (role!==undefined) {
    if (from!==undefined || promotion!==undefined || ![...pieces,"pawn"].includes(role)) return false;
    move={role,to};
  } else {
    if (!square(from) || pos.board.get(from)?.color!==side) return false;
    if (promotion!==undefined && ![...pieces,"king"].includes(promotion)) return false;
    move={from,to,promotion};
  }
  if (!pos.isLegal(move)) return false;
  const last = makeSan(pos,move);
  pos.play(move);
  const result = pos.outcome();
  Object.assign(game,{
    fen:makeFen(pos.toSetup()),turn:pos.turn,revision:game.revision+1,
    winner:result ? result.winner || "draw" : null,last,move,
  });
  return true;
}
