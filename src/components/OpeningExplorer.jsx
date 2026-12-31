import { useEffect, useState } from "react";
import { useLanguage } from "../context/useLanguage";
import { supabase } from "../utils/supabase";
import { moveStats } from "../utils/explorer";
import "./OpeningExplorer.css";

let masterData;
function masters() {
  return masterData ??= fetch("/master-explorer.json").then(response => {
    if (!response.ok) throw new Error("Master games unavailable");
    return response.json();
  }).catch(error => {
    masterData = undefined;
    throw error;
  });
}

function Results({ fen, userId, play, t }) {
  const [data, setData] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let worker;
    const fail = () => {
      worker?.terminate();
      if (!signal.aborted) setData({ error: true });
    };
    async function load() {
      if (!userId) {
        const index = await masters();
        if (!signal.aborted) setData({ index });
        return;
      }
      const response = await supabase.from("games")
        .select("pgn,result,move_number,fen")
        .eq("status", "finished").gt("move_number", 0)
        .or(`white_id.eq.${userId},black_id.eq.${userId}`)
        .order("created_at", { ascending: false }).order("id").limit(100).abortSignal(signal);
      if (signal.aborted) return;
      if (response.error) return fail();
      if (!response.data.length) return setData({ index: {} });
      worker = new Worker(new URL("../utils/explorerWorker.js", import.meta.url), { type: "module" });
      worker.onerror = fail;
      worker.onmessage = event => {
        worker.terminate();
        if (!signal.aborted) setData(event.data);
      };
      worker.postMessage(response.data);
    }
    load().catch(fail);
    return () => {
      controller.abort();
      worker?.terminate();
    };
  }, [userId, attempt]);

  if (!data) return <small role="status">{t("Loading move statistics…")}</small>;
  if (data.error) return <div role="alert">{t("Could not load games.")} <button onClick={() => {
    setData(null);
    setAttempt(n => n + 1);
  }}>{t("Retry")}</button></div>;
  const rows = moveStats(data.index, fen);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const labels = [t("White wins"), t("Draw"), t("Black wins")];
  return <>
    <small>{userId ? t("Your latest 100 finished online games") : t("Fischer & Tal · selected games")}
      {" · "}{t("Games")} <b>{total}</b></small>
    {data.skipped > 0 && <small>{t("Incomplete records skipped")} · {data.skipped}</small>}
    {total ? <>
      <div className="oe-line oe-head">
        <span>{t("Move")}</span><span>{t("Games")}</span>
        <span>{t("White")}</span><span>{t("Draw")}</span><span>{t("Black")}</span>
      </div>
      <div className="oe-list" key={fen}>
        {rows.map(({ san, counts, percentages, total: games }) => (
          <button className="oe-line" key={san} onClick={() => play(san)}
            title={labels.map((label, i) => label + " " + counts[i]).join(" · ")}
            aria-label={[san, games + " " + t("Games"), ...labels.map((label, i) => label + " " + percentages[i] + "%")].join(", ")}>
            <strong>{san}</strong><span>{games}</span>
            {percentages.map((pct, i) => <span key={i}>{pct}%</span>)}
            <span className="oe-bar" aria-hidden="true">
              {counts.map((n, i) => <i key={i} style={{ flex: n }} />)}
            </span>
          </button>
        ))}
      </div>
      <small>{t("Select a move to explore the next position.")}</small>
    </> : <p>{t("No moves recorded here. Try an earlier position.")}</p>}
  </>;
}

export default function OpeningExplorer({ fen, userId, play, restore }) {
  const { t } = useLanguage();
  const [personal, setPersonal] = useState(false);
  return <section className="oe" aria-label={t("Opening explorer")}>
    <h2>{t("Opening explorer")}</h2>
    <div className="study-actions">
      <button aria-pressed={!personal} onClick={() => setPersonal(false)}>{t("Masters")}</button>
      <button aria-pressed={personal} onClick={() => setPersonal(true)}>{t("My games")}</button>
    </div>
    {personal && !userId ? <p>{t("Sign in to explore your finished games.")}</p> :
      <Results key={personal ? userId : "masters"} userId={personal ? userId : null}
        fen={fen} play={play} t={t} />}
    {restore && <div className="study-actions"><button onClick={restore}>{t("Return to study")}</button></div>}
  </section>;
}
