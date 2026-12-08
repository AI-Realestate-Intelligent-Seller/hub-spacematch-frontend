// Admin "View as" an account (backend: modules/users/view-as.service.ts). The admin panel opens /view-as#<token>
// in a new tab. The token lives only in this tab's sessionStorage, so closing the tab or the browser forgets it;
// the tab also tells the API it closed, and the API expires a token that stops being used. Read-only: the
// API refuses changes, and this client doesn't even send them.
const KEY = "hub-view-as";
const PING_MS = 60_000;

const API_BASE = `${import.meta.env.VITE_API_URL?.trim().replace(/\/$/, "") ?? ""}/api/v1`;

/** Call once before the app renders: picks the token out of the URL (and removes it from the address bar). */
export function captureViewAsToken() {
  if (typeof window === "undefined") return;
  if (window.location.pathname === "/view-as") {
    const token = window.location.hash.slice(1);
    if (/^[A-Za-z0-9_-]{43}$/.test(token)) sessionStorage.setItem(KEY, token);
    window.history.replaceState(null, "", "/home");
  }
  if (viewAsToken()) startViewAsLifecycle();
}

export function viewAsToken(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export const isViewingAs = () => !!viewAsToken();

/** Extra header for API calls in a "View as" tab (the cookie is still the admin's own sign-in). */
export function viewAsHeaders(): Record<string, string> {
  const token = viewAsToken();
  return token ? { "x-view-as": token } : {};
}

function sendEnd(reason: "closed" | "ended") {
  const token = viewAsToken();
  if (!token) return;
  const body = JSON.stringify({ token, reason });
  if (reason === "closed" && navigator.sendBeacon) {
    navigator.sendBeacon(`${API_BASE}/view-as/end`, new Blob([body], { type: "text/plain" }));
    return;
  }
  void fetch(`${API_BASE}/view-as/end`, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
}

let started = false;
function startViewAsLifecycle() {
  if (started) return;
  started = true;
  // Closing the tab: the API ends the view within seconds (a reload picks it up again straight away).
  window.addEventListener("pagehide", () => sendEnd("closed"));
  // Keep it alive while the tab is open; an abandoned token expires on its own.
  window.setInterval(() => {
    if (!viewAsToken()) return;
    void fetch(`${API_BASE}/users/me`, { credentials: "include", headers: { Accept: "application/json", ...viewAsHeaders() } }).catch(() => undefined);
  }, PING_MS);
}

/** "End view" button: ends it on the API, forgets the token and closes the tab (or leaves a note if it can't). */
export function endViewAs() {
  sendEnd("ended");
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
  window.close();
  window.location.replace("/view-as-ended");
}

/** The API said the view is over (expired, ended elsewhere, account restored/deleted). */
export function forgetViewAs() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
}
