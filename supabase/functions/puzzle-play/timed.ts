import { Chess } from "chess.js";
import { solve } from "./solve.ts";

type State = {
  revision: string; running: boolean; minutes: number | null; remainingMs: number;
  bestThree: number; bestFive: number; score: number; mistakes: number;
  ply: number; changed: boolean;
  position: { id: string; fen: string; moves: string; rating: number } | null;
};

function present(state: State, feedback = "") {
  const { revision, running, minutes, remainingMs, bestThree, bestFive, score, mistakes, position } = state;
  let puzzle = null;
  if (running && position) {
    const board = new Chess(position.fen);
    for (const move of position.moves.split(" ").slice(0, state.ply)) board.move(move);
    puzzle = { id: position.id, rating: position.rating, fen: board.fen(), timed: true };
  }
  return Response.json({ revision, running, minutes, remainingMs, bestThree, bestFive,
    score, mistakes, puzzle, feedback });
}

export async function timed(
  body: { action: string; minutes?: number; revision?: string; move?: string },
  step: (action: string, minutes: number | null, revision: string | null) => Promise<State>,
) {
  const invalid = () => Response.json({ error: "Invalid timed request." }, { status: 400 });
  if (body.action === "timedStatus") return present(await step("status", null, null));
  if (typeof body.revision !== "string" ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(body.revision)) return invalid();
  if (body.action === "timedStart") {
    if (body.minutes !== 3 && body.minutes !== 5) return invalid();
    return present(await step("start", body.minutes, body.revision));
  }
  if (body.action === "timedEnd") return present(await step("end", null, body.revision));
  if (body.action !== "timedMove" || typeof body.move !== "string" ||
      !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(body.move)) return invalid();
  const state = await step("status", null, null);
  if (!state.running || !state.position || state.revision !== body.revision) return present(state);
  const history = state.position.moves.split(" ").slice(0, state.ply);
  const result = solve(state.position, history, body.move);
  if ("error" in result) return invalid();
  const verdict = !result.correct ? "wrong" : result.solved ? "solved" : "correct";
  const updated = await step(verdict, null, state.revision);
  return present(updated, !updated.changed ? "" : verdict === "wrong" ? "Mistake" :
    verdict === "solved" ? "Solved! +1" : "Correct. Continue the line.");
}
