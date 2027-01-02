import { Label, LanguageButton, LanguageProvider } from "./context/Language";

import { returningFromLogin, takeInviteReturn } from "./utils/inviteReturn";
import { useLanguage } from "./context/useLanguage";
import { lazy, Suspense, useEffect } from "react";
import { useSettings } from "./context/useSettings";
import { useFriendPresence } from "./utils/useFriendPresence";
import { useDailyVisit } from "./utils/useDailyVisit";
import {
  Link,
  useNavigate,
  useLocation,
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import Sidebar from "./components/Sidebar";
import { PageContent } from "./pages/ChessPages";
import "./pages/HistoryPage.css";
import "./pages/OnlinePage.css";
import PageMetadata from "./components/PageMetadata";
import ModerationStatus from "./components/ModerationStatus";
import NotificationBell from "./components/NotificationBell";
import AuthButton from "./components/AuthButton";
import InstallButton from "./components/InstallButton";
import { SettingsProvider } from "./context/SettingsContext";
import "./utils/supabase";

import "./App.css";

const ComputerPage = lazy(() => import("./pages/ComputerPage"));
const ClockPage = lazy(() => import("./pages/ClockPage"));
const OnlinePage = lazy(() => import("./pages/OnlinePage"));
const WatchPage = lazy(() => import("./pages/WatchPage"));
const EventPage = lazy(() => import("./pages/EventPage"));
const EngineMatchPage = lazy(() => import("./pages/EngineMatchPage"));
const HistoryPage = lazy(() => import("./pages/HistoryPage"));
const ArchivePage = lazy(() => import("./pages/ArchivePage"));
const LibraryPage = lazy(() => import("./pages/LibraryPage"));
const InsightsPage = lazy(() => import("./pages/InsightsPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const MembershipPage = lazy(() => import("./pages/MembershipPage"));
const AchievementsPage = lazy(() => import("./pages/AchievementsPage"));
const AnalysisPage = lazy(() => import("./pages/AnalysisPage"));
const PuzzlePage = lazy(() => import("./pages/PuzzlePage"));
const LearnPage = lazy(() => import("./pages/LearnPage"));
const ClassroomPage = lazy(() => import("./pages/ClassroomPage"));
const ChessGuide = lazy(() => import("./pages/ChessGuide"));
const ArenaPage = lazy(() => import("./pages/ArenaPage"));
const SwissPage = lazy(() => import("./pages/SwissPage"));
const SimulPage = lazy(() => import("./pages/SimulPage"));
const VotePage = lazy(() => import("./pages/VotePage"));
const LeaguePage = lazy(() => import("./pages/LeaguePage"));
const ForumPage = lazy(() => import("./pages/ForumPage"));
const BlogPage = lazy(() => import("./pages/BlogPage"));
const DailyPage = lazy(() => import("./pages/DailyPage"));
const Chess960Page = lazy(() => import("./pages/Chess960Page"));
const OddsPage = lazy(() => import("./pages/OddsPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const BetaPage = lazy(() => import("./pages/BetaPage"));
const HelpPage = lazy(() => import("./pages/HelpPage"));
const helpPages = {
  "/fair-play": "Fair play",
  "/privacy": "Privacy",
  "/terms": "Terms",
  "/contact": "Contact",
  "/delete-account": "Delete My Account",
};

function EmailLinkNotice() {
  const { language } = useLanguage();
  const { pathname, search, hash } = useLocation();
  const expired = [search, hash.slice(1)].some(
    params => new URLSearchParams(params).get("error_code") === "otp_expired"
  );
  if (pathname !== "/" || !expired) return null;
  return (
    <p role="alert">
      {language === "hi" ? "यह लिंक अब मान्य नहीं है। " : "This sign-in link is no longer valid. "}
      <Link to="/profile">{language === "hi" ? "फिर से साइन इन करें" : "Sign in again"}</Link>
    </p>
  );
}

function Layout() {
  const { authReady, userId } = useSettings();
  useFriendPresence(authReady ? userId : null);
  useDailyVisit(authReady ? userId : null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!returningFromLogin || pathname !== "/" || !authReady || !userId) return;
    const path = takeInviteReturn();
    if (path) navigate(path, { replace: true });
  }, [authReady, userId, pathname, navigate]);

  return (
    <div className="app-layout">
      <PageMetadata />
      <Sidebar />

      <main className="main-content">
        <header className="topbar">
          <span className="topbar-title"><Label>Chess Dashboard</Label></span>
          <LanguageButton />
          {authReady && userId ? (
            <div className="dashboard-account">
              <NotificationBell key={userId} userId={userId} />
              <AuthButton />
            </div>
          ) : <AuthButton />}
        </header>
        <EmailLinkNotice />
        {authReady && userId && <ModerationStatus key={userId} />}

        <Suspense fallback={<p role="status"><Label>Loading</Label>…</p>}>
          <Routes>
            {Object.entries(helpPages).map(([path, title]) => (
              <Route key={path} path={path} element={
                <HelpPage key={path} path={path} title={title} />
              } />
            ))}
            <Route path="/" element={<PageContent title="Home" />} />
            <Route path="/play" element={<PageContent title="Play" />} />
            <Route path="/analysis" element={<AnalysisPage />} />
            <Route path="/archive" element={<ArchivePage />} />
            <Route path="/library/:collectionId?" element={<LibraryPage />} />
            <Route path="/profile/insights" element={<InsightsPage />} />
            <Route path="/profile/achievements" element={<AchievementsPage />} />
            <Route path="/play/computer" element={<ComputerPage />} />
            <Route path="/play/daily" element={<DailyPage />} />
            <Route path="/play/960" element={<Chess960Page />} />
            <Route path="/play/odds" element={<OddsPage />} />
            <Route path="/play/online/:gameId?" element={<OnlinePage />} />
            <Route path="/puzzles" element={<PuzzlePage />} />
            <Route path="/learn" element={<LearnPage />} />
            <Route path="/learn/classroom" element={<ClassroomPage />} />
            <Route path="/learn/glossary" element={<ChessGuide view="glossary" />} />
            <Route path="/community/news" element={<ChessGuide view="news" />} />
            <Route path="/community/players/:username?" element={<ChessGuide view="players" />} />
            <Route path="/watch/events" element={<EventPage />} />
            <Route path="/watch/engines" element={<EngineMatchPage />} />
            <Route path="/watch/:gameId?" element={<WatchPage />} />
            <Route path="/community" element={<PageContent title="Community" />} />
            <Route path="/community/arena/:arenaId?/:gameId?" element={<ArenaPage />} />
            <Route path="/community/swiss/:eventId?/:gameId?" element={<SwissPage />} />
            <Route path="/community/simul" element={<SimulPage />} />
            <Route path="/community/vote" element={<VotePage />} />
            <Route path="/community/leagues" element={<LeaguePage />} />
            <Route path="/community/forums" element={<ForumPage />} />
            <Route path="/community/blogs" element={<BlogPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/beta" element={<BetaPage />} />
            <Route path="/membership" element={<MembershipPage />} />
            <Route path="/profile" element={<>
              <Link className="history-entry" to="/membership">Membership</Link>{" "}
              <Link className="history-entry" to="/archive"><Label>Game archive</Label></Link>{" "}
              <Link className="history-entry" to="/library">My library</Link>{" "}
              <Link className="history-entry" to="/profile/insights"><Label>Player insights</Label></Link>{" "}
              <Link className="history-entry" to="/profile/achievements">Achievements</Link>{" "}
              {userId && <Link className="history-entry" to="/profile/history"><Label>Game history →</Label></Link>}
              <ProfilePage />
              {userId && <Link className="history-entry" to="/delete-account"><Label>Delete My Account</Label></Link>}
            </>} />
            <Route path="/profile/history/:gameId?" element={<HistoryPage />} />
            <Route path="*" element={<PageContent title="Home" />} />
          </Routes>
        </Suspense>

        <nav aria-label="Rules and support" className="support-links">
          <InstallButton />
          <Link to="/beta"><Label>Beta feedback</Label></Link>
          {Object.entries(helpPages).map(([path, title]) => (
            <Link key={path} to={path}><Label>{title}</Label></Link>
          ))}
        </nav>
        <footer className="mobile-footer">
          <a
            href="/CREDITS.md"
            target="_blank"
            rel="noopener noreferrer"
            className="mobile-credits-link"
          >
            <Label>Credits & Licences</Label>
          </a>
        </footer>
      </main>
    </div>
  );
}

function PhoneLayout() {
  const { pathname } = useLocation();
  const site = "https://chess.surajpanwar586.workers.dev";
  return (
    <main className="phone-preview">
      <nav className="support-links" aria-label="Chess Master">
        <Link to="/play/computer">Play</Link>
        <Link to="/analysis">Analysis</Link>
        <Link to="/puzzles">Puzzles</Link>
        <Link to="/learn">Learn</Link>
        <Link to="/play/clock">Clock</Link>
        <LanguageButton />
      </nav>
      <Suspense fallback={<p role="status"><Label>Loading</Label></p>}>
        <Routes>
          <Route path="/" element={<ComputerPage />} />
          <Route path="/play/computer" element={<ComputerPage />} />
          <Route path="/analysis" element={<AnalysisPage />} />
          <Route path="/puzzles" element={<PuzzlePage />} />
          <Route path="/learn" element={<LearnPage />} />
          <Route path="/learn/glossary" element={<ChessGuide view="glossary" />} />
          <Route path="*" element={<p>Available online. <a href={site + pathname}>Open on the website</a></p>} />
        </Routes>
      </Suspense>
      <footer className="support-links">
        <a href={site}>Online play and accounts ↗</a>
        <a href={site + "/privacy"}>Privacy</a>
        <a href={site + "/CREDITS.md"}>Credits &amp; licences</a>
      </footer>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <SettingsProvider>
          <Routes>
            <Route path="/play/clock" element={<Suspense fallback={<p>Loading clock…</p>}>
              <PageMetadata />
              <ClockPage />
            </Suspense>} />
            <Route path="*" element={import.meta.env.VITE_NATIVE_APP ? <PhoneLayout /> : <Layout />} />
          </Routes>
        </SettingsProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}
