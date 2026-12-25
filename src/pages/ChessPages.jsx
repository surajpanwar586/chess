import { Link } from "react-router-dom";
import ChessBoard from "../components/ChessBoard";
import Leaderboard from "../components/Leaderboard";
import Friends from "../components/Friends";
import "./TournamentLinks.css";
import Clubs from "../components/Clubs";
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
      <div className="page-label">{page.subtitle}</div>
      <h1>{page.heading}</h1>
      <p>{page.description}</p>

    
{title === "Home" && (
  <>
    <div className="home-play-grid">
  <button
    className="home-play-card online"
    onClick={() => window.location.href = "/play"}
  >
    <span className="play-icon">♟</span>
    <span>
      <strong>Play Online</strong>
      <small>Challenge players around the world</small>
    </span>
    <span className="play-arrow">→</span>
  </button>

  <button
    className="home-play-card computer"
    onClick={() => window.location.href = "/play/computer"}
  >
    <span className="play-icon">♞</span>
    <span>
      <strong>Play Computer</strong>
      <small>Practice against AI opponents</small>
    </span>
    <span className="play-arrow">→</span>
  </button>
</div>

    <h2 className="home-section-title">Improve your game</h2>

    <div className="home-feature-grid">
      <div className="home-feature-card"
        onClick={() => window.location.href = "/puzzles"}>
        <div className="feature-icon">🧩</div>
        <h3>Daily Puzzles</h3>
        <p>Sharpen your tactics and solve chess challenges.</p>
        <span>Practice now →</span>
      </div>

      <div className="home-feature-card"
        onClick={() => window.location.href = "/learn"}>
        <div className="feature-icon">🎓</div>
        <h3>Chess Lessons</h3>
        <p>Learn openings, strategies, and winning techniques.</p>
        <span>Start learning →</span>
      </div>
    </div>
  </>
)}


      {title === "Play" && (
        <Link className="friend-link" to="/play/online">Play a Friend →</Link>
      )}
      {title === "Play" && <Link className="friend-link" to="/play/daily">Daily Chess →</Link>}
      {title === "Play" && <Link className="friend-link" to="/play/960">Play Chess960 →</Link>}
      {title === "Play" && <ChessBoard />}

      {title === "Community" && (
        <nav className="tournament-links" aria-label="Tournaments">
          <Link to="/community/arena">Arena tournaments →</Link>
          <Link to="/community/swiss">Swiss tournaments →</Link>
        </nav>
      )}
      {title === "Community" && <Friends />}
      {title === "Community" && <Clubs />}
      {title === "Community" && <Leaderboard />}
      {title !== "Home" && title !== "Play" && title !== "Community" && (
        <div className="feature-card">
          <div className="feature-icon">♟</div>
          <h2>{title}</h2>
          <p>{page.description}</p>
          <button className="primary-button">
            Explore {title}
          </button>
        </div>
      )}
    </section>
  );
}
