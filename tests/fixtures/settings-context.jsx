
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";

import {
  SettingsProvider,
} from "../../src/context/SettingsContext";

import {
  useSettings,
} from "../../src/context/useSettings";

export function SettingsProbe() {  const context = useSettings();

  useEffect(() => {
    window.__settingsActions = context;

    return () => {
      delete window.__settingsActions;
    };
  }, [context]);

  return (
    <pre data-testid="settings-state">
      {JSON.stringify(context)}
    </pre>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <SettingsProvider>
      <SettingsProbe />
    </SettingsProvider>
  </StrictMode>
);
