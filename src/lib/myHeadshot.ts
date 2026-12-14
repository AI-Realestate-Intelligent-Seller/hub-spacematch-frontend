// The signed-in person's headshot (Settings › Profile) for the account picture in the Hub and admin top bars.
import { useEffect, useState } from "react";
import { usersApi } from "./authApi";

const listeners = new Set<(url: string | null) => void>();

/** Call after a new headshot upload so the top bars show it straight away. */
export function headshotChanged(url: string) {
  for (const l of listeners) l(url);
}

/** Signed URL of your headshot, or null (none, still loading, or it failed: show initials). Call failed() from the img's onError. */
export function useMyHeadshot(userId: string | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(null);
    if (!userId) return;
    let current = true;
    usersApi.cmaHeadshot().then(r => { if (current) setUrl(r.url); }).catch(() => {});
    listeners.add(setUrl);
    return () => { current = false; listeners.delete(setUrl); };
  }, [userId]);
  return { url, failed: () => setUrl(null) };
}
