
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { supabase } from "../utils/supabase";

import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  readGuestSettings,
  writeGuestSettings,
} from "../utils/settings";

import {
  initializeAccountSettings,
  saveAccountSettings,
  toDatabasePatch,
} from "../utils/accountSettings";

import { SettingsContext } from "./useSettings";

export function SettingsProvider({ children }) {
  // Independent guest settings.
  const [guestSettings, setGuestSettings] = useState(
    () => readGuestSettings()
  );

  const guestSettingsRef = useRef(guestSettings);
  const [guestError, setGuestError] = useState("");

  // Authentication state.
  const [authState, setAuthState] = useState({
    ready: false,
    userId: null,
  });

  const authStateRef = useRef(authState);

  // Account settings state.
  const [accountState, setAccountState] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const accountWorkRef = useRef(null);

  // Serialize database operations separately for each user.
  const accountQueuesRef = useRef(new Map());

  const enqueueAccountTask = useCallback(
    (userId, task) => {
      const queues = accountQueuesRef.current;

      const previous =
        queues.get(userId) ?? Promise.resolve();

      const next = previous.then(task);

      const settled = next.catch(() => undefined);

      queues.set(userId, settled);

      settled.then(() => {
        if (queues.get(userId) === settled) {
          queues.delete(userId);
        }
      });

      return next;
    },
    []
  );

  // Check whether account work still belongs
  // to the currently authenticated session.
  const isCurrentAccount = useCallback((work) => {
    return (
      accountWorkRef.current === work &&
      authStateRef.current === work.scope
    );
  }, []);

  // Publish account state without exposing mutable
  // synchronization internals to React components.
  const publishAccount = useCallback(
    (work, saveStatus, saveError = "") => {
      if (!isCurrentAccount(work)) {
        return;
      }

      setAccountState({
        scope: work.scope,
        settings: work.settings,
        status: "ready",
        error: "",
        saveStatus,
        saveError,
      });
    },
    [isCurrentAccount]
  );

  // Track authentication changes.
  useEffect(() => {
    let active = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;

        const userId = session?.user?.id ?? null;
        const previous = authStateRef.current;

        // Ignore repeated events for the same user.
        if (
          previous.ready &&
          previous.userId === userId
        ) {
          return;
        }

        const next = {
          ready: true,
          userId,
        };

        // Immediately invalidate the previous account.
        authStateRef.current = next;
        accountWorkRef.current = null;

        setAuthState(next);
      }
    );

    return () => {
      active = false;
      accountWorkRef.current = null;
      subscription.unsubscribe();
    };
  }, []);

  // Load or initialize account settings.
  useEffect(() => {
    if (!authState.ready || !authState.userId) {
      return;
    }

    if (authStateRef.current !== authState) {
      return;
    }

    let active = true;
    const scope = authState;

    async function loadSettings() {
      if (
        !active ||
        authStateRef.current !== scope
      ) {
        return;
      }

      try {
        const settings =
          await initializeAccountSettings(
            scope.userId,
            guestSettingsRef.current
          );

        if (
          !active ||
          authStateRef.current !== scope
        ) {
          return;
        }

        const work = {
          scope,
          settings,
          pending: {},
          running: false,
        };

        accountWorkRef.current = work;

        publishAccount(work, "idle");
      } catch (error) {
        if (
          !active ||
          authStateRef.current !== scope
        ) {
          return;
        }

        setAccountState({
          scope,
          settings: null,
          status: "error",
          error:
            error?.message ||
            "Unable to load account settings.",
          saveStatus: "idle",
          saveError: "",
        });
      }
    }

    enqueueAccountTask(
      scope.userId,
      loadSettings
    );

    return () => {
      active = false;
    };
  }, [
  authState,
  loadAttempt,
  enqueueAccountTask,
  publishAccount,
]);

  // Update guest settings without modifying Supabase.
  const updateGuestSettings = useCallback((changes) => {
    const auth = authStateRef.current;

    if (!auth.ready || auth.userId) {
      return false;
    }

    if (
      !changes ||
      typeof changes !== "object" ||
      Array.isArray(changes)
    ) {
      return false;
    }

    const next = normalizeSettings({
      ...guestSettingsRef.current,
      ...changes,
    });

    guestSettingsRef.current = next;

    setGuestSettings(next);

    const saved = writeGuestSettings(next);

    setGuestError(
      saved
        ? ""
        : "Unable to save settings in this browser."
    );

    return saved;
  }, []);

  // Process pending account changes sequentially.
  const flushAccountSettings = useCallback(
    (work) => {
      if (
        !isCurrentAccount(work) ||
        work.running
      ) {
        return;
      }

      work.running = true;

      enqueueAccountTask(
        work.scope.userId,
        async () => {
          try {
            while (
              isCurrentAccount(work) &&
              Object.keys(work.pending).length > 0
            ) {
              // Take the current batch of changes.
              const patch = work.pending;

              work.pending = {};

              try {
                await saveAccountSettings(
                  work.scope.userId,
                  patch
                );
              } catch (error) {
                if (!isCurrentAccount(work)) {
                  return;
                }

                // Preserve unsaved changes.
                // Newer changes take priority.
                work.pending = {
                  ...patch,
                  ...work.pending,
                };

                publishAccount(
                  work,
                  "error",
                  error?.message ||
                    "Unable to save account settings."
                );

                return;
              }

              // Never apply a response from an
              // outdated authentication session.
              if (!isCurrentAccount(work)) {
                return;
              }
            }

            if (isCurrentAccount(work)) {
              publishAccount(work, "saved");
            }
          } finally {
            work.running = false;
          }
        }
      );
    },
    [
      enqueueAccountTask,
      isCurrentAccount,
      publishAccount,
    ]
  );

  // Shared update function for guests and accounts.
  const updateSettings = useCallback(
    (changes) => {
      const auth = authStateRef.current;

      if (
        !auth.ready ||
        auth !== authState
      ) {
        return false;
      }

      // Validate all requested changes.
      try {
        toDatabasePatch(changes);
      } catch {
        return false;
      }

      // Guest mode.
      if (!auth.userId) {
        return updateGuestSettings(changes);
      }

      // Authenticated mode.
      const work = accountWorkRef.current;

      if (
        !work ||
        !isCurrentAccount(work)
      ) {
        return false;
      }

      // Send only values that actually changed.
      const changed = Object.fromEntries(
        Object.entries(changes).filter(
          ([key, value]) =>
            work.settings[key] !== value
        )
      );

      if (Object.keys(changed).length === 0) {
        return true;
      }

      // Update the interface immediately.
      work.settings = normalizeSettings({
        ...work.settings,
        ...changed,
      });

      // Merge pending changes.
      work.pending = {
        ...work.pending,
        ...changed,
      };

      publishAccount(work, "saving");

      flushAccountSettings(work);

      return true;
    },
    [
      authState,
      updateGuestSettings,
      isCurrentAccount,
      publishAccount,
      flushAccountSettings,
    ]
  );


