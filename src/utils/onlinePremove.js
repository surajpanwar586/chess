// Store a premove until the opponent moves.
export function queuePremove(
  game, chess, color, from, to, promotion
) {
  if (
    game.status !== "active" ||
    chess.turn() === color ||
    !/^[a-h][1-8]$/.test(from) ||
    !/^[a-h][1-8]$/.test(to) ||
    from === to
  ) return null;

  const piece = chess.get(from);

  if (piece?.color !== color) return null;

  const dx = Math.abs(
    to.charCodeAt(0) - from.charCodeAt(0)
  );

  const dy = Number(to[1]) - Number(from[1]);
  const vertical = Math.abs(dy);
  const straight = !dx || !dy;
  const diagonal = dx === vertical;

  const forward = color === "w" ? dy : -dy;

  const start =
    from[1] === (color === "w" ? "2" : "7");

  const castle =
    from === (color === "w" ? "e1" : "e8") &&
    dx === 2 &&
    !dy;

  const possible = {
    p:
      (forward === 1 && dx <= 1) ||
      (start && forward === 2 && !dx),
    n: dx * vertical === 2,
    b: diagonal,
    r: straight,
    q: straight || diagonal,
    k: Math.max(dx, vertical) === 1 || castle,
  };

  if (!possible[piece.type]) return null;

  const promotes =
    piece.type === "p" &&
    to[1] === (color === "w" ? "8" : "1");

  if (
    promotes &&
    !["q", "r", "b", "n"].includes(promotion)
  ) return null;

  return {
    gameId: game.id,
    ply: game.move_number,
    color,
    from,
    to,
    promotion: promotes ? promotion : undefined,
  };
}

// Validate the premove against the confirmed position.
export function resolvePremove(
  queued, game, chess, color
) {
  if (
    !queued ||
    game.status !== "active" ||
    queued.gameId !== game.id ||
    queued.color !== color
  ) return null;

  if (
    game.move_number === queued.ply &&
    chess.turn() !== color
  ) return "waiting";

  if (
    game.move_number !== queued.ply + 1 ||
    chess.turn() !== color
  ) return null;

  const legal = chess.moves({
    square: queued.from,
    verbose: true,
  });

  return legal.find(
    move =>
      move.to === queued.to &&
      move.promotion === queued.promotion
  ) ?? null;
}