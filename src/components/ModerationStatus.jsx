import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "../utils/supabase";
import "./Moderation.css";

export default function ModerationStatus() {
  const { pathname } = useLocation();
  const [data, update] = useState(null);
  useEffect(() => {
    let active = true;
    let loading = false;
    async function check() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const result = await supabase.rpc("my_moderation");
        if (active && !result.error) update(result.data);
      } catch {
        // Display only. Database guards enforce restrictions independently.
      } finally {
        loading = false;
      }
    }
    check();
    const timer = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [pathname]);

  const profile = pathname === "/profile";
  const notices = data?.notices || [];
  if (!data?.banned && !(profile && (notices.length || data?.moderator))) return null;
  return <aside className="mod70" aria-label="Account notices">
    {data.banned && <p role="alert">Online play is restricted on this account.
      {!profile && <> <Link to="/profile">See account notices</Link></>}</p>}
    {profile && data.moderator && <Link className="mod-entry" to="/admin">Admin dashboard →</Link>}
    {profile && notices.length > 0 && <details open>
      <summary>Account notices</summary>
      {notices.map((n,i) => <p key={n.acted_at + i}>
        <strong>{{ warn: "Warning", ban: "Online play restricted", unban: "Online play restored" }[n.action]}</strong>
        {" · "}{new Date(n.acted_at).toLocaleString()}<br />{n.reason}
      </p>)}
    </details>}
  </aside>;
}
