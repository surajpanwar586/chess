import { lazy } from "react";
import { Label } from "../context/Language";
import { Link } from "react-router-dom";
import "./TournamentLinks.css";
import {HomePromotion} from "../components/HomePromotion";
const ChessBoard = lazy(() => import("../components/ChessBoard"));
const Friends = lazy(() => import("../components/Friends"));
const Clubs = lazy(() => import("../components/Clubs"));
const Leaderboard = lazy(() => import("../components/Leaderboard"));
const pageData = {
  Home: {
    subtitle: "Your chess journey starts here.",
    heading: "Welcome back, Champion.",
    description: "Ready to make your next winning move?",
  },
  Play: {
    subtitle: "Challenge yourself.",
    heading: "Play Chess",
    description: "Choose your opponent and start a new game.",
  },
  Puzzles: {
    subtitle: "Train your tactical vision.",
    heading: "Chess Puzzles",
    description: "Solve tactical challenges and sharpen your skills.",
  },
  Learn: {
    subtitle: "Improve your game.",
    heading: "Learn Chess",
    description: "Explore openings, strategies and endgame techniques.",
  },
  Watch: {
    subtitle: "Learn from the best.",
    heading: "Watch Chess",
    description: "Explore chess games, tournaments and highlights.",
  },
  Community: {
    subtitle: "Connect with chess players.",
    heading: "Chess Community",
    description: "Find friends and explore the leaderboards.",
  },
  Profile: {
    subtitle: "Your personal chess space.",
    heading: "Your Profile",
    description: "Track your progress and chess achievements.",
  },
};

export function PageContent({ title }) {
  const page = pageData[title];

  return (
    <section className="page-content">
      <div className="page-label"><Label>{page.subtitle}</Label></div>
      {title === "Play" && <a className="variants-link" href="/variants/index.html">Variants →</a>}
      <h1><Label>{page.heading}</Label></h1>
      <p><Label>{page.description}</Label></p>

    
{title === "Home" && (
  <>
    <div className="home-play-grid">
  <Link className="home-play-card online" to="/play">
    <span className="play-icon">♟</span>
    <span>
      <strong><Label>Play Online</Label></strong>
      <small><Label>Challenge players around the world</Label></small>
    </span>
    <span className="play-arrow">→</span>
  </Link>

  <Link className="home-play-card computer" to="/play/computer">
    <span className="play-icon">♞</span>
    <span>
      <strong><Label>Play Computer</Label></strong>
      <small><Label>Practice against AI opponents</Label></small>
    </span>
    <span className="play-arrow">→</span>
  </Link>
</div>

    <h2 className="home-section-title"><Label>Improve your game</Label></h2>

    <div className="home-feature-grid">
      <Link className="home-feature-card" to="/puzzles">
        <div className="feature-icon">🧩</div>
        <h3><Label>Daily Puzzles</Label></h3>
        <p><Label>Sharpen your tactics and solve chess challenges.</Label></p>
        <span><Label>Practice now →</Label></span>
      </Link>

      <Link className="home-feature-card" to="/learn">
        <div className="feature-icon">🎓</div>
        <h3><Label>Chess Lessons</Label></h3>
        <p><Label>Learn openings, strategies, and winning techniques.</Label></p>
        <span><Label>Start learning →</Label></span>
      </Link>
    </div>
    <HomePromotion/>
  </>
)}


      {title === "Play" && (
        <nav className="play-modes" aria-label="Game modes">
          <Link className="friend-link" to="/play/clock">Chess Clock →</Link>
            <Link className="friend-link" to="/play/odds">Odds Chess →</Link>
          <Link className="friend-link" to="/play/online"><Label>Play a Friend →</Label></Link>
          <Link className="friend-link" to="/play/daily"><Label>Daily Chess →</Label></Link>
          <Link className="friend-link" to="/play/960"><Label>Play Chess960 →</Label></Link>
        </nav>
      )}
      {title === "Play" && <ChessBoard />}

      {title === "Community" && (
          <nav className="tournament-links" aria-label="Community and tournaments">
          <Link to="/community/news">Chess News</Link>
          <Link to="/community/players">Players &amp; Ratings</Link>
          <Link to="/community/vote">Vote Chess</Link>
          <Link to="/community/forums">Forums →</Link>
          <Link to="/community/blogs">Blogs →</Link>
            <Link to="/community/simul">Simultaneous Chess →</Link>
          <Link to="/community/leagues">Weekly leagues →</Link>
          <Link to="/community/arena"><Label>Arena tournaments →</Label></Link>
          <Link to="/community/swiss"><Label>Swiss tournaments →</Label></Link>
        </nav>
      )}
      {title === "Community" && <Friends />}
      {title === "Community" && <Clubs />}
      {title === "Community" && <Leaderboard />}
      {title !== "Home" && title !== "Play" && title !== "Community" && (
        <div className="feature-card">
          <div className="feature-icon">♟</div>
          <h2>{title}</h2>
          <p><Label>{page.description}</Label></p>
          <button className="primary-button">
            Explore {title}
          </button>
        </div>
      )}
    </section>
  );
}
