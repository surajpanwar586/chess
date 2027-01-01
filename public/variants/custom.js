// SPDX-License-Identifier: GPL-3.0-or-later
import {parseFen,makeFen,roleToChar} from "./engine.js";
import {initial,loadPosition} from "./customRules.js";
import {modes,drawBoard} from "./board.js";

const el = id => document.getElementById(id);
const cap = s => s[0].toUpperCase()+s.slice(1);
const choices = {standard:["Standard Chess","Checkmate your opponent."],...modes};
const picker=el("rule"), fen=el("fen");
const roles=["queen","rook","bishop","knight"];
let draft, brush, state, auth, selected, flipped=false, busy=false;
for (const [key,[name]] of Object.entries(choices)) picker.add(new Option(name,key));
for (let i=0;i<64;i++) el("board").append(document.createElement("button"));

function paint() {
  fen.value=makeFen(draft);
  el("turn").value=draft.turn;
  el("rules").textContent=choices[picker.value][1];
  el("error").textContent="";
  drawBoard(el("board"),{...draft,rules:picker.value},false,null,null,square=>{
    if (brush) draft.board.set(square,brush);
    else draft.board.take(square);
    draft.castlingRights=draft.castlingRights.diff(draft.castlingRights);
    draft.epSquare=undefined;
    paint();
  },()=>false);
}
function load(text) {
  try {
    const parsed=parseFen(text.trim()).unwrap();
    draft=parsed;
    paint();
    return true;
  } catch {
    el("error").textContent="Invalid FEN. Enter a board with eight ranks and a valid turn.";
    return false;
  }
}
function tool(button,piece) {
  brush=piece;
  for (const item of document.querySelectorAll("#pieces button,#erase")) item.setAttribute("aria-pressed",item===button);
}
for (const color of ["white","black"]) {
  for (const role of ["king",...roles,"pawn"]) {
    const button=document.createElement("button");
    button.setAttribute("aria-label","Place "+color+" "+role);
    const image=new Image();
    image.alt="";
    image.src="/pieces/cburnett/"+color[0]+roleToChar(role).toUpperCase()+".svg";
    button.append(image);
    button.onclick=()=>tool(button,{color,role});
    el("pieces").append(button);
  }
}
el("erase").onclick=()=>tool(el("erase"),undefined);
el("pieces").firstChild.click();
el("turn").onchange=()=>{draft.turn=el("turn").value; draft.epSquare=undefined; paint();};
el("clear").onclick=()=>load("8/8/8/8/8/8/8/8 "+draft.turn[0]+" - - 0 1");
el("reset").onclick=()=>load(initial(picker.value));
el("load").onclick=()=>load(fen.value);
let previous="standard";
picker.onchange=()=>{
  const untouched=fen.value===initial(previous);
  previous=picker.value;
  if (untouched) load(initial(previous));
  else if (load(fen.value)) {
    if (previous!=="3check") draft.remainingChecks=undefined;
    if (previous!=="crazyhouse") draft.pockets=undefined;
    paint();
  }
};

