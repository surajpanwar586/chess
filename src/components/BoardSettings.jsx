import { useState } from "react";
import { Label } from "../context/Language";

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
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState(null);
  function togglePicker(name) {
    setPicker(current => current === name ? null : name);
  }

  return (
    <div className="board-settings">
      <h3>
        <button className="settings-heading" type="button" aria-expanded={open}
          onClick={() => { setOpen(!open); setPicker(null); }}>
          <Label>Board Settings</Label>
        </button>
      </h3>
      <div hidden={!open}>

      {/* Settings synchronization feedback */}
      <div className="settings-sync">
        {settingsStatus === "loading" && (
          <p role="status">
            <Label>Loading settings...</Label>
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
              <Label>Retry loading</Label>
            </button>
          </div>
        )}

        {settingsStatus === "ready" && (
          <>
            <p className="settings-storage-info">
              <Label>{isAuthenticated
                ? "Settings are saved to your account."
                : "Settings are saved in this browser."}</Label>
            </p>

            {saveStatus === "saving" && (
              <p role="status">
                <Label>Saving settings...</Label>
              </p>
            )}

            {saveStatus === "saved" && (
              <p
                role="status"
                className="settings-sync-success"
              >
                <Label>Settings saved</Label>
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
                  <Label>Retry saving</Label>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="settings-pickers">
        <button type="button" aria-expanded={picker === "board"} onClick={() => togglePicker("board")}>
          <Label>Board Theme</Label>
          <small aria-hidden="true"><Label>{boardThemes[boardTheme]?.name}</Label></small>
        </button>
        <button type="button" aria-expanded={picker === "piece"} onClick={() => togglePicker("piece")}>
          <Label>Piece Design</Label>
          <small aria-hidden="true">{pieceThemes[pieceTheme]}</small>
        </button>
      </div>

      <div className="board-theme-grid" hidden={picker !== "board"}>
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

            <Label>{theme.name}</Label>
          </button>
        ))}
      </div>

      <div className="piece-theme-grid" hidden={picker !== "piece"}>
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
                alt=""
              />

              <img
                src={`/pieces/${key}/bN.svg`}
                alt=""
              />
            </div>

            <span>{name}</span>
          </button>
        ))}
      </div>

      <label className="settings-toggle">
        <Label>Sound effects</Label>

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
        <Label>Legal move dots</Label>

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
        <Label>Reset to default</Label>
      </button>
      </div>
    </div>
  );
}
