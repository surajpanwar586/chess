import { start, play, view } from "./capture.js";
import { teamRoom, teamResponse } from "./teams.js";
import { customStart, customPlay } from "./custom.js";
import { voteRoom, voteResponse } from "./vote.js";
import { classroom, classroomResponse } from "./classroom.js";

export const lifetime = 24 * 60 * 60 * 1000;
export function respond(room, input) {
  if (!room || room.until <= Date.now()) return null;
  if (input.mode==="classroom" || room.mode==="classroom") {
    return input.mode===room.mode ? classroomResponse(room,input) : null;
  }
  if (input.mode==="vote" && room.mode!=="vote") return null;
  if (room.mode==="vote") return voteResponse(room,input,Date.now());
  if (room.seats) return teamResponse(room, input);
  const { game } = room;
  if (game.mode === "custom") {
    const joining = room.invite && input.token === room.invite;
    if (joining && input.action) return null;
    const side = input.token === room.white ? "white" : joining || input.token === room.black ? "black" : null;
    if (!side) return null;
    if (joining) room.invite = null;
    if (input.action && (room.invite || !customPlay(game,side,input.action))) return null;
    const state = {...game,side,ready:!room.invite};
    if (joining) return {token:room.black,state};
    return {state,invite:side==="white" ? room.invite : null};
  }
  if (input.token === room.invite && room.invite) {
    room.invite = null;
    return { token: room.black, state: view(game, "black") };
  }
  const side = input.token === room.white ? "white" : input.token === room.black ? "black" : null;
  if (!side) return null;
  const seat = room.shared ? game.turn : side;
  if (input.action && !play(game, seat, input.action)) return null;
  return { state: view(game, room.shared ? game.turn : side) };
}

export function create(input) {
  if (input.mode==="classroom") return classroom(input,Date.now()+lifetime);
  if (input.mode==="vote") return voteRoom(input.seconds,Date.now()+lifetime);
  if (input.mode === "four" || input.mode === "bughouse") return teamRoom(input.mode, Date.now() + lifetime);
  if (!["duck","fog","custom"].includes(input.mode)) return null;
  const game = input.mode==="custom" ? customStart(input) : start(input.mode);
  if (!game) return null;
  const shared = input.mode === "duck" && input.shared === true;
  return {
    game, until: Date.now() + lifetime, shared,
    white: crypto.randomUUID(), black: crypto.randomUUID(),
    invite: shared ? null : crypto.randomUUID(),
  };
}

export function opened(room, id) {
  if (room.mode==="classroom") return {id,token:room.coach,...classroomResponse(room,{token:room.coach})};
  if (room.seats) return { id, token: room.seats[0], ...respond(room, {token:room.seats[0]}) };
  return {id, token: room.white, invite: room.invite, ...respond(room, {token: room.white})};
}
export function reply(data) {
  return Response.json(data, {status: data ? 200 : 400, headers: {"Cache-Control": "no-store"}});
}
