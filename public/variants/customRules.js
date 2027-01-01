// SPDX-License-Identifier: GPL-3.0-or-later
import {parseFen, setupPosition, defaultPosition, makeFen} from "./engine.js";

export const rules = ["standard","kingofthehill","3check","atomic","crazyhouse","antichess","horde","chess"];
const engineRule = rule => rule === "standard" ? "chess" : rule;

function configure(rule, pos) {
  if (rule === "chess") {
    pos.castles.discardColor("white");
    pos.castles.discardColor("black");
  }
  return pos;
}
export function initial(rule) {
  return makeFen(configure(rule, defaultPosition(engineRule(rule))).toSetup());
}

export function loadPosition(rule, fen) {
  if (!rules.includes(rule) || typeof fen !== "string" || fen.length > 512) throw Error("Unsupported setup.");
  const setup = parseFen(fen).unwrap();
  if (rule !== "crazyhouse" && setup.pockets?.size()) throw Error("Reserves require Crazyhouse.");
  if (rule !== "3check" && setup.remainingChecks) throw Error("Check counters require 3-Check.");
  return configure(rule, setupPosition(engineRule(rule),setup).unwrap());
}
