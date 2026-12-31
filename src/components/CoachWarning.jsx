import { useEffect, useRef } from "react";
import { Label } from "../context/Language";
import { useLanguage } from "../context/useLanguage";

export default function CoachWarning({ warning, cancel, accept, hint }) {
  const dialog = useRef(null);
  const { language } = useLanguage();
  const hi = language === "hi";
  const { played, reply, mate } = warning;
  const names = { q: ["queen","वज़ीर"], r: ["rook","हाथी"], b: ["bishop","ऊँट"],
    n: ["knight","घोड़ा"], p: ["pawn","प्यादा"] };
  const piece = names[reply.captured]?.[hi ? 1 : 0];
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} className="coach-warning" aria-labelledby="coach-title"
    onCancel={cancel} onKeyDown={event => event.stopPropagation()}>
    <h2 id="coach-title"><Label>Check this move</Label></h2>
    <p>{hi ? (mate ? `${played.san} के बाद ${reply.san} से मात हो सकती है।` :
      `${played.san} के बाद विरोधी ${reply.san} से आपका ${piece} मार सकता है।`) :
      (mate ? `After ${played.san}, your opponent can checkmate with ${reply.san}.` :
      `After ${played.san}, your opponent can take your ${piece} on ${reply.to} with ${reply.san}.`)}</p>
    <button className="primary-button" onClick={cancel}><Label>Try another move</Label></button>
    <button onClick={hint}><Label>Show a hint</Label></button>
    <button onClick={accept}><Label>Play anyway</Label></button>
  </dialog>;
}
