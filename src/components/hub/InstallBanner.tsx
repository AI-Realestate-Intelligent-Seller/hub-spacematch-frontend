import { Share, Smartphone, X } from "lucide-react";
import { useState } from "react";
import { useInstall } from "@/lib/install";

const KEY = "hub-install-banner-hidden-until";
const QUIET_DAYS = 14;

// A slim "Install the app" bar above the phone tab bar, for people using the Hub in a phone browser.
// Hidden once installed, on computers, and for QUIET_DAYS after "Not now".
export function InstallBanner() {
  const { canPrompt, installed, platform, install } = useInstall();
  const [hidden, setHidden] = useState(() => {
    try { return Number(localStorage.getItem(KEY) || 0) > Date.now() || localStorage.getItem("hub-install-dismissed") === "1"; } catch { return false; }
  });
  const [steps, setSteps] = useState(false);

  if (installed || hidden || platform === "desktop") return null;
  // Android without the browser's install offer (already declined, or an in-app browser): nothing useful to show.
  if (platform === "android" && !canPrompt) return null;

  const later = () => {
    try { localStorage.setItem(KEY, String(Date.now() + QUIET_DAYS * 864e5)); } catch { /* private mode */ }
    setHidden(true);
  };

  return (
    <div className="fixed inset-x-3 z-40 md:hidden print:hidden" style={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
      role="region" aria-label="Install the Hub">
      <div className="flex items-center gap-3 rounded-2xl bg-[#0A0A0A] p-3 text-white shadow-lg">
        <img src="/icon-192.png" alt="" className="size-10 shrink-0 rounded-xl ring-1 ring-white/20" />
        <div className="min-w-0 flex-1 text-sm leading-snug">
          {steps ? (
            <>Tap <Share className="inline size-4 -mt-1" aria-label="Share" /> Share, then “Add to Home Screen”.</>
          ) : (
            <><span className="font-semibold">Install the Hub</span><span className="block text-[#cfc7b9]">Full-screen, from your home screen.</span></>
          )}
        </div>
        {!steps && (
          <button type="button" className="shrink-0 rounded-xl bg-[#9C7434] px-3 py-2 text-sm font-semibold"
            onClick={() => (canPrompt ? void install() : setSteps(true))}>
            <Smartphone className="inline size-4 mr-1 -mt-0.5" aria-hidden="true" />{canPrompt ? "Install" : "How"}
          </button>
        )}
        <button type="button" onClick={later} className="shrink-0 p-1 text-white/60" aria-label="Not now"><X className="size-4" /></button>
      </div>
    </div>
  );
}
