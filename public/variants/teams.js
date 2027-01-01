const el = id => document.getElementById(id);
const bug = new URLSearchParams(location.search).get("mode") === "bughouse";
const mode = bug ? "bughouse" : "four";
const base = location.pathname + "?mode=" + mode;
const names = bug ? ["A White","A Black","B White","B Black"] : ["Red","Blue","Yellow","Green"];
const teams = bug ? ["A White & B Black","A Black & B White"] : ["Red & Yellow","Blue & Green"];
const roles = {p:"pawn",r:"rook",n:"knight",b:"bishop",q:"queen",k:"king"};
const size = bug ? 8 : 14;
let state, auth, selected, busy = false;
el("name").textContent = bug ? "Bughouse" : "Four-player Chess";
el("rule").textContent = bug
  ? "Play opposite colors with your partner. Captures go to their reserve. Select a reserve piece and tap an empty square to drop it. Pawns cannot drop on the first or last rank. Checkmate wins both boards. Stalemate draws."
  : "Red and Yellow play against Blue and Green. Turns run Red, Blue, Yellow, Green. Capture either opposing king to win. No check, castling or en passant. Pawns become queens on their eighth rank. No legal move means a draw.";
el("again").href = base;
el("board").classList.toggle("cross",!bug);

function invitations() {
  const links = el("links");
  links.replaceChildren();
  if (!state.invites || state.ready) return;
  links.textContent = "Send each one-use link to its player.";
  state.invites.forEach((token,i) => {
    if (!token) return;
    const label = document.createElement("label");
    label.textContent = names[i];
    const row = document.createElement("div");
    const input = document.createElement("input");
    input.readOnly = true;
    input.value = location.origin + base + "#" + auth.id + "." + token;
    input.onfocus = () => input.select();
    input.setAttribute("aria-label",names[i] + " invitation");
    const copy = document.createElement("button");
    copy.textContent = "Copy";
    copy.onclick = async event => {
      event.preventDefault();
      try { await navigator.clipboard.writeText(input.value); copy.textContent = "Copied"; }
      catch { input.select(); }
    };
    row.append(input,copy);
    label.append(row);
    links.append(label);
  });
}

function tileIndex(i, seat) {
  let x = i%size, y = size-1-Math.floor(i/size);
  const rotation = bug ? (seat%2)*2 : seat;
  for (let j=0; j<rotation; j++) [x,y] = [y,size-1-x];
  return x + size*y;
}

function draw(id, game, seat) {
  const mini = id==="mini";
  const root = el(id);
  if (!root.children.length) {
    for (let i=0; i<size*size; i++) {
      const square = tileIndex(i,seat);
      const cell = document.createElement(mini || game.board[square]===null ? "span" : "button");
      if (!mini && game.board[square]!==null) cell.onclick = () => choose(square);
      root.append(cell);
    }
  }
  Array.from(root.children).forEach((cell,i) => {
    const square = tileIndex(i,seat);
    const piece = game.board[square];
    if (piece===null) { cell.className="corner"; return; }
    const name = "abcdefghijklmn"[square%size] + (1+Math.floor(square/size));
    cell.className = (i%size + Math.floor(i/size))%2 ? "dark" : "";
    if (!mini) {
      cell.dataset.square = name;
      cell.setAttribute("aria-pressed",selected===square);
      cell.setAttribute("aria-label",name + (piece ? " "+names[piece[0]]+" "+roles[piece[1]] : " empty"));
      cell.classList.toggle("target", state.legal.some(m => m.from===selected && m.to===square));
    }
    if (cell.dataset.piece === piece) return;
    cell.dataset.piece = piece;
    cell.replaceChildren();
    delete cell.dataset.owner;
    if (piece) {
      cell.dataset.owner = piece[0];
      const img = new Image();
      img.alt = "";
      img.src = "/pieces/cburnett/" + (Number(piece[0])%2 ? "b" : "w") + piece[1].toUpperCase() + ".svg";
      cell.append(img);
    }
  });
}

function render() {
  const {seat,number,ready,winner,games,joined} = state;
  const game = games[number];
  const partner = seat ^ (bug ? 3 : 2);
  el("start").hidden = true;
  el("room").hidden = false;
  el("seat").textContent = "You play " + names[seat] + " · Partner " + names[partner];
  el("status").textContent = !ready ? "Waiting for players · " + joined.filter(Boolean).length + "/4"
    : winner!==null ? (winner===-1 ? "Draw" : teams[winner]+" win")
    : (game.turn===seat ? "Your turn" : names[game.turn]+" to move") + (game.check ? " · Check" : "");
  el("again").hidden = winner===null;
  el("players").replaceChildren(...names.map((name,i) => {
    const line = document.createElement("div");
    if (!bug) line.dataset.owner=i;
    line.textContent = name + (i===seat ? " · You" : i===partner ? " · Partner" : "") + (joined[i] ? " · Joined" : " · Waiting");
    return line;
  }));
  invitations();
  draw("board",game,seat);
  if (!bug) return;
  el("partner").hidden = false;
  const other = games[1-number];
  el("turn").textContent = winner!==null ? "Game over" : names[other.turn]+" to move";
  draw("mini",other,partner);
  el("pocket").textContent = "Your reserve";
  for (const [role,count] of Object.entries(game.reserves[seat%2])) {
    if (!count) continue;
    const button = document.createElement("button");
    button.textContent = role+" × "+count;
    button.disabled = !state.legal.some(m => m.from===role);
    button.setAttribute("aria-pressed", selected===role);
    button.onclick = () => choose(role);
    el("pocket").append(button);
  }
  if (!el("pocket").children.length) el("pocket").append(" · Empty");
}

function choose(to) {
  if (busy || !state.legal.length) return;
  const move = state.legal.find(m => m.from===selected && m.to===to);
  if (!move) {
    selected = selected!==to && state.legal.some(m => m.from===to) ? to : undefined;
    render();
    return;
  }
  const action = {from:selected,to,revision:state.games[state.number].revision};
  if (!bug || !move.promote) return update({...auth,action});
  const dialog = document.querySelector("dialog");
  el("choices").replaceChildren(...["queen","rook","bishop","knight"].map(promotion => {
    const button = document.createElement("button");
    button.textContent = promotion;
    button.onclick = () => { dialog.close(); update({...auth,action:{...action,promotion}}); };
    return button;
  }));
  dialog.showModal();
}

async function update(input) {
  if (busy) return;
  busy = true;
  try {
    const response = await fetch("/api/variant",{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input),cache:"no-store",
    });
    if (!response.ok) throw new Error("This link has been used, the game expired, or the move was rejected.");
    const data = await response.json();
    if (data.state.mode!==mode) throw new Error("Open the original game link.");
    if (!auth) {
      auth = {id:data.id || input.id,token:data.token || input.token};
      sessionStorage.setItem("team-"+auth.id,auth.token);
      history.replaceState(null,"",base+"#"+auth.id);
    }
    el("message").textContent="";
    if (state?.version !== data.state.version) {
      const next = data.state;
      if (state?.games[next.number].revision!==next.games[next.number].revision || next.winner!==null) selected=undefined;
      state=next;
      render();
    }
  } catch (error) { el("message").textContent=error.message; }
  finally { busy=false; }
}

el("create").onclick = () => update({mode});
const [id,invite] = location.hash.slice(1).split(".");
if (id) {
  const token = invite || sessionStorage.getItem("team-"+id);
  if (token) await update({id,token});
  else el("message").textContent="Ask the host for your personal invitation link.";
}
setInterval(() => {
  if (auth && state?.winner===null && !document.hidden) update(auth);
}, 1800);
