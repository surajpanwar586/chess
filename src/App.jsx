
import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import Sidebar from "./components/Sidebar";
import { PageContent } from "./pages/ChessPages";
import ComputerPage from "./pages/ComputerPage";
import ProfilePage from "./pages/ProfilePage";
import AuthButton from "./components/AuthButton";
import { SettingsProvider } from "./context/SettingsContext";
import "./utils/supabase";

import "./App.css";

function Layout() {
  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <header className="topbar">
          <span className="topbar-title">Chess Dashboard</span>
          <AuthButton />
        </header>

        <Routes>
          <Route path="/" element={<PageContent title="Home" />} />
          <Route path="/play" element={<PageContent title="Play" />} />
          <Route path="/play/computer" element={<ComputerPage />} />
          <Route path="/puzzles" element={<PageContent title="Puzzles" />} />
          <Route path="/learn" element={<PageContent title="Learn" />} />
          <Route path="/watch" element={<PageContent title="Watch" />} />
          <Route path="/community" element={<PageContent title="Community" />} />
          <Route path="/profile" element={<ProfilePage />} />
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
