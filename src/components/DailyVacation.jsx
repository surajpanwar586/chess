import { useEffect, useState } from "react";
import { supabase } from "../utils/supabase";

export default function DailyVacation({ onBooked }) {
  const [booking, setBooking] = useState(null);
  const [days, choose] = useState(1);
  const [busy, setBusy] = useState(false);
  const [attempt, refresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const { data, error } = await supabase.rpc("daily_vacation", { p_days: 0 }).abortSignal(controller.signal);
        if (error || !Number.isInteger(data?.remaining)) throw new Error();
        if (!controller.signal.aborted) setBooking(data);
      } catch {
        if (!controller.signal.aborted) setBooking(false);
      }
    }
    load();
    return () => controller.abort();
  }, [attempt]);

  async function book() {
    if (busy || !window.confirm("Use " + days + " vacation day(s) now? These days cannot be refunded.")) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("daily_vacation", { p_days: days });
      if (error || !data?.until) throw new Error();
      setBooking(data);
      choose(1);
      onBooked();
    } catch {
      setBooking(false);
    } finally {
      setBusy(false);
    }
  }

  return <section aria-label="Vacation">
    <div className="arena-row">
      <h2>Vacation</h2>
      <button disabled={busy} onClick={() => { choose(1); setBooking(null); refresh(n => n + 1); onBooked(); }}>Check balance</button>
    </div>
    <p>Seven days per calendar year (UTC). Each day pauses your Daily Chess turns for 24 hours, including new turns. Opponents still play. Expired turns and invitations are not protected.</p>
    {booking === null ? <p role="status">Checking vacation days…</p> :
      !booking ? <p role="alert">Vacation status unknown. Check your balance before trying again.</p> : <>
        <strong>{booking.remaining} of 7 days left</strong>
        {booking.until ? <p role="status">Vacation active until {new Date(booking.until).toLocaleString()} (local time). Your clocks resume automatically.</p> :
          booking.remaining > 0 && <div className="arena-row">
            <label>Vacation length
              <select disabled={busy} value={days} onChange={e => choose(Number(e.target.value))}>
                {Array.from({ length: booking.remaining }, (_, i) =>
                  <option key={i} value={i+1}>{i+1} {i ? "days" : "day"}</option>)}
              </select>
            </label>
            <button disabled={busy} onClick={book}>{busy ? "Starting…" : "Start vacation"}</button>
          </div>}
      </>}
  </section>;
}
