import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "./supabase";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function request(body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const { data, error } = await supabase.functions.invoke("matchmaking", {
      body, signal: controller.signal,
    });
    if (error || !data) throw new Error("Matchmaking unavailable.");
    if (data.status === "matched" && uuid.test(data.gameId)) return data;
    if (["waiting", "already_waiting"].includes(data.status) &&
        typeof data.rated === "boolean" && uuid.test(data.ticketId) && Number.isInteger(data.initialSeconds) &&
        Number.isInteger(data.incrementSeconds)) return data;
    if (["cancelled", "expired"].includes(data.status)) return data;
    throw new Error("Unexpected matchmaking response.");
  } finally {
    clearTimeout(timeout);
  }
}

function leave(ticketId) {
  if (ticketId) void request({ action: "cancel", ticketId }).catch(() => {});
}

export function useMatchmaking() {
  const navigate = useNavigate();
  const current = useRef(null);
  const [search, setSearch] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => () => {
    const job = current.current;
    current.current = null;
    if (!job) return;
    clearTimeout(job.timer);
    if (!job.cancelling) leave(job.ticket);
  }, []);

  function finish(job, message) {
    clearTimeout(job.timer);
    current.current = null;
    setSearch(null);
    setNotice(message);
  }

  async function run(job) {
    if (current.current !== job || job.pending) return;
    job.pending = true;
    const action = !job.ticket ? "start" : job.cancelling ? "cancel" : "poll";
    try {
      const data = await request(action === "start"
        ? { action, timeControl: job.control, rated: job.rated }
        : { action, ticketId: job.ticket });
      if (current.current !== job) {
        if (action === "start" && data.status === "waiting") leave(data.ticketId);
        return;
      }

      // A committed match takes priority over a simultaneous cancellation.
      if (data.status === "matched") {
        finish(job, "");
        navigate("/play/online/" + data.gameId, { replace: true });
        return;
      }
      if (data.status === "cancelled" || data.status === "expired") {
        finish(job, job.cancelling ? "Search cancelled." : "Search expired. Please try again.");
        return;
      }

      job.ticket = data.ticketId;
      job.rated = data.rated;
      job.control = data.initialSeconds / 60 + "+" + data.incrementSeconds;
      if (data.status === "already_waiting") job.resumed = true;
      setNotice("");
      setSearch({
        control: job.control, rated: job.rated, since: job.since,
        resumed: job.resumed, cancelling: job.cancelling,
      });
      job.timer = setTimeout(() => run(job), job.cancelling ? 0 : 2500);
    } catch {
      if (current.current !== job) return;
      if (!job.ticket) {
        finish(job, "Search unconfirmed. Select Find Opponent again to check your queue.");
        return;
      }
      if (job.cancelling && action === "cancel") {
        job.cancelling = false;
        setSearch((prev) => ({ ...prev, cancelling: false, retryCancel: true }));
        setNotice("Cancellation unconfirmed. Retry to check whether you matched.");
        return;
      }
      setNotice(job.cancelling ? "" : "Connection interrupted. Retrying…");
      job.timer = setTimeout(() => run(job), job.cancelling ? 0 : 4000);
    } finally {
      job.pending = false;
    }
  }

  function start(control, rated = false) {
    if (current.current) return;
    const job = { control, rated, since: Date.now(), cancelling: false };
    current.current = job;
    setNotice("");
    setSearch({ control, rated, since: job.since });
    void run(job);
  }

  function cancel() {
    const job = current.current;
    if (!job || job.cancelling) return;
    job.cancelling = true;
    clearTimeout(job.timer);
    setNotice("");
    setSearch((prev) => ({ ...prev, cancelling: true }));
    // If start/poll is in flight, its response schedules cancellation.
    if (!job.pending) void run(job);
  }

  return { start, cancel, search, notice };
}
