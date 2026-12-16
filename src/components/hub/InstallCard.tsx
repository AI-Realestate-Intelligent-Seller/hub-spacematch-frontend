import { Share, Smartphone, SquarePlus, X } from "lucide-react";
import { useState } from "react";
import { useInstall } from "@/lib/install";

// "Add to Home Screen" helper: Chrome / Edge / Samsung get a one-tap Install, iPhone and iPad get the Share steps.
// `dismissible` adds the ✕ (Home's "Start here" step); Settings shows it without.
export function InstallCard({ dismissible = true }: { dismissible?: boolean }) {
  const { canPrompt, installed, platform, install } = useInstall();
  const [hidden, setHidden] = useState(() => dismissible && localStorage.getItem("hub-install-dismissed") === "1");

  if (installed) {
    return dismissible ? null : (
      <p className="text-sm text-stone-600">The Hub is on this device's home screen. Open it from there for the full-screen app.</p>
    );
  }
  if (hidden) return null;
  const dismiss = () => { localStorage.setItem("hub-install-dismissed", "1"); setHidden(true); };

  return (
    <div className="relative flex flex-wrap items-center gap-4 rounded-2xl bg-[#0A0A0A] p-4 pr-9 text-white">
      <img src="/icon-192.png" alt="" className="size-12 rounded-xl ring-1 ring-white/20" />
      <div className="min-w-0 flex-1 basis-48">
        <div className="font-semibold">Put the Hub on your phone</div>
        <div className="text-sm text-[#cfc7b9]">
          {canPrompt ? "One tap: opens full-screen like an app." : platform === "ios" ? (
            <>Tap <Share className="inline size-4 -mt-1" aria-label="Share" /> Share, then <SquarePlus className="inline size-4 -mt-1" aria-hidden="true" /> “Add to Home Screen”.</>
          ) : platform === "android" ? (
            <>Open the browser menu <span aria-hidden="true">⋮</span>, then “Add to Home screen” or “Install app”.</>
          ) : (
            <>Open this page on your phone, then add it to the home screen.</>
          )}
        </div>
      </div>
      {canPrompt && (
        <button type="button" onClick={() => void install()} className="rounded-xl bg-[#9C7434] px-4 py-2 text-sm font-semibold">
          <Smartphone className="inline size-4 mr-1 -mt-0.5" />Install
        </button>
      )}
      {dismissible && (
        <button type="button" onClick={dismiss} className="absolute right-2 top-2 p-1 text-white/50" aria-label="Dismiss"><X className="size-4" /></button>
      )}
    </div>
  );
}
