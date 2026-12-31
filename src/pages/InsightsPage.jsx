import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { useLanguage } from "../context/useLanguage";
import { loadArchive } from "../utils/archiveSource";
import { insights } from "../utils/insights";
import "./InsightsPage.css";

const stats = [["wins", "Wins"], ["draws", "Draws"], ["losses", "Losses"]];
const winRate = row => (100 * row.wins / row.games.length).toFixed(1) + "%";

function ResultsBar({ row }) {
  return <span className="insight-bar" aria-hidden="true">
    {stats.map(([key]) => <i key={key} className={key} style={{ flex: row[key] }} />)}
  </span>;
}

function Breakdown({ rows, t }) {
  const [expanded, setExpanded] = useState(null);
  const [limit, setLimit] = useState(10);
  return <div className="insight-list">
    {rows.map(row => {
      const open = expanded === row.label;
      return <div className="insight-row" key={row.label}>
        <button aria-expanded={open} onClick={() => {
          setExpanded(open ? null : row.label);
          setLimit(10);
        }}>
          <span className="insight-title">
            <strong>{t(row.label)}</strong>
            <span>{t("Games")} · {row.games.length}</span>
          </span>
          <span className="insight-split">
            <ResultsBar row={row} />
            <span>{stats.map(([key, label]) => <span key={key}>{t(label)} {row[key]}</span>)}</span>
          </span>
          <span className="insight-rate">{winRate(row)} <small>{t("Win rate")}</small></span>
          <span aria-hidden="true">{open ? "−" : "+"}</span>
        </button>
        {open && <div className="insight-games">
          {row.games.slice(0, limit).map(game => <Link key={game.id} to={"/profile/history/" + game.id}>
            <span>{game.date} · {t(game.side)} vs <bdi>{game.opponent}</bdi></span>
            <strong>{t(game.outcome)} →</strong>
          </Link>)}
          {row.games.length > limit && <button onClick={() => setLimit(limit + 10)}>{t("More games")}</button>}
        </div>}
      </div>;
    })}
  </div>;
}

function AccountInsights({ userId, t }) {
  const [games, setGames] = useState(null);
  const [loaded, setLoaded] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState("Opening");
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    loadArchive(userId, signal, rows => {
      if (!signal.aborted) setLoaded(rows.length);
    }).then(rows => {
      if (!signal.aborted) setGames(rows);
    }).catch(() => {
      if (!signal.aborted) setGames(false);
    });
    return () => controller.abort();
  }, [userId, attempt]);

  const report = useMemo(() => games && insights(games), [games]);
  if (games === null) return <p role="status">{t("Loading games.")} {loaded || ""}</p>;
  if (!games) return <p role="alert">{t("Could not load games.")} <button onClick={() => {
    setGames(null); setLoaded(0); setAttempt(n => n + 1);
  }}>{t("Retry")}</button></p>;
  if (!games.length) return <p>{t("Finish an online game to see your insights.")}</p>;
  const { overall, breakdowns } = report;
  return <>
    <div className="insight-overview">
      <div className="insight-totals">
        <span>{t("Games")} <strong>{overall.games.length}</strong></span>
        {stats.map(([key, label]) => <span className={key} key={key}>{t(label)} <strong>{overall[key]}</strong></span>)}
        <span>{t("Win rate")} <strong>{winRate(overall)}</strong></span>
      </div>
      <ResultsBar row={overall} />
    </div>
    <div className="insight-tabs">
      {Object.keys(breakdowns).map(key => <button key={key} aria-pressed={tab === key}
        onClick={() => setTab(key)}>{t(key)}</button>)}
    </div>
    {tab === "Opening" && <p>{t("Variations are grouped by opening family.")}</p>}
    {tab === "Time of day" && <p>{t("Game creation time")} · {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>}
    {tab === "Game phase" && <p>{t("Estimated phase at the end of each game. The first 10 full moves count as the opening. After that, 26 or fewer points of non-pawn material across both sides counts as the endgame.")}</p>}
    <Breakdown key={tab} rows={breakdowns[tab]} t={t} />
  </>;
}

export default function InsightsPage() {
  const { authReady, userId } = useSettings();
  const { t } = useLanguage();
  return <section className="page-content insights">
    <Link to="/profile">← {t("Profile")}</Link>
    <h1>{t("Player insights")}</h1>
    {!authReady ? <p>{t("Checking account.")}</p> :
      !userId ? <p>{t("Sign in to see your player insights.")}</p> : <>
        <p>{t("Your finished online games, including rated and casual play.")}</p>
        <AccountInsights key={userId} userId={userId} t={t} />
      </>}
  </section>;
}
