
import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import Sidebar from "./components/Sidebar";
import { PageContent } from "./pages/ChessPages";
import ComputerPage from "./pages/ComputerPage";
import { useEffect } from "react";
import { testConnection } from "./utils/testSupabase";

import "./App.css";

function Layout() {
  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <header className="topbar">
          <span className="topbar-title">Chess Dashboard</span>
          <span className="user-avatar">S</span>
        </header>

        <Routes>
          <Route path="/" element={<PageContent title="Home" />} />
          <Route path="/play" element={<PageContent title="Play" />} />
          <Route path="/play/computer" element={<ComputerPage />} />
          <Route path="/puzzles" element={<PageContent title="Puzzles" />} />
          <Route path="/learn" element={<PageContent title="Learn" />} />
          <Route path="/watch" element={<PageContent title="Watch" />} />
          <Route path="/community" element={<PageContent title="Community" />} />
          <Route path="/profile" element={<PageContent title="Profile" />} />
          <Route path="*" element={<PageContent title="Home" />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  useEffect(() => {
    testConnection();
  }, []);

  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  );
}
