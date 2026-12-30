import { Label } from "../context/Language";
import { NavLink } from "react-router-dom";

const menuItems = [
  { name: "Home", path: "/", icon: "⌂" },
  { name: "Play", path: "/play", icon: "♟" },
  { name: "Puzzles", path: "/puzzles", icon: "♞" },
  { name: "Learn", path: "/learn", icon: "▤" },
  { name: "Watch", path: "/watch", icon: "▷" },
  { name: "Community", path: "/community", icon: "♧" },
  { name: "Profile", path: "/profile", icon: "◉" },
];

export default function Sidebar() {
  return (
    <>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">♞</span>
          <span>
            CHESS<span className="brand-highlight">MASTER</span>
          </span>
        </div>

        <p className="menu-heading"><Label>MENU</Label></p>

        <nav className="menu">
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) =>
                `menu-link ${isActive ? "active" : ""}`
              }
            >
              <span className="menu-icon">{item.icon}</span>
              <span><Label>{item.name}</Label></span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="online-dot"></span>
          <span><Label>Ready to play</Label></span>
        </div>

        <a
          href="/CREDITS.md"
          target="_blank"
          rel="noopener noreferrer"
          className="credits-link"
        >
          <Label>Credits & Licences</Label>
        </a>
      </aside>

      <nav className="mobile-nav">
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/"}
            className={({ isActive }) =>
              `mobile-link ${isActive ? "active" : ""}`
            }
          >
            <span>{item.icon}</span>
            <small><Label>{item.name}</Label></small>
          </NavLink>
        ))}
      </nav>
    </>
  );
}