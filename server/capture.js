// Board index 0 is a1. Both games end on king capture and have no check.
export function start(mode) {
  return {
    mode, turn: "white", revision: 0, duck: -1, placing: false, ep: -1,
    rights: [0, 7, 56, 63], winner: null, last: "",
    board: [..."RNBQKBNRPPPPPPPP", ...Array(32).fill(""), ..."pppppppprnbqkbnr"],
  };
}

const color = piece => !piece ? null : piece === piece.toUpperCase() ? "white" : "black";
const opponent = side => side === "white" ? "black" : "white";
const square = i => "abcdefgh"[i % 8] + (1 + (i >> 3));
const straight = [[0,1],[0,-1],[1,0],[-1,0]];
const diagonal = [[1,1],[1,-1],[-1,1],[-1,-1]];
const jumps = [[1,2],[1,-2],[-1,2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1]];

function moves(game, side) {
  const { board, duck, rights } = game;
  const empty = i => board[i] === "" && duck !== i;
  const result = [];
  board.forEach((piece, from) => {
    if (color(piece) !== side) return;
    const role = piece.toLowerCase();
    const file = from % 8, rank = from >> 3;
    const forward = side === "white" ? 8 : -8;
    const home = side === "white" ? 4 : 60;
    if (role === "p") {
      const next = from + forward;
      const pawn = to => result.push({from, to, promote: to < 8 || to >= 56});
      if (empty(next)) {
        pawn(next);
        if (rank === (forward > 0 ? 1 : 6) && empty(next + forward)) pawn(next + forward);
      }
      for (const to of [next - 1, next + 1]) {
        if (Math.abs(to % 8 - file) !== 1 || to === duck) continue;
        if (color(board[to]) === opponent(side)) pawn(to);
        else if (side === game.turn && to === game.ep) result.push({from, to, capture: to - forward});
      }
      return;
    }
    if (role === "k" && from === home) {
      for (const dir of [-1, 1]) {
        const rook = home + (dir < 0 ? -4 : 3);
        if (rights.includes(rook) && empty(home + dir) && empty(home + 2*dir)
          && (dir > 0 || empty(home - 3))) result.push({from, to: home + 2*dir, rook});
      }
    }
    const steps = role === "n" ? jumps : role === "b" ? diagonal : role === "r" ? straight : [...straight, ...diagonal];
    for (const [dx, dy] of steps) {
      for (let x=file+dx, y=rank+dy; x>=0 && x<8 && y>=0 && y<8; x+=dx, y+=dy) {
        const to = 8*y+x;
        if (to === duck || color(board[to]) === side) break;
        result.push({from, to});
        if (board[to] || role === "k" || role === "n") break;
      }
    }
  });
  return result;
}

export function view(game, side) {
  const fog = game.mode === "fog";
  const options = moves(game, side);
  const visible = new Set(options.flatMap(m => [m.to, m.capture]));
  const board = game.board.map((p,i) => !fog || color(p) === side || visible.has(i) ? p : null);
  const active = !game.winner && side === game.turn;
  return {
    board, side, mode: game.mode, turn: game.turn, revision: game.revision,
    winner: game.winner, duck: game.duck, placing: game.placing,
    last: fog ? "" : game.last,
    legal: !active ? [] : game.placing
      ? board.flatMap((p,to) => !p && to !== game.duck ? [{to}] : [])
      : options.map(({from,to,promote}) => ({from,to,promote})),
  };
}

export function play(game, side, action) {
  if (game.winner || side !== game.turn || action.revision !== game.revision) return false;
  const {board} = game;
  const {from,to,promotion} = action;
  if (game.placing) {
    if (!Number.isInteger(to) || board[to] !== "" || to === game.duck) return false;
    game.duck = to;
    game.placing = false;
    game.last += " · Duck " + square(to);
  } else {
    const move = moves(game, side).find(m => m.from === from && m.to === to);
    if (!move || (move.promote ? !["q","r","n","b"].includes(promotion) : promotion !== undefined)) return false;
    const piece = board[from], role = piece.toLowerCase();
    if (board[to].toLowerCase() === "k") game.winner = side;
    game.rights = game.rights.filter(i => i !== to && i !== from && !(role === "k" && (i < 8) === (side === "white")));
    game.ep = role === "p" && Math.abs(to-from) === 16 ? (from+to)/2 : -1;
    board[from] = "";
    board[to] = move.promote ? (side === "white" ? promotion.toUpperCase() : promotion) : piece;
    if (move.capture !== undefined) board[move.capture] = "";
    if (move.rook !== undefined) {
      board[(from+to)/2] = board[move.rook];
      board[move.rook] = "";
    }
    game.last = square(from) + "–" + square(to);
    game.placing = game.mode === "duck" && !game.winner;
  }
  game.revision++;
  if (!game.placing && !game.winner) {
    game.turn = opponent(side);
    if (!moves(game,game.turn).length) game.winner = "draw";
  }
  return true;
}
