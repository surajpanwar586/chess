// SPDX-License-Identifier: GPL-3.0-or-later
import { defaultPosition, makeSan } from "./engine.js";

import { modes, drawBoard } from "./board.js";
const get = id => document.getElementById(id);
const picker = get("variant");
const dialog = document.querySelector("dialog");
const title = word => word[0].toUpperCase() + word.slice(1);
const roles = ["queen", "rook", "bishop", "knight"];
const history = [];
let position, selected, flipped = false;

function reset() {
  position = defaultPosition(picker.value);
  if (picker.value === "chess") {
    position.castles.discardColor("white");
    position.castles.discardColor("black");
  }
  history.length = 0;
  selected = undefined;
  get("rules").textContent = modes[picker.value][1];
  render();
}

function commit(move) {
  if (position.outcome() || !position.isLegal(move)) return;
  history.push({ position: position.clone(), move, san: makeSan(position, move) });
  position.play(move);
  selected = undefined;
  render();
}

function legalMoves(to, ctx) {
  if (!selected) return [];
  const move = { ...selected, to };
  if (selected.from !== undefined && position.board.pawn.has(selected.from) && (to < 8 || to >= 56)) {
    const options = position.rules === "antichess" ? [...roles, "king"] : roles;
    return options.map(promotion => ({ ...move, promotion })).filter(m => position.isLegal(m, ctx));
  }
  return position.isLegal(move, ctx) ? [move] : [];
}

function choose(square) {
  if (position.outcome()) return;
  const moves = legalMoves(square, position.ctx());
  if (moves.length === 1) return commit(moves[0]);
  if (moves.length) {
    get("choices").replaceChildren(...moves.map(move => {
      const button = document.createElement("button");
      button.textContent = title(move.promotion);
      button.onclick = () => { dialog.close(); commit(move); };
      return button;
    }));
    dialog.showModal();
    return;
  }
  selected = position.board.get(square)?.color === position.turn && selected?.from !== square
    ? { from: square } : undefined;
  render();
}

function render() {
  const ctx = position.ctx();
  const result = position.outcome(ctx);
  const side = title(position.turn);
  get("status").dataset.side = result ? "end" : position.turn;
  get("status").textContent = result
    ? (result.winner ? title(result.winner) + " wins" : "Draw")
    : side + " to move" + (ctx.mustCapture ? " · Capture required" : position.isCheck() ? " · Check" : "");
  const checks = position.remainingChecks;
  get("detail").textContent = checks ? "Checks given · White " + (3-checks.white) + " / Black " + (3-checks.black) : "";
  const last = history.at(-1)?.move;
  drawBoard(get("board"),position,flipped,selected,last,choose,sq => legalMoves(sq,ctx).length > 0);
  const pocket = get("pocket");
  pocket.replaceChildren();
  if (position.pockets && !result) {
    pocket.textContent = side + " reserve";
    for (const role of [...roles, "pawn"]) {
      const count = position.pockets[position.turn][role];
      if (!count) continue;
      const button = document.createElement("button");
      button.textContent = title(role) + " × " + count;
      button.setAttribute("aria-pressed", selected?.role === role);
      button.onclick = () => { selected = selected?.role === role ? undefined : { role }; render(); };
      pocket.append(button);
    }
    if (!pocket.children.length) pocket.append(" · Empty");
  }
  get("undo").disabled = !history.length;
  const moves = get("moves");
  if (moves.dataset.count !== String(history.length)) {
    moves.dataset.count = String(history.length);
    moves.textContent = history.length ? "" : "Tap a piece to begin.";
    for (let i = 0; i < history.length; i += 2) {
      const row = document.createElement("div");
      for (const value of [i/2+1+".", history[i].san, history[i+1]?.san]) {
        if (!value) continue;
        const cell = document.createElement("span");
        cell.textContent = value;
        row.append(cell);
      }
      moves.append(row);
    }
    moves.scrollTop = moves.scrollHeight;
  }
}

for (const [key, [name]] of Object.entries(modes)) picker.add(new Option(name, key));
for (let i = 0; i < 64; i++) get("board").append(document.createElement("button"));
picker.onchange = reset;
get("restart").onclick = reset;
get("flip").onclick = () => { flipped = !flipped; render(); };
get("undo").onclick = () => {
  if (!history.length) return;
  position = history.pop().position;
  selected = undefined;
  render();
};
reset();
