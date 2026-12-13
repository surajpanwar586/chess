
import { boardThemes } from "../utils/boardThemes";

export default function BoardSettings({
  boardTheme,
  setBoardTheme,
  soundEnabled,
  setSoundEnabled,
  showLegalMoves,
  setShowLegalMoves,
}) {
  return (
    <div className="board-settings">
      <h3>Board Settings</h3>

      <label>Board Theme</label>

      <div className="board-theme-grid">
        {Object.entries(boardThemes).map(([key, theme]) => (
          <button
            key={key}
            className={`theme-option ${
              boardTheme === key ? "active" : ""
            }`}
            onClick={() => setBoardTheme(key)}
          >
            <div className="theme-preview">
              {Array.from({ length: 8 }, (_, i) => (
                <span
                  key={i}
                  style={{
                    backgroundColor:
                      (Math.floor(i / 4) + i % 4) % 2
                        ? theme.dark
                        : theme.light,
                  }}
                />
              ))}
            </div>

            {theme.name}
          </button>
        ))}
      </div>

      <label className="settings-toggle">
        Sound effects
        <input
          type="checkbox"
          checked={soundEnabled}
          onChange={(e) =>
            setSoundEnabled(e.target.checked)
          }
        />
      </label>

      <label className="settings-toggle">
        Legal move dots
        <input
          type="checkbox"
          checked={showLegalMoves}
          onChange={(e) =>
            setShowLegalMoves(e.target.checked)
          }
        />
      </label>

      <button
        className="reset-settings"
        onClick={() => {
          setBoardTheme("green");
          setSoundEnabled(true);
          setShowLegalMoves(true);
        }}
      >
        Reset to default
      </button>
    </div>
  );
}