// Retry a failed account settings load.
const retrySettingsLoad = useCallback(() => {
  const auth = authStateRef.current;

  if (
    !auth.ready ||
    !auth.userId ||
    auth !== authState ||
    accountState?.scope !== auth ||
    accountState.status !== "error"
  ) {
    return false;
  }

  accountWorkRef.current = null;

  // Return to the loading state.
  setAccountState(null);

  setLoadAttempt((previous) => previous + 1);

  return true;
}, [authState, accountState]);

// Retry failed guest or account settings saves.
const retrySettingsSave = useCallback(() => {
  const auth = authStateRef.current;

  if (!auth.ready || auth !== authState) {
    return false;
  }

  // Retry guest localStorage persistence.
  if (!auth.userId) {
    const saved = writeGuestSettings(
      guestSettingsRef.current
    );

    setGuestError(
      saved
        ? ""
        : "Unable to save settings in this browser."
    );

    return saved;
  }

  // Retry pending account changes.
  const work = accountWorkRef.current;

  if (
    !work ||
    !isCurrentAccount(work) ||
    work.running ||
    Object.keys(work.pending).length === 0
  ) {
    return false;
  }

  publishAccount(work, "saving");

  flushAccountSettings(work);

  return true;
}, [
  authState,
  isCurrentAccount,
  publishAccount,
  flushAccountSettings,
]);


  // Expose settings for the current user.
  const value = useMemo(() => {
    const account =
      accountState?.scope === authState
        ? accountState
        : null;

    const isAuthenticated = Boolean(
      authState.userId
    );

    let settings = DEFAULT_SETTINGS;
    let settingsStatus = "loading";
    let settingsError = "";
    let saveStatus = "idle";
let saveError = "";

if (authState.ready) {
  if (!isAuthenticated) {
    settings = guestSettings;
    settingsStatus = "ready";
    saveStatus = guestError ? "error" : "idle";
    saveError = guestError;
  } else if (account) {
        settings =
          account.settings ?? DEFAULT_SETTINGS;

        settingsStatus = account.status;
        settingsError = account.error;
        saveStatus = account.saveStatus;
        saveError = account.saveError;
      }
    }

    return {
      settings,
      guestSettings,

      authReady: authState.ready,
      userId: authState.userId,
      isAuthenticated,

      settingsStatus,
      settingsError,
      saveStatus,
      saveError,

      canEditSettings:
        settingsStatus === "ready",

        updateGuestSettings,
  updateSettings,

  retrySettingsLoad,
  retrySettingsSave,
};
}, [
  authState,
  accountState,
  guestSettings,
  guestError,
  updateGuestSettings,
  updateSettings,
  retrySettingsLoad,
  retrySettingsSave,
]);

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}
