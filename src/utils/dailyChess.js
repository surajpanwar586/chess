export function dailyLabel(days) {
  return days + (days === 1 ? " day" : " days") + " per move";
}

export function dailyTurn(game, userId) {
  const white = game.move_number % 2 === 0;
  const mine = (white ? game.white_id : game.black_id) === userId;
  return (mine ? "Your turn" : "Opponent’s turn") + (white ? " · White" : " · Black");
}
