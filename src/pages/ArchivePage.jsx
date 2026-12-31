import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { useLanguage } from "../context/useLanguage";
import { filterArchive } from "../utils/archive";
import { loadArchive } from "../utils/archiveSource";
import { Replay } from "./HistoryPage";
import "./ArchivePage.css";

const empty = { player: "", opening: "", result: "", from: "", to: "" };
const size = 12;

function Search({ userId, t }) {
  const [filters, setFilters] = useState(empty);
  const [games, setGames] = useState([]);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const [selected, select] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const update = rows => { if (!signal.aborted) setGames(rows); };
    loadArchive(userId, signal, update).then(rows => {
      if (signal.aborted) return;
      setGames(rows);
      setStatus("ready");
    }).catch(() => { if (!signal.aborted) setStatus("failed"); });
    return () => controller.abort();
  }, [userId, attempt]);

  const invalid = filters.from && filters.to && filters.from > filters.to;
  const matches = useMemo(() => filterArchive(games, filters), [games, filters]);
  const pages = Math.ceil(matches.length / size);
  function field(key) {
    return { value: filters[key], onChange: e => {
      setFilters({ ...filters, [key]: e.target.value });
      setPage(1);
    } };
  }

  if (selected) return <>
    <button onClick={() => select(null)}>{t("Back to results")}</button>
    <Replay game={selected} />
  </>;
  return <>
    <div className="archive-fields">
      <label>{t("Player")}<input type="search" {...field("player")} /></label>
      <label>{t("Opening or ECO")}<input type="search" {...field("opening")} /></label>
      <label>{t("Game result")}<select {...field("result")}>
        <option value="">{t("All results")}</option>
        <option value="1-0">{t("White wins")}</option>
        <option value="1/2-1/2">{t("Draw")}</option>
        <option value="0-1">{t("Black wins")}</option>
      </select></label>
      <label>{t("From date")}<input type="date" {...field("from")} /></label>
      <label>{t("To date")}<input type="date" {...field("to")} /></label>
      <button onClick={() => { setFilters(empty); setPage(1); }}>{t("Clear filters")}</button>
    </div>
    {!userId && <small>{t("Selected Fischer and Tal games. Partial dates match only full months or years.")}</small>}
    {status === "failed" && <p role="alert">{t("Could not load games.")} <button onClick={() => {
      setStatus("loading"); setAttempt(attempt + 1); setGames([]); setPage(1);
    }}>{t("Retry")}</button></p>}
    {invalid ? <p role="alert">{t("The end date must be on or after the start date.")}</p> : <>
      <p role="status">{t("Games")} · {matches.length} {status === "loading" && t("Loading games.")}</p>
      {!matches.length && status === "ready" && <p>{t("No matching games")}</p>}
      {matches.slice((page - 1) * size, page * size).map(game => (
        <button className="gh-game" key={game.id} onClick={() => {
          select(game);
          window.scrollTo(0, 0);
        }}>
          <span className="gh-result">{game.result}</span>
          <span><strong><bdi>{game.white}</bdi> vs <bdi>{game.black}</bdi></strong>
            <small>{game.date.split("-?")[0]}</small>
          </span>
          <span>{game.opening || t("Unclassified")}</span>
          <span className="gh-open">{t("Replay")} →</span>
        </button>
      ))}
      {pages > 1 && <div className="gh-tools">
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Previous")}</button>
        <span>{page} / {pages}</span>
        <button disabled={page >= pages} onClick={() => setPage(page + 1)}>{t("Next")}</button>
      </div>}
    </>}
  </>;
}

export default function ArchivePage() {
  const { authReady, userId } = useSettings();
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const mine = params.get("mine") === "1";
  return <section className="page-content gh-page archive">
    <Link to="/analysis">← {t("Analysis board")}</Link>
    <h1>{t("Game archive")}</h1>
    <div className="gh-tools">
      <Link className="history-entry" to="/library">My library</Link>
      <Link className="history-entry" to="/profile/insights">{t("Player insights")}</Link>
      <button aria-pressed={!mine} onClick={() => setParams({})}>{t("Master games")}</button>
      <button aria-pressed={mine} onClick={() => setParams({ mine: "1" })}>{t("My games")}</button>
    </div>
    {mine && !authReady ? <p>{t("Checking account.")}</p> :
      mine && !userId ? <p>{t("Sign in to see your game history.")}</p> :
      <Search key={mine ? userId : "masters"} userId={mine ? userId : null} t={t} />}
  </section>;
}
