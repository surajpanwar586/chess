const faces = {
  ":cheer:": ["Cheer","#ffd46f","M8 14q8 13 16 0M10 19q6 6 12 0M5 6l-2-2m24 2 2-2",true],
  ":wow:": ["Wow","#ffa984","M13 21a3 4 0 1 0 6 0 3 4 0 1 0-6 0M7 9l5-2m8 0 5 2"],
  ":think:": ["Thinking","#b6c9ff","M8 10l5-2m6 3h5M12 21q4-3 8-1m-1 8 6-8m-1 6 3-4"],
  ":grin:": ["Grin","#80e2ce","M7 14q3-6 6 0m6 0q3-6 6 0M8 18h16q-8 14-16 0Z",true],
  ":respect:": ["Respect","#c7acff","M7 14q3 3 6 0m6 0q3 3 6 0M13 21q3 2 6 0M12 7l4-3 4 3",true],
  ":focus:": ["Focus","#ffcd93","M7 10l6 2m6 0 6-2M12 21h8"],
};

export function GameEmote({code}) {
  const face=faces[code];
  if (!face) return code;
  return <svg className="game-emote" viewBox="0 0 32 32" role="img" aria-label={face[0]}>
    <title>{face[0]}</title>
    <circle cx="16" cy="16" r="14" fill={face[1]}/>
    {!face[3] && <g fill="#172338"><circle cx="10" cy="14" r="1.8"/><circle cx="22" cy="14" r="1.8"/></g>}
    <path d={face[2]} stroke="#172338" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

export function EmoteBar({disabled,send}) {
  return <div className="emote-bar" role="group" aria-label="Game emotes">
    {Object.entries(faces).map(([code,[name]])=><button key={code} type="button"
      aria-label={"Send "+name} title={name} disabled={disabled} onClick={()=>send(code)}>
      <GameEmote code={code}/>
    </button>)}
  </div>;
}
