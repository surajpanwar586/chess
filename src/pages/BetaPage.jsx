import { supportEmail as email } from "../utils/supportEmail";
import { useEffect, useState } from "react";
import { useLanguage } from "../context/useLanguage";
import "./HelpPage.css";
import "./BetaPage.css";

const checks = [
  ["board", "/play", "Play e4 and e5. Undo, then flip the board. Check that all squares respond.", "e4 और e5 चलें। एक चाल वापस लें, बोर्ड पलटें और सभी खाने जाँचें।"],
  ["bot", "/play/computer", "Start as White, make a move and wait for the computer to reply.", "सफ़ेद से खेल शुरू करें। एक चाल चलें और कंप्यूटर का जवाब देखें।"],
  ["puzzle", "/puzzles", "Try a puzzle, change the difficulty and open another puzzle.", "पहेली आज़माएँ, कठिनाई बदलें और दूसरी पहेली खोलें।"],
  ["lesson", "/learn", "Open a lesson, request a hint and try the move.", "पाठ खोलें, संकेत माँगें और चाल चलकर देखें।"],
  ["language", "/", "Switch languages and reload. Check the menus and text size.", "भाषा बदलकर पेज फिर खोलें। मेन्यू और अक्षरों का आकार जाँचें।"],
  ["account", "/profile", "Sign in, refresh and check your profile. Sign out when finished.", "साइन इन करें, पेज फिर खोलकर प्रोफ़ाइल जाँचें। अंत में साइन आउट करें।"],
  ["invite", "/play/online", "With a partner, play a casual game. Compare moves and clocks after a reload.", "साथी के साथ बिना रेटिंग वाला खेल खेलें। पेज फिर खोलकर चालें और घड़ियाँ मिलाएँ।"],
  ["phone", "/", "On a phone, rotate the screen and try opening the installed app if available.", "फ़ोन घुमाकर स्क्रीन जाँचें। ऐप इंस्टॉल है तो उसे खोलकर देखें।"],
];
const outcomes = [
  ["", "Not tried", "बाकी"], ["pass", "Passed", "सही"],
  ["fail", "Failed", "समस्या"], ["skip", "Skipped", "छोड़ा"],
];
const key = "chess-beta-checks-v1";

function loadChecks() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    return Object.fromEntries(checks.map(([id]) =>
      [id, outcomes.some(([value]) => value === saved?.[id]) ? saved[id] : ""]));
  } catch {
    return {};
  }
}

