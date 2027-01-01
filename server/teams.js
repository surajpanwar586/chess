import { fourStart, fourMoves, fourPlay } from "./four.js";
import { bugStart, bugView, bugMoves, bugPlay } from "./bughouse.js";

export function teamRoom(mode,until) {
  return {
    mode, until, winner:null, version:0,
    seats:[crypto.randomUUID(),null,null,null],
    invites:[null,crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()],
    games:mode==="four" ? [fourStart()] : [bugStart(),bugStart()],
  };
}

export function teamResponse(room, {token, action}) {
  if (typeof token !== "string" || !token) return null;
  const joining = room.invites.indexOf(token);
  if (joining>0 && !action) {
    room.invites[joining] = null;
    room.seats[joining] = crypto.randomUUID();
    token = room.seats[joining];
    room.version++;
  }
  const seat = room.seats.indexOf(token);
  if (seat<0) return null;
  const bug = room.mode==="bughouse";
  const number = bug ? seat>>1 : 0;
  const game = room.games[number];
  const ready = room.seats.every(Boolean);
  const current = () => bug ? bugView(game,number).turn : game.turn;
  const legal = () => !ready || room.winner!==null || current()!==seat ? []
    : bug ? bugMoves(game) : fourMoves(game);
  if (action) {
    if (action.revision !== game.revision) return null;
    const move = legal().find(m => m.from===action.from && m.to===action.to);
    if (!move) return null;
    const outcome = bug ? bugPlay(room.games,number,move,action.promotion) : fourPlay(game,move);
    if (outcome===false) return null;
    room.winner = outcome;
    room.version++;
  }
  const state = {
    mode:room.mode, seat, number, version:room.version, ready,
    joined:room.seats.map(Boolean), winner:room.winner, legal:legal(),
    games:bug ? room.games.map(bugView) : room.games,
  };
  if (!seat) state.invites = room.invites;
  return joining>0 ? {token,state} : {state};
}
