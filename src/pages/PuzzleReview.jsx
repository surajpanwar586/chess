import { useEffect, useState } from "react";
import { guestMisses } from "../utils/guestPuzzleMisses";
import { supabase } from "../utils/supabase";
import { useLanguage } from "../context/useLanguage";

const pageSize = 20;

export function RatingRange({ range, apply, disabled }) {
  const hi = useLanguage().language === "hi";
  const [draft, edit] = useState(range);
  const invalid = Number(draft[0]) > Number(draft[1]);
  return <form className="pz-tools pz-range" onSubmit={event => {
    event.preventDefault();
    if (!invalid && !disabled) apply(draft.map(Number));
  }}>
    {[hi ? "न्यूनतम रेटिंग" : "Minimum rating", hi ? "अधिकतम रेटिंग" : "Maximum rating"].map((name,i) =>
      <label key={i}>{name} <input type="number" min="1" max="5000" required disabled={disabled}
        value={draft[i]} onChange={event => edit(draft.map((n,j) => i === j ? event.target.value : n))} /></label>)}
    <button className="pz-next" disabled={disabled || invalid}>{hi ? "लागू करें" : "Apply range"}</button>
    {invalid && <span role="alert">{hi ? "न्यूनतम रेटिंग अधिक है।" : "Minimum cannot exceed maximum."}</span>}
  </form>;
}

export function PuzzleReview({ mode, account, ...props }) {
  const [offset, page] = useState(0);
  return <ReviewPage key={offset} mode={mode} account={account} offset={offset} page={page} {...props} />;
}

function ReviewPage({ mode, account, offset, page, Board, checking, setChecking }) {
  const hi = useLanguage().language === "hi";
  const archive = mode === "Archive";
  const [rows, load] = useState(null);
  const [index, select] = useState(0);
  const [attempt, reset] = useState(0);
  const [retry, refresh] = useState(0);
  const [solved, solve] = useState([]);
  useEffect(() => {
    let active = true;
    async function read() {
      try {
        if (!archive && !account) return load(guestMisses().slice(offset, offset + pageSize + 1));
        const { data, error } = await supabase.rpc("puzzle_library", {
          p_mode: archive ? "archive" : "missed", p_offset: offset,
        });
        if (error || !Array.isArray(data)) throw new Error();
        if (active) load(data);
      } catch { if (active) load(false); }
    }
    const timer = setTimeout(read, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [archive, account, offset, retry]);

  if (rows === false) return <p role="alert">{hi ? "पहेलियाँ नहीं मिलीं।" : "Could not load puzzles."}{" "}
    <button onClick={() => { load(null); refresh(n => n + 1); }}>{hi ? "फिर कोशिश करें" : "Retry"}</button></p>;
  if (!rows) return <p role="status">{hi ? "लोड हो रहा है…" : "Loading puzzles…"}</p>;
  const label = archive ? (hi ? "पिछली दैनिक पहेलियाँ" : "Past daily puzzles") :
    (hi ? "छूटी पहेलियाँ दोहराएँ" : "Retry missed puzzles");
  const visible = rows.slice(0,pageSize);
  return <>
    <h2>{label}</h2>
    <p>{archive ? (hi ? "भारतीय समय के अनुसार पिछले दिन। आपकी लगातार जीत नहीं बदलेगी।" :
      "Previous dates in India. Replays do not affect your daily streak.") :
      account ? (hi ? "पहले प्रयास में गलत हुई रेटेड पहेलियाँ।" : "Rated puzzles you missed on the first attempt.") :
        (hi ? "इस ब्राउज़र की पिछली 100 गलत पहेलियाँ।" : "Up to 100 recent practice misses on this browser.")}
      {" "}{hi ? "रेटिंग नहीं बदलेगी।" : "Retries are unrated."}</p>
    {!rows.length && <p role="status">{archive ? (hi ? "अभी कोई पुरानी पहेली नहीं है।" : "No past daily puzzles yet.") :
      (hi ? "दोहराने के लिए कोई पहेली नहीं है।" : "No missed puzzles yet.")}</p>}
    <div className="pz-tools pz-review">
      {offset > 0 && <button className="pz-next" disabled={checking}
        onClick={() => page(offset-pageSize)}>{hi ? "पिछले 20" : "Previous 20"}</button>}
      {rows.length > 0 && <select aria-label={label} value={index} disabled={checking}
        onChange={event => select(Number(event.target.value))}>
        {visible.map((row,i) => <option key={row.date || row.id} value={i}>
          {solved.includes(i) ? "✓ " : ""}{archive ? row.date : "#" + row.id} · {row.rating}
        </option>)}
      </select>}
      {rows.length > pageSize && <button className="pz-next" disabled={checking}
        onClick={() => page(offset+pageSize)}>{hi ? "अगले 20" : "Next 20"}</button>}
    </div>
    {rows.length > 0 && <>
      <Board key={index + "-" + attempt} puzzle={{ ...rows[index], review:true }} account={null}
        setChecking={setChecking} onSolve={() => solve(old => old.includes(index) ? old : [...old,index])} />
      <div className="pz-tools">
        <button className="pz-next" disabled={checking} onClick={() => reset(n => n + 1)}>
          {hi ? "फिर से हल करें" : "Try again"}</button>
        {index + 1 < visible.length && <button className="pz-next" disabled={checking}
          onClick={() => select(index + 1)}>{hi ? "अगली पहेली" : "Next puzzle"}</button>}
      </div>
    </>}
  </>;
}
