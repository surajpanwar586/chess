import { Label } from "../context/Language";
import { useEffect, useState } from "react";
import { supabase } from "../utils/supabase";
import {
  signInWithGoogle,
  signOut,
  getSession,
} from "../utils/auth";

export default function AuthButton() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let authEventSeen = false;

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        if (active) {
          authEventSeen = true;
          setUser(session?.user ?? null);
          setLoading(false);
        }
      });

    getSession()
      .then((session) => {
        if (active && !authEventSeen) {
          setUser(session?.user ?? null);
        }
      })
      .catch((err) => {
        if (active && !authEventSeen) setError(err.message);
      })
      .finally(() => {
        if (active && !authEventSeen) setLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleLogin() {
    setBusy(true);
    setError("");

    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    setError("");

    try {
      await signOut();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <span>Loading...</span>;
  }

  return (
    <div className="auth-container">
      {user ? (
        <>
          <div className="auth-user">
            {user.user_metadata?.avatar_url ? (
              <img
                className="auth-avatar"
                src={user.user_metadata.avatar_url}
                alt="User avatar"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="user-avatar">
                {(user.email || "U")[0].toUpperCase()}
              </span>
            )}

            <span className="auth-name">
              {user.user_metadata?.full_name || user.email}
            </span>
          </div>

          <button
            className="auth-logout-button"
            onClick={handleLogout}
            disabled={busy}
          >
            <Label>{busy ? "Signing out..." : "Logout"}</Label>
          </button>
        </>
      ) : (
        <button
          className="auth-login-button"
          onClick={handleLogin}
          disabled={busy}
        >
          <Label>{busy ? "Signing in..." : "Sign in with Google"}</Label>
        </button>
      )}

      {error && (
        <span className="auth-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}