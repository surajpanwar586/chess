import { useEffect, useState } from "react";
import { useLanguage } from "../context/useLanguage";
import { useSettings } from "../context/useSettings";
import { boardThemes } from "../utils/boardThemes";
import { squares, soloLevels, startPosition, capture, targets } from "../utils/soloChess";
import "./PuzzleTrainers.css";

function readScores(key) {
  let data;
  try {
    data = JSON.parse(localStorage.getItem(key));
  } catch {
    data = null;
  }
  const valid = n => Number.isSafeInteger(n) && n >= 0;
  return {
    best: valid(data?.best) ? data.best : 0,
    last: valid(data?.last) ? data.last : null,
    solved: soloLevels.filter(id => Array.isArray(data?.solved) && data.solved.includes(id)),
  };
}

export default function PuzzleTrainers({ mode, account }) {
  const key = "chess.training.v1:" + (account || "guest");
  const [scores, setScores] = useState(() => readScores(key));
  const [failed, setFailed] = useState(false);
  const { language } = useLanguage();
  const tr = (en, hi) => language === "hi" ? hi : en;
  function save(update) {
    const next = { ...scores, ...update };
    setScores(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  const Trainer = mode === "Vision" ? Vision : Solo;
  return <>
    <Trainer scores={scores} save={save} tr={tr} />
    <p role="status">{failed ? tr("Couldn't save scores in this browser.", "स्कोर सहेजा नहीं जा सका।") :
      tr("Scores are saved in this browser.", "स्कोर इस ब्राउज़र में सहेजे जाते हैं।")}</p>
  </>;
}

function Board({ tr, board = {}, flipped, hit, selected, disabled, play }) {
  const { settings } = useSettings();
  const theme = boardThemes[settings?.boardTheme] || boardThemes.green;
  const moves = selected && settings?.showLegalMoves !== false ? targets(board, selected) : [];
  const names = { K: tr("King", "राजा"), Q: tr("Queen", "वज़ीर"), R: tr("Rook", "हाथी"),
    B: tr("Bishop", "ऊँट"), N: tr("Knight", "घोड़ा"), P: tr("Pawn", "प्यादा") };
  return <div className="trainer-board">
    {(flipped ? [...squares].reverse() : squares).map((sq, i) => {
      const piece = board[sq];
      const dark = (Math.floor(i / 8) + i) % 2;
      const mark = selected === sq ? "chosen" : moves.includes(sq) ? "target" :
        hit?.square === sq ? hit.correct ? "right" : "wrong" : "";
      return <button key={sq} data-cell={sq} className={mark} disabled={disabled}
        style={{ backgroundColor: dark ? theme.dark : theme.light, color: dark ? theme.light : theme.dark }}
        aria-label={piece ? sq + " " + names[piece.type] + " · " + (2 - piece.used) : sq}
        onClick={() => play(sq)}>
        {i % 8 === 0 && <span>{sq[1]}</span>}
        {i >= 56 && <span>{sq[0]}</span>}
        {piece && <><img src={"/pieces/" + (settings?.pieceTheme || "cburnett") + "/w" + piece.type + ".svg"}
          alt="" draggable={false} /><b>{2 - piece.used}</b></>}
        {hit?.square === sq && <strong>{hit.correct ? "✓" : "×"}</strong>}
      </button>;
    })}
  </div>;
}

function randomSquare(previous) {
  const options = squares.filter(sq => sq !== previous);
  return options[Math.floor(Math.random() * options.length)];
}

function Vision({ scores, save, tr }) {
  const [end, setEnd] = useState(0);
  const [seconds, setSeconds] = useState(30);
  const [target, setTarget] = useState("");
  const [score, setScore] = useState(0);
  const [hit, setHit] = useState(null);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (!end) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSeconds(left);
      if (!left) {
        clearInterval(timer);
        setEnd(0);
        save({ last: score, best: Math.max(score, scores.best) });
      }
    }, 100);
    return () => clearInterval(timer);
  }, [end, score, save, scores.best]);

  function start() {
    setHit(null);
    setScore(0);
    setTarget(randomSquare());
    setSeconds(30);
    setEnd(Date.now() + 30000);
  }
  function play(square) {
    if (Date.now() >= end) return;
    const correct = square === target;
    setHit({ square, correct });
    if (correct) {
      setScore(score + 1);
      setTarget(randomSquare(target));
    }
  }
  return <div className="pz-layout trainer">
    <Board {...{ tr, flipped, hit, play }} disabled={!end} />
    <section className="pz-info">
      <h2 aria-live="polite">{end ? tr("Find ", "खोजें ") : tr("Find the square", "खाना खोजें")}
        {!!end && <output>{target}</output>}</h2>
      <p>{end ? seconds + tr("s left", " सेकंड शेष") + " · " + tr("Score ", "स्कोर ") + score :
        tr("Tap as many correct squares as you can in 30 seconds.", "30 सेकंड में जितने सही खाने हो सकें, चुनें।")}</p>
      <p>{tr("Best ", "सर्वश्रेष्ठ ")}{scores.best} · {tr("Last ", "पिछला ")}{scores.last ?? "—"}</p>
      {!end && <div className="pz-modes">
        <button onClick={() => setFlipped(!flipped)}>{flipped ? tr("Black side", "काली तरफ़") : tr("White side", "सफ़ेद तरफ़")} ⇅</button>
        <button className="trainer-action" onClick={start}>{scores.last === null ? tr("Start", "शुरू करें") : tr("Play again", "फिर खेलें")}</button>
      </div>}
    </section>
  </div>;
}

function Solo({ scores, save, tr }) {
  const [level, setLevel] = useState(0);
  const [history, setHistory] = useState([]);
  const [selected, select] = useState(null);
  const id = soloLevels[level];
  const board = history.at(-1) || startPosition(id);
  const won = Object.keys(board).length === 1;
  const stuck = !won && !Object.keys(board).some(sq => targets(board, sq).length);

  function reset(index) {
    setLevel(index);
    setHistory([]);
    select(null);
  }
  function play(square) {
    const next = capture(board, selected, square);
    if (!next) {
      select(board[square] && square !== selected ? square : null);
      return;
    }
    select(null);
    setHistory([...history, next]);
    if (Object.keys(next).length === 1 && !scores.solved.includes(id)) {
      save({ solved: [...scores.solved, id] });
    }
  }
  return <div className="pz-layout trainer">
    <Board {...{ tr, board, selected, play }} disabled={won || stuck} />
    <section className="pz-info">
      <div className="pz-tools">
        <select aria-label={tr("Puzzle", "पहेली")} value={level} onChange={e => reset(Number(e.target.value))}>
          {soloLevels.map((line, i) => <option key={line} value={i}>{tr("Puzzle ", "पहेली ")}{i + 1}
            {scores.solved.includes(line) ? " ✓" : ""}</option>)}
        </select>
        <strong>{tr("Solved ", "हल ")}{scores.solved.length}/{soloLevels.length}</strong>
      </div>
      <h2 aria-live="polite">{won ? tr("Solved!", "हल हो गया!") : stuck ? tr("No captures left. Undo a move.", "कोई चाल नहीं। पिछली चाल वापस लें।") :
        selected && !targets(board, selected).length ? tr("Choose another piece", "दूसरा मोहरा चुनें") :
        selected ? tr("Choose a piece to capture", "मारने के लिए मोहरा चुनें") : tr("Leave one piece", "एक मोहरा बचाएँ")}</h2>
      <p>{tr("Every move must capture. Numbers show captures remaining. Keep the king alive. Pawns capture diagonally upward.",
        "हर चाल में एक मोहरा मारें। अंक बचे हुए वार दिखाते हैं। राजा को बचाएँ। प्यादे ऊपर तिरछा मारते हैं।")}</p>
      <div className="pz-modes">
        <button disabled={!history.length} onClick={() => { select(null); setHistory(history.slice(0, -1)); }}>{tr("Undo", "वापस लें")}</button>
        <button onClick={() => reset(level)}>{tr("Restart", "फिर शुरू करें")}</button>
        {won && <button className="trainer-action" onClick={() => reset((level + 1) % soloLevels.length)}>{tr("Next puzzle", "अगली पहेली")}</button>}
      </div>
    </section>
  </div>;
}

