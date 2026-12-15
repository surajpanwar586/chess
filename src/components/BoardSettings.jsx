
import { pieceThemes } from "../utils/pieceThemes";
import { boardThemes } from "../utils/boardThemes";

export default function BoardSettings({
  boardTheme,
  setBoardTheme,
  soundEnabled,
  setSoundEnabled,
  showLegalMoves,
  setShowLegalMoves,
  pieceTheme,
  setPieceTheme,

  canEditSettings,
  isAuthenticated,
  settingsStatus,
  settingsError,
  saveStatus,
  saveError,
  retrySettingsLoad,
  retrySettingsSave,
  onReset,
}) {
  return (
    <div className="board-settings">
      <h3>Board Settings</h3>

      {/* Settings synchronization feedback */}
      <div className="settings-sync">
        {settingsStatus === "loading" && (
          <p role="status">
            Loading settings...
          </p>
        )}

        {settingsStatus === "error" && (
          <div className="settings-sync-error">
            <p role="alert">
              {settingsError || "Unable to load settings."}
            </p>

            <button
              type="button"
              onClick={retrySettingsLoad}
            >
              Retry loading
            </button>
          </div>
        )}

        {settingsStatus === "ready" && (
          <>
            <p className="settings-storage-info">
              {isAuthenticated
                ? "Settings are saved to your account."
                : "Settings are saved in this browser."}
            </p>

            {saveStatus === "saving" && (
              <p role="status">
                Saving settings...
              </p>
            )}

            {saveStatus === "saved" && (
              <p
                role="status"
                className="settings-sync-success"
              >
                Settings saved
              </p>
            )}

            {saveStatus === "error" && (
              <div className="settings-sync-error">
                <p role="alert">
                  {saveError || "Unable to save settings."}
                </p>

                <button
                  type="button"
                  onClick={retrySettingsSave}
                >
                  Retry saving
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <label>Board Theme</label>

      <div className="board-theme-grid">
        {Object.entries(boardThemes).map(([key, theme]) => (
          <button
            key={key}
            type="button"
            className={`theme-option ${
              boardTheme === key ? "active" : ""
            }`}
            onClick={() => setBoardTheme(key)}
            aria-pressed={boardTheme === key}
            disabled={!canEditSettings}
          >
            <div className="theme-preview">
              {Array.from({ length: 8 }, (_, i) => (
                <span
                  key={i}
                  style={{
                    backgroundColor:
                      (Math.floor(i / 4) + i % 2) % 2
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

      <h4>Piece Design</h4>

      <div className="piece-theme-grid">
        {Object.entries(pieceThemes).map(([key, name]) => (
          <button
            key={key}
            type="button"
            className={`piece-theme-option ${
              pieceTheme === key ? "active" : ""
            }`}
            onClick={() => setPieceTheme(key)}
            aria-pressed={pieceTheme === key}
            disabled={!canEditSettings}
          >
            <div className="piece-theme-preview">
              <img
                src={`/pieces/${key}/wK.svg`}
                alt="White king"
              />

              <img
                src={`/pieces/${key}/bN.svg`}
                alt="Black knight"
              />
            </div>

            <span>{name}</span>
          </button>
        ))}
      </div>

      <label className="settings-toggle">
        Sound effects

        <input
          type="checkbox"
          checked={soundEnabled}
          disabled={!canEditSettings}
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
          disabled={!canEditSettings}
          onChange={(e) =>
            setShowLegalMoves(e.target.checked)
          }
        />
      </label>

      <button
        type="button"
        className="reset-settings"
        onClick={onReset}
        disabled={!canEditSettings}
      >
        Reset to default
      </button>
    </div>
  );
}
