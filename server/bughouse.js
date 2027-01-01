import { defaultPosition, makeFen, parseFen, setupPosition, roleToChar } from "../public/variants/engine.js";

const roles = ["pawn","knight","bishop","rook","queen"];
const encode = pos => makeFen(pos.toSetup());
const decode = game => setupPosition("crazyhouse",parseFen(game.fen).unwrap()).unwrap();
export const bugStart = () => ({fen:encode(defaultPosition("crazyhouse")), revision:0});

export function bugView(game, number) {
  const pos = decode(game);
  const turn = 2*number + Number(pos.turn==="black");
  const board = Array.from({length:64},(_,i) => {
    const p = pos.board.get(i);
    return p ? String(2*number + Number(p.color==="black")) + roleToChar(p.role) : "";
  });
  const reserves = ["white","black"].map(color =>
    Object.fromEntries(roles.map(role => [role,pos.pockets[color][role]])));
  return {board, turn, reserves, check:pos.isCheck(), revision:game.revision};
}

export function bugMoves(game) {
  const pos = decode(game), ctx = pos.ctx(), moves = [];
  for (const from of pos.board[pos.turn]) {
    for (let to of pos.dests(from,ctx)) {
      if (pos.board.king.has(from) && pos.board[pos.turn].has(to)) to = from + Math.sign(to-from)*2;
      moves.push({from,to,promote:pos.board.pawn.has(from) && (to<8 || to>=56)});
    }
  }
  for (const role of roles) {
    if (!pos.pockets[pos.turn][role]) continue;
    for (const to of pos.dropDests(ctx)) {
      if (pos.isLegal({role,to},ctx)) moves.push({from:role,to});
    }
  }
  return moves;
}

export function bugPlay(games, number, move, promotion) {
  const pos = decode(games[number]);
  const {from,to,promote} = move;
  const action = typeof from === "string" ? {role:from,to} : {from,to};
  if (promote) {
    if (!roles.slice(1).includes(promotion)) return false;
    action.promotion = promotion;
  }
  if (!pos.isLegal(action)) return false;
  const side = pos.turn;
  const before = {...pos.pockets[side]};
  pos.play(action);
  // Crazyhouse credits the capturer, including en passant and promoted pawns.
  // Redirect that credit to the partner on the other board.
  for (const role of roles) {
    if (pos.pockets[side][role] > before[role]) {
      pos.pockets[side][role]--;
      const other = games[1-number], partner = decode(other);
      partner.pockets[pos.turn][role]++;
      other.fen = encode(partner);
    }
  }
  games[number].fen = encode(pos);
  games[number].revision++;
  if (pos.isCheckmate()) return number ^ Number(side==="black");
  return pos.isStalemate() ? -1 : null;
}
