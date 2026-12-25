
import { returningFromLogin, takeInviteReturn } from "./utils/inviteReturn";
import { lazy, Suspense, useEffect } from "react";
import { useSettings } from "./context/useSettings";
import { useFriendPresence } from "./utils/useFriendPresence";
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
import ComputerPage from "./pages/ComputerPage";
import OnlinePage from "./pages/OnlinePage";
import WatchPage from "./pages/WatchPage";
import HistoryPage from "./pages/HistoryPage";
import "./pages/HistoryPage.css";
import ProfilePage from "./pages/ProfilePage";
import NotificationBell from "./components/NotificationBell";
import AuthButton from "./components/AuthButton";
import { SettingsProvider } from "./context/SettingsContext";
import "./utils/supabase";

import "./App.css";

const AnalysisPage = lazy(() => import("./pages/AnalysisPage"));
const PuzzlePage = lazy(() => import("./pages/PuzzlePage"));
const LearnPage = lazy(() => import("./pages/LearnPage"));
const ArenaPage = lazy(() => import("./pages/ArenaPage"));
const SwissPage = lazy(() => import("./pages/SwissPage"));
const DailyPage = lazy(() => import("./pages/DailyPage"));
const Chess960Page = lazy(() => import("./pages/Chess960Page"));

function Layout() {
  const { authReady, userId } = useSettings();
  useFriendPresence(authReady ? userId : null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!returningFromLogin || pathname !== "/" || !authReady || !userId) return;
    const path = takeInviteReturn();
    if (path) navigate(path, { replace: true });
  }, [authReady, userId, pathname, navigate]);

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <header className="topbar">
          <span className="topbar-title">Chess Dashboard</span>
          {authReady && userId ? (
            <div className="dashboard-account">
              <NotificationBell key={userId} userId={userId} />
              <AuthButton />
            </div>
          ) : <AuthButton />}
        </header>

        <Routes>
          <Route path="/" element={<PageContent title="Home" />} />
          <Route path="/play" element={<PageContent title="Play" />} />
          <Route path="/analysis" element={<Suspense fallback={<p>Loading analysis…</p>}><AnalysisPage /></Suspense>} />
          <Route path="/play/computer" element={<ComputerPage />} />
          <Route path="/play/daily" element={<Suspense fallback={<p>Loading daily games…</p>}><DailyPage /></Suspense>} />
          <Route path="/play/960" element={<Suspense fallback={<p>Loading Chess960…</p>}><Chess960Page /></Suspense>} />
          <Route path="/play/online/:gameId?" element={<OnlinePage />} />
          <Route path="/puzzles" element={<Suspense fallback={<p>Loading puzzles…</p>}><PuzzlePage /></Suspense>} />
          <Route path="/learn" element={<Suspense fallback={<p>Loading lessons…</p>}><LearnPage /></Suspense>} />
          <Route path="/watch/:gameId?" element={<WatchPage />} />
          <Route path="/community" element={<PageContent title="Community" />} />
          <Route path="/community/arena/:arenaId?/:gameId?" element={<Suspense fallback={<p>Loading arenas…</p>}><ArenaPage /></Suspense>} />
          <Route path="/community/swiss/:eventId?/:gameId?" element={<Suspense fallback={<p>Loading tournaments…</p>}><SwissPage /></Suspense>} />
          <Route path="/profile" element={<>
            {userId && <Link className="history-entry" to="/profile/history">Game history →</Link>}
            <ProfilePage />
          </>} />
          <Route path="/profile/history/:gameId?" element={<HistoryPage />} />
          <Route path="*" element={<PageContent title="Home" />} />
        </Routes>

        <footer className="mobile-footer">
          <a
            href="/CREDITS.md"
            target="_blank"
            rel="noopener noreferrer"
            className="mobile-credits-link"
          >
            Credits & Licences
          </a>
        </footer>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <SettingsProvider>
        <Layout />
      </SettingsProvider>
    </BrowserRouter>
  );
}
