export const squares = Array.from({ length: 64 }, (_, i) =>
  "abcdefgh"[i % 8] + (8 - Math.floor(i / 8)));

export function startPosition(line) {
  return Object.fromEntries(line.split(" ").map(token =>
    [token.slice(1), { type: token[0], used: 0 }]));
}

export function canCapture(board, from, to) {
  const piece = board[from];
  if (!piece || piece.used >= 2 || from === to || !board[to] || board[to].type === "K") return false;
  const dx = to.charCodeAt(0) - from.charCodeAt(0);
  const dy = Number(to[1]) - Number(from[1]);
  const x = Math.abs(dx), y = Math.abs(dy);
  switch (piece.type) {
    case "K": return Math.max(x, y) === 1;
    case "N": return x * y === 2;
    case "P": return x === 1 && dy === 1;
    case "B": if (x !== y) return false; break;
    case "R": if (x && y) return false; break;
    case "Q": if (x && y && x !== y) return false; break;
    default: return false;
  }
  for (let n = 1; n < Math.max(x, y); n++) {
    const file = String.fromCharCode(from.charCodeAt(0) + Math.sign(dx) * n);
    if (board[file + (Number(from[1]) + Math.sign(dy) * n)]) return false;
  }
  return true;
}

export function capture(board, from, to) {
  if (!canCapture(board, from, to)) return null;
  const next = { ...board, [to]: { type: board[from].type, used: board[from].used + 1 } };
  delete next[from];
  return next;
}

export function targets(board, from) {
  return Object.keys(board).filter(to => canCapture(board, from, to));
}

export const soloLevels = [
  "Bg5 Qc5 Rc6",
  "Kg5 Qg6 Rb6",
  "Pa7 Nb4 Rg2 Ba2",
  "Kg5 Rh4 Qf5 Bh7",
  "Qb4 Ng4 Bc3 Rb5",
  "Kb2 Re6 Be3 Rc4 Bb3",
  "Na3 Re2 Ne4 Qf7 Ne7",
  "Ka4 Bb5 Qf5 Ra2 Na6",
  "Rb2 Ne5 Bf2 Qe4 Rc4 Bc2",
  "Kf5 Bc5 Pd6 Rh5 Be3 Be6",
  "Bh2 Qb3 Nf3 Nf4 Pd7 Pd2 Qg5",
  "Kc5 Bg4 Rb6 Bg6 Nc7 Qc4 Rg7"
];

