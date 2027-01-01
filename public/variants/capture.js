const el = id => document.getElementById(id);
const mode = new URLSearchParams(location.search).get("mode") === "fog" ? "fog" : "duck";
const fog = mode === "fog";
const base = location.pathname + "?mode=" + mode;
const roles = {p:"pawn",r:"rook",n:"knight",b:"bishop",q:"queen",k:"king"};
const cap = word => word[0].toUpperCase() + word.slice(1);
let state, selected, flipped, busy, shared, credentials;
el("name").textContent = fog ? "Fog of War" : "Duck Chess";
el("intro").textContent = fog ? "Play on separate devices. You play White." : "Play both sides here or invite Black.";
el("rule").textContent = fog
  ? "Dark squares are hidden. You see your own pieces and the squares you can move to. Your opponent has a different view."
  : "After moving a piece, put the duck on a different empty square. It blocks both players and cannot be captured. Knights can jump over it.";
el("shared").hidden = fog;

async function request(body) {
  const response = await fetch("/api/variant", {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body), cache:"no-store",
  });
  if (!response.ok) throw new Error("Game unavailable. Check the invitation or start a new game.");
  return response.json();
}

async function connect(input) {
  if (busy) return;
  busy = true;
  try {
    const result = await request(input);
    credentials = {id:result.id || input.id, token:result.token || input.token};
    shared = Boolean(input.shared);
    state = result.state;
    flipped = state.side === "black";
    const key = credentials.id;
    const invite = result.invite || input.invite;
    sessionStorage.setItem(key, JSON.stringify({...credentials,shared,invite}));
    history.replaceState(null,"",base + "#" + key);
    el("setup").hidden = true;
    el("board").hidden = el("actions").hidden = false;
    if (invite) {
      el("share").value = location.origin + base + "#" + key + "." + invite;
      el("invite").hidden = false;
    }
    render();
  } catch (error) { el("message").textContent = error.message; }
  finally { busy = false; }
}

async function sync(action) {
  if (busy || !state) return;
  busy = true;
  try {
    const result = await request({...credentials,action});
    if (result.state.revision !== state.revision) {
      state = result.state;
      selected = undefined;
      render();
    }
    el("message").textContent = state.last;
  } catch {
    el("message").textContent = "Could not sync. Retrying…";
  } finally { busy = false; }
}

function choose(to) {
  if (busy || state.winner || state.turn !== state.side) return;
  const move = state.legal.find(m => m.from === selected && m.to === to);
  if (!move) {
    selected = selected !== to && state.legal.some(m => m.from === to) ? to : undefined;
    render();
    return;
  }
  const action = {from:selected, to, revision:state.revision};
  if (!move.promote) return sync(action);
  const dialog = document.querySelector("dialog");
  el("choices").replaceChildren(...["q","r","b","n"].map(promotion => {
    const button = document.createElement("button");
    button.textContent = cap(roles[promotion]);
    button.onclick = () => { dialog.close(); sync({...action,promotion}); };
    return button;
  }));
  dialog.showModal();
}

function render() {
  el("seat").textContent = shared ? "Same device" : "You play " + cap(state.side);
  el("status").textContent = state.winner
    ? state.winner === "draw" ? "Draw" : cap(state.winner) + " wins"
    : cap(state.turn) + (state.placing ? " · Place the duck" : " to move");
  el("message").textContent = state.last;
  if (state.revision >= (fog ? 2 : 3)) el("invite").hidden = true;
  for (const [index, button] of Array.from(el("board").children).entries()) {
    const i = flipped ? index ^ 7 : index ^ 56;
    const piece = state.board[i];
    const name = "abcdefgh"[i%8] + ((i>>3)+1);
    const duck = i === state.duck;
    button.dataset.square = name;
    button.className = piece === null ? "fog" : duck ? "duck" : (i+(i>>3))%2 ? "" : "dark";
    button.classList.toggle("target",state.legal.some(m => m.from === selected && m.to === i));
    button.setAttribute("aria-pressed",selected === i);
    button.textContent = duck ? "🦆" : "";
    let label = piece === null ? "hidden" : duck ? "duck" : "empty";
    if (piece) {
      const side = piece === piece.toLowerCase() ? "black" : "white";
      const img = new Image();
      img.alt = "";
      img.src = "/pieces/cburnett/" + side[0] + piece.toUpperCase() + ".svg";
      button.append(img);
      label = side + " " + roles[piece.toLowerCase()];
    }
    button.setAttribute("aria-label",name + " " + label);
    button.onclick = () => choose(i);
  }
}
for (let i=0;i<64;i++) el("board").append(document.createElement("button"));
el("private").onclick = () => connect({mode});
el("shared").onclick = () => connect({mode,shared:true});
el("new").onclick = () => location.assign(base);
el("flip").onclick = () => { flipped = !flipped; render(); };
el("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(el("share").value); el("copy").textContent = "Copied"; }
  catch { el("share").select(); }
};
const [id, token] = location.hash.slice(1).split(".");
if (id && /^[a-f0-9-]{36,64}$/.test(id)) {
  const saved = sessionStorage.getItem(id);
  if (token) await connect({id,token});
  else if (saved) await connect(JSON.parse(saved));
}
setInterval(() => {
  if (state && !state.winner && !document.hidden && (!shared || el("message").textContent !== state.last)) sync();
}, 2500);
