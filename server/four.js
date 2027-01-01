// Opposite seats are partners. Local (file, rank) always faces the center.
function index(seat, x, y) {
  if (x < 0 || x >= 14 || y < 0 || y >= 14 ||
      ((x < 3 || x > 10) && (y < 3 || y > 10))) return -1;
  for (let i=0; i<seat; i++) [x,y] = [y,13-x];
  return x + 14*y;
}

export function fourStart() {
  const board = Array.from({length:196}, (_, i) => index(0,i%14,Math.floor(i/14)) < 0 ? null : "");
  for (let seat=0; seat<4; seat++) {
    for (let file=3; file<=10; file++) {
      board[index(seat,file,0)] = seat + "rnbqkbnr"[file-3];
      board[index(seat,file,1)] = seat + "p";
    }
  }
  return {board, turn:0, revision:0};
}

const lines = [[1,0],[-1,0],[0,1],[0,-1]];
const diagonals = [[1,1],[1,-1],[-1,1],[-1,-1]];
const jumps = [[1,2],[1,-2],[-1,2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1]];

export function fourMoves({board,turn}) {
  const moves = [];
  const enemy = i => board[i] && Number(board[i][0])%2 !== turn%2;
  for (let y=0; y<14; y++) for (let x=0; x<14; x++) {
    const from = index(turn,x,y);
    if (board[from]?.[0] !== String(turn)) continue;
    const role = board[from][1];
    if (role === "p") {
      const next = index(turn,x,y+1);
      if (board[next] === "") {
        moves.push({from,to:next,promote:y===6});
        const two = index(turn,x,y+2);
        if (y===1 && board[two]==="") moves.push({from,to:two});
      }
      for (const dx of [-1,1]) {
        const to = index(turn,x+dx,y+1);
        if (enemy(to)) moves.push({from,to,promote:y===6});
      }
      continue;
    }
    const steps = role==="n" ? jumps : role==="b" ? diagonals : role==="r" ? lines : [...lines,...diagonals];
    for (const [dx,dy] of steps) {
      for (let d=1; d<14; d++) {
        const to = index(turn,x+d*dx,y+d*dy);
        if (to<0 || (board[to] && !enemy(to))) break;
        moves.push({from,to});
        if (board[to] || role==="n" || role==="k") break;
      }
    }
  }
  return moves;
}

export function fourPlay(game, move) {
  const {board,turn} = game;
  const win = board[move.to][1] === "k";
  board[move.to] = move.promote ? turn+"q" : board[move.from];
  board[move.from] = "";
  game.revision++;
  game.turn = (turn+1)%4;
  return win ? turn%2 : fourMoves(game).length ? null : -1;
}