function render() {
  const {rule,side,turn,winner,ready,last,move}=state;
  picker.value=rule;
  picker.disabled=true;
  el("seat").textContent="You play "+cap(side);
  el("rules").textContent=choices[rule][1];
  el("setup").hidden=el("tools").hidden=true;
  el("play").hidden=false;
  el("share").hidden=ready || side!=="white";
  const setup=parseFen(state.fen).unwrap();
  // A captured king or an empty army may no longer be a valid starting position.
  const pos=winner ? {...setup,rules:rule} : loadPosition(rule,state.fen);
  const active=ready && !winner && side===turn;
  const ctx=winner ? null : pos.ctx();
  el("status").textContent=winner ? winner==="draw" ? "Draw" : cap(winner)+" wins"
    : !ready ? "Waiting for Black" : (active ? "Your turn" : cap(turn)+" to move")
      + (ctx.mustCapture ? " · Capture required" : pos.isCheck() ? " · Check" : "");
  const checks=pos.remainingChecks;
  el("detail").textContent=[last,checks && "Checks given · White "+(3-checks.white)+" / Black "+(3-checks.black)].filter(Boolean).join(" · ");
  function options(to) {
    if (!active || !selected) return [];
    const candidate={...selected,to};
    if (selected.from!==undefined && pos.board.pawn.has(selected.from) && (to<8 || to>=56)) {
      const allowed=rule==="antichess" ? [...roles,"king"] : roles;
      return allowed.map(promotion=>({...candidate,promotion})).filter(m=>pos.isLegal(m,ctx));
    }
    return pos.isLegal(candidate,ctx) ? [candidate] : [];
  }
  function choose(square) {
    if (!active || busy) return;
    const moves=options(square);
    if (moves.length===1) return send(moves[0]);
    if (moves.length) {
      const dialog=document.querySelector("dialog");
      el("choices").replaceChildren(...moves.map(m=>{
        const button=document.createElement("button");
        button.textContent=cap(m.promotion);
        button.onclick=()=>{dialog.close();send(m);};
        return button;
      }));
      dialog.showModal();
      return;
    }
    selected=pos.board.get(square)?.color===side && selected?.from!==square ? {from:square} : undefined;
    render();
  }
  drawBoard(el("board"),pos,flipped,selected,move,choose,sq=>options(sq).length>0);
  el("pocket").replaceChildren();
  if (pos.pockets && !winner) {
    el("pocket").textContent="Your reserve";
    for (const role of [...roles,"pawn"]) {
      const count=pos.pockets[side][role];
      if (!count) continue;
      const button=document.createElement("button");
      button.textContent=cap(role)+" × "+count;
      button.disabled=!active;
      button.setAttribute("aria-pressed",selected?.role===role);
      button.onclick=()=>{ selected=selected?.role===role ? undefined : {role}; render(); };
      el("pocket").append(button);
    }
    if (!el("pocket").children.length) el("pocket").append(" · Empty");
  }
}

function send(move) {
  return update({...auth,action:{...move,revision:state.revision}});
}
async function update(input) {
  if (busy) return;
  busy=true;
  try {
    const response=await fetch("/api/variant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input),cache:"no-store"});
    if (!response.ok) throw Error("Game unavailable. Check the invitation or starting position.");
    const result=await response.json();
    if (result.state.mode!=="custom") throw Error("Open the original game link.");
    if (!auth) {
      auth={id:result.id || input.id,token:result.token || input.token};
      sessionStorage.setItem("custom-"+auth.id,auth.token);
      history.replaceState(null,"",location.pathname+"#"+auth.id);
      flipped=result.state.side==="black";
      if (result.invite) el("link").value=location.href+"."+result.invite;
    }
    el("error").textContent="";
    if (state?.revision!==result.state.revision || state?.ready!==result.state.ready) {
      state=result.state;
      selected=undefined;
      render();
    }
  } catch (error) { el("error").textContent=error.message; }
  finally {busy=false;}
}
el("invite").onclick=()=>{
  if (!load(fen.value)) return;
  try {
    const pos=loadPosition(picker.value,fen.value);
    if (pos.outcome()) {
      el("error").textContent="This position is already finished. Change the setup before inviting a friend.";
      return;
    }
    update({mode:"custom",rule:picker.value,fen:fen.value});
  } catch { el("error").textContent="This position is invalid for the selected rules. Check the kings, pawns and side to move."; }
};
el("flip").onclick=()=>{flipped=!flipped;render();};
el("copy").onclick=async()=>{
  try { await navigator.clipboard.writeText(el("link").value); el("copy").textContent="Copied"; }
  catch { el("link").select(); }
};
const [id,invite]=location.hash.slice(1).split(".");
load(initial("standard"));
const imported=new URLSearchParams(location.search).get("fen");
if (imported) load(imported);
if (id) {
  const token=invite || sessionStorage.getItem("custom-"+id);
  if (token) await update({id,token});
  else el("error").textContent="Open your original tab or use a fresh invitation.";
}
setInterval(()=>{
  if (auth && !state?.winner && !document.hidden) update(auth);
},2000);
