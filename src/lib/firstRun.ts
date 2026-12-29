// Someone's first look at the Hub: Kohda opens and welcomes them (KohdaChat), or, when their chat can't do that, the
// Hub tour runs instead. OnboardingFlow says when it's time; the user row remembers it (tourCompletedAt).
import { useSyncExternalStore } from "react";

type FirstRun = "idle" | "welcome" | "tour";
let now: FirstRun = "idle";
const watchers = new Set<() => void>();

export function setFirstRun(next: FirstRun) {
  if (next === now) return;
  now = next;
  for (const w of watchers) w();
}

const watch = (w: () => void) => {
  watchers.add(w);
  return () => {
    watchers.delete(w);
  };
};
export const useFirstRun = () => useSyncExternalStore(watch, () => now);
