// "Add to Home Screen" (PWA install), shared by the Home step, the phone banner and Settings.
// Chrome / Edge / Samsung fire `beforeinstallprompt` once, often before any page that offers Install has mounted,
// so it is caught here at start-up (initInstall, from main.tsx) and kept. iPhone and iPad have no install prompt:
// they get the Share → "Add to Home Screen" steps instead.
import { useSyncExternalStore } from "react";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
export type InstallPlatform = "ios" | "android" | "desktop";

let deferred: InstallPrompt | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(fn => fn());

export function initInstall(): void {
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault(); // our own button shows it instead of the browser's mini-bar
    deferred = e as InstallPrompt;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installed = true;
    try { localStorage.setItem("hub-install-dismissed", "1"); } catch { /* private mode */ }
    emit();
  });
}

/** Opened from the home-screen icon (any browser), not in a browser tab. */
export function isStandalone(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches
    || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

export function installPlatform(): InstallPlatform {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; a Mac with a touch screen is an iPad.
  if (/iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/android/i.test(ua)) return "android";
  return "desktop";
}

/** Shows the browser's install dialog when it offered one. True if the person accepted. */
export async function promptInstall(): Promise<boolean> {
  const evt = deferred;
  if (!evt) return false;
  deferred = null; // a prompt can only be used once
  emit();
  await evt.prompt();
  const { outcome } = await evt.userChoice.catch(() => ({ outcome: "dismissed" as const }));
  return outcome === "accepted";
}

const subscribe = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); };
const snapshot = () => `${deferred ? 1 : 0}${installed ? 1 : 0}`;

export function useInstall() {
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return {
    /** A one-tap Install button can be shown (Chrome, Edge, Samsung Internet). */
    canPrompt: !!deferred,
    installed: installed || isStandalone(),
    platform: installPlatform(),
    install: promptInstall,
  };
}
