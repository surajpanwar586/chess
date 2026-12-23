const key = "chess.pendingInvite.v1";
const maxAge = 15 * 60 * 1000;
const onlinePath = /^\/play\/online(?:\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})?$/i;

// Capture only a boolean before the auth client removes the callback parameters.
export function isLoginReturn({ pathname, search, hash }) {
  if (pathname !== "/") return false;
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.slice(1));
  if (query.has("error") || fragment.has("error")) return false;
  return Boolean(query.get("code") || fragment.get("access_token"));
}

export const returningFromLogin = isLoginReturn(window.location);

export function clearInviteReturn() {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Storage may be disabled. Authentication can still proceed.
  }
}

export function rememberInviteReturn() {
  clearInviteReturn();
  const path = window.location.pathname.replace(/\/$/, "");
  if (!onlinePath.test(path)) return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify({ path, at: Date.now() }));
  } catch {
    // The invitation can still be reopened manually after login.
  }
}

export function takeInviteReturn() {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    window.sessionStorage.removeItem(key);
    const { path, at } = JSON.parse(raw);
    const age = Date.now() - at;
    if (typeof path !== "string" || !onlinePath.test(path) ||
        !Number.isFinite(at) || age < 0 || age >= maxAge) return null;
    return path;
  } catch {
    return null;
  }
}