export default function BetaPage() {
  const { language } = useLanguage();
  const hi = language === "hi";
  const [results, setResults] = useState(loadChecks);
  const [device, setDevice] = useState("");
  const [details, setDetails] = useState("");
  const [blocking, setBlocking] = useState(false);
  const [preview, setPreview] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const tried = checks.filter(([id]) => ["pass", "fail"].includes(results[id]));
  const failed = tried.filter(([id]) => results[id] === "fail");
  const ready = tried.length > 0 && device.trim() && (!(failed.length || blocking) || details.trim());

  useEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(results)); } catch { /* Memory only. */ }
  }, [results]);

  function review(event) {
    event.preventDefault();
    if (!ready) return;
    setCopyStatus("");
    setPreview([
      "Chess Master beta", "Device / browser: " + device.trim(),
      "Blocking issue: " + (blocking ? "Yes" : "No"),
      ...checks.filter(([id]) => results[id]).map(([id]) => id + ": " + results[id]),
      details.trim(),
    ].join("\n").trim());
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(preview);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("manual");
    }
  }

  return <article className="help-page beta">
    <small>CHESS MASTER / BETA</small>
    <h1>{hi ? "खेल जाँचें और राय दें" : "Test Chess Master"}</h1>
    <p>{hi ? "लगभग 15 मिनट दें। हर लिंक अलग टैब में खुलेगा। साथी या फ़ोन न हो तो वह जाँच छोड़ दें।" :
      "Allow about 15 minutes. Each link opens in a new tab. Skip checks that need a partner or device you don’t have."}</p>
    <details>
      <summary>{hi ? "10–20 लोगों के समूह में जाँच कैसे करें" : "How to run a group test with 10–20 people"}</summary>
      <p>{hi ? "5–10 जोड़ियाँ बनाएँ। हर जोड़ी में एक व्यक्ति फ़ोन और दूसरा कंप्यूटर इस्तेमाल करे। एक हिन्दी चुने और दूसरा अंग्रेज़ी। दोनों पहले अतिथि के तौर पर जाँचें।" :
        "Make 5–10 pairs. In each pair, use a phone and a computer, one in Hindi and one in English. Both players should start as guests."}</p>
      <p>{hi ? "फिर अपने खाते से साइन इन करें और आपस में एक खेल खेलें। दोनों अलग-अलग रिपोर्ट दें। अगर चालें अलग दिखें, खेल का नतीजा गलत हो या निजी डेटा दिखे तो जाँच रोक दें और समस्या बताएँ।" :
        "Then sign in separately and play each other. Each person should report independently. Stop and flag a blocker if moves diverge, a result is wrong or private data appears."}</p>
    </details>
    <form onSubmit={review} onChange={() => setPreview("")}>
      <div className="beta-progress">
        <strong>{tried.length}/{checks.length} {hi ? "जाँचे" : "tested"}</strong>
        <span>{failed.length} {hi ? "समस्याएँ" : "failed"}</span>
        <progress aria-label={hi ? "जाँच की प्रगति" : "Checks tried"} value={tried.length} max={checks.length} />
      </div>
      {checks.map(([id, path, en, hindi], index) => <div className="beta-row" key={id}>
        <a href={path} target="_blank" rel="noopener noreferrer" id={"check-" + id}>
          {index + 1}. {hi ? hindi : en} ↗
        </a>
        <select aria-labelledby={"check-" + id} value={results[id] || ""}
          onChange={e => setResults({ ...results, [id]: e.target.value })}>
          {outcomes.map(([value, label, translated]) =>
            <option key={value} value={value}>{hi ? translated : label}</option>)}
        </select>
      </div>)}
      <h2>{hi ? "आपकी राय" : "Your feedback"}</h2>
      <p>{hi ? "पासवर्ड, साइन इन लिंक, कोड या निजी संदेश न लिखें।" :
        "Leave out passwords, sign-in links, codes and private messages."}</p>
      <label>{hi ? "डिवाइस और ब्राउज़र" : "Device and browser"}
        <input required maxLength={80} placeholder="Android · Chrome" value={device} onChange={e => setDevice(e.target.value)} />
      </label>
      <label className="beta-blocker">
        <input type="checkbox" checked={blocking} onChange={e => setBlocking(e.target.checked)} />
        {hi ? "समस्या के कारण मैं आगे नहीं बढ़ सका" : "A problem stopped me from continuing"}
      </label>
      <label>{hi ? "क्या किया, क्या उम्मीद थी और क्या हुआ?" : "What did you try, expect and see?"}
        <textarea rows={4} maxLength={800} required={!!failed.length || blocking}
          value={details} onChange={e => setDetails(e.target.value)} />
      </label>
      {!ready && <p>{hi ? "कम से कम एक जाँच करें, डिवाइस बताएँ और किसी भी समस्या का विवरण दें।" :
        "Mark at least one check as passed or failed, enter your device and describe any failure."}</p>}
      <button disabled={!ready}>{hi ? "रिपोर्ट देखें" : "Review feedback"}</button>
    </form>
    {preview && <section aria-live="polite">
      <pre>{preview}</pre>
      <p>{hi ? "अभी कुछ नहीं भेजा गया है। रिपोर्ट कॉपी करके जाँच के आयोजक को दें।" :
        "Nothing has been sent. Copy the report to share with the test organizer."}</p>
      <button onClick={copy}>{hi ? "कॉपी करें" : "Copy report"}</button>
      {email && <a className="beta-mail" href={"mailto:" + email + "?subject=Chess%20beta%20feedback&body=" + encodeURIComponent(preview)}>
        {hi ? "ईमेल खोलें" : "Open email draft"} · {email}
      </a>}
      {copyStatus === "copied" && <p>{hi ? "कॉपी हो गया।" : "Report copied."}</p>}
      {copyStatus === "manual" && <p>{hi ? "ऊपर की रिपोर्ट चुनकर कॉपी करें।" : "Select the report above and copy it manually."}</p>}
    </section>}
  </article>;
}
