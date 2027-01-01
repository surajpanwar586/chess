// SPDX-License-Identifier: GPL-3.0-or-later
import { makeSquare, roleToChar } from "./engine.js";
export const modes = {
  kingofthehill: ["King of the Hill", "Move your king safely onto a gold square in the center, or checkmate your opponent."],
  "3check": ["3-Check", "Give three checks or checkmate your opponent."],
  atomic: ["Atomic", "Explode the enemy king or give checkmate. Captures destroy both pieces and neighboring non-pawns. Your own king must survive."],
  crazyhouse: ["Crazyhouse", "Checkmate your opponent. Captures add pieces to your reserve. On your turn, select a reserve piece and tap an empty square to drop it."],
  antichess: ["Giveaway", "Lose all your pieces or run out of legal moves. Captures are compulsory. Kings are ordinary pieces."],
  horde: ["Horde", "White wins by checkmating Black. Black wins by eliminating every white piece."],
  chess: ["No Castling", "Checkmate your opponent using standard moves. Neither side can castle."],
};

export function drawBoard(board,position,flipped,selected,last,choose,legal) {
  for (const [index, button] of Array.from(board.children).entries()) {
    const square = flipped ? index ^ 7 : index ^ 56;
    const name = makeSquare(square);
    const piece = position.board.get(square);
    button.dataset.square = name;
    button.setAttribute("aria-label", name + (piece ? " " + piece.color + " " + piece.role : ""));
    button.setAttribute("aria-pressed", selected?.from === square);
    button.className = (square + (square >> 3)) % 2 ? "" : "dark";
    button.classList.toggle("hill", position.rules === "kingofthehill" && [27,28,35,36].includes(square));
    button.classList.toggle("last", last?.to === square || last?.from === square);
    button.classList.toggle("legal", legal(square));
    button.replaceChildren();
    if (piece) {
      const img = new Image();
      img.alt = "";
      img.src = "/pieces/cburnett/" + piece.color[0] + roleToChar(piece.role).toUpperCase() + ".svg";
      button.append(img);
    }
    button.onclick = () => choose(square);
  }
}
