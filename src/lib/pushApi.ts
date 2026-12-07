// Phone / browser notifications (backend/src/modules/notifications). This device turns on with the
// browser's permission + a Web Push subscription (public/sw.js shows them); kinds can be muted per person.
import { useCallback, useEffect, useState } from "react";
import { apiGet, apiSend, useApiData } from "./apiData";

export type NotificationCategory = { id: string; label: string; description: string; on: boolean };
export type NotificationSettings = {
  configured: boolean;
  vapidKey?: string;
  categories: NotificationCategory[];
  devices: { _id: string; device?: string; createdAt: number; lastSentAt?: number }[];
};

export const notificationsApi = {
  mine: () => apiGet<NotificationSettings>("/notifications/me"),
  setCategory: (category: string, on: boolean) => apiSend<NotificationSettings>("PATCH", "/notifications/me", { category, on }),
  addDevice: (d: { endpoint: string; p256dh: string; auth: string; device?: string }) => apiSend<NotificationSettings>("POST", "/notifications/devices", d),
  removeDevice: (by: { endpoint?: string; id?: string }) => apiSend<NotificationSettings>("DELETE", "/notifications/devices", by),
  test: () => apiSend<{ sent: number; devices: number }>("POST", "/notifications/test", {}),
};

export const useNotificationSettings = () => useApiData("notifications:mine", notificationsApi.mine).data;

const b64ToBytes = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
};

/** "Chrome on Android", "Safari on iPhone"… shown in the device list. */
function deviceName() {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "this device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${browser} on ${os}`;
}

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** iPhone/iPad only allow notifications for the Hub added to the Home Screen and opened from its icon. */
export const needsHomeScreen = () =>
  typeof window !== "undefined" &&
  /iPhone|iPad/.test(navigator.userAgent) &&
  !window.matchMedia("(display-mode: standalone)").matches &&
  !(navigator as Navigator & { standalone?: boolean }).standalone;

async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/** This device's notification switch. `on` is null while checking. */
export function useThisDevicePush(vapidKey: string | null | undefined) {
  const supported = pushSupported();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supported) return;
    currentSubscription().then(s => setOn(!!s)).catch(() => setOn(false));
  }, [supported]);

  /** Throws a readable Error when it can't (no keys, permission denied…). */
  const enable = useCallback(async () => {
    if (!vapidKey) throw new Error("Notifications aren't set up on this Hub yet.");
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error("Notifications are blocked for the Hub. Allow them in your browser or phone settings, then try again.");
      }
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapidKey) }));
      const j = sub.toJSON();
      await notificationsApi.addDevice({ endpoint: sub.endpoint, p256dh: j.keys?.p256dh ?? "", auth: j.keys?.auth ?? "", device: deviceName() });
      setOn(true);
    } finally {
      setBusy(false);
    }
  }, [vapidKey]);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const sub = await currentSubscription();
      if (sub) {
        await notificationsApi.removeDevice({ endpoint: sub.endpoint }).catch(() => undefined);
        await sub.unsubscribe();
      }
      setOn(false);
    } finally {
      setBusy(false);
    }
  }, []);

  return { supported, on, busy, enable, disable };
}

/** On sign-out: stop this device getting the signed-out person's notifications. Best effort, quick. */
export async function forgetThisDevice() {
  if (!pushSupported()) return;
  try {
    const sub = await currentSubscription();
    if (!sub) return;
    await Promise.race([notificationsApi.removeDevice({ endpoint: sub.endpoint }), new Promise(r => setTimeout(r, 1500))]);
    await sub.unsubscribe();
  } catch {
    // Signing out must never fail because of this.
  }
}
