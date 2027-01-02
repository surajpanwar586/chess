import {StockfishEngine} from "./stockfishEngine.js";
import {practiceSearch,recordVariation,choosePracticeMove} from "./practiceMoves.js";

export function matchResult(game) {
  if(game.isCheckmate()) return game.turn()==="w"?"Black wins by checkmate":"White wins by checkmate";
  if(game.isStalemate()) return "Draw by stalemate";
  if(game.isThreefoldRepetition()) return "Draw by threefold repetition";
  if(game.isInsufficientMaterial()) return "Draw by insufficient material";
  if(game.isDrawByFiftyMoves()) return "Draw by the fifty-move rule";
  return "";
}

export function runMatch({game,players,pace,onMove,onError}) {
  const engines={};
  let disposed=false, timeout, next, search, variations;
  function dispose() {
    if(disposed) return;
    disposed=true;
    clearTimeout(timeout);
    clearTimeout(next);
    for(const engine of Object.values(engines)) engine.destroy();
  }
  function fail() {
    if(disposed) return;
    dispose();
    onError();
  }
  function think() {
    if(disposed) return;
    const side=game.turn();
    search=practiceSearch(players[side].rating);
    if(search.time) search.time=Math.min(search.time,pace.current);
    variations={depth:0,moves:new Map()};
    timeout=setTimeout(fail,20000);
    if(!engines[side].playOpponent(game.fen(),search)) fail();
  }
  function receive(side,message) {
    if(disposed) return;
    if(message==="readyok" && engines.w?.ready && engines.b?.ready && !search) {
      clearTimeout(timeout);
      think();
      return;
    }
    if(!search || side!==game.turn()) return;
    if(search.lines && message.startsWith("info depth")) recordVariation(variations,message);
    if(!message.startsWith("bestmove")) return;
    clearTimeout(timeout);
    const uci=choosePracticeMove(search,variations,message.split(/\s+/)[1]);
    const move=game.moves({verbose:true}).find(m=>m.lan===uci);
    if(!move) return fail();
    const delay=Math.max(0,pace.current-(search.time||0));
    next=setTimeout(()=>{
      if(disposed) return;
      game.move(move);
      const result=matchResult(game);
      onMove(move,result);
      if(result) dispose();
      else think();
    },delay);
  }
  try {
    timeout=setTimeout(fail,25000);
    for(const side of ["w","b"]) {
      const engine=new StockfishEngine();
      engines[side]=engine;
      engine.worker.addEventListener("error",fail);
      engine.subscribe(message=>receive(side,message));
    }
  } catch { fail(); }
  return dispose;
}
