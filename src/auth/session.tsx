// Who is signed in, according to the NEW backend (session cookie from /api/v1/auth).
// Replaces Convex's useConvexAuth() for the route guards and the sign-in pages.
import { Loader2 } from "lucide-react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { clearKeptData, onDataChanged } from "@/lib/apiData";
import { forgetThisDevice } from "@/lib/pushApi";
import { authApi, type HubUser } from "@/lib/authApi";
import { endViewAs, forgetViewAs, isViewingAs } from "@/lib/viewAs";

/** Where a signed-in user lands: the original Home page. */
export const SIGNED_IN_HOME = "/home";

type SessionState =
  | { status: "loading"; user: null }
  | { status: "signedOut"; user: null }
  | { status: "signedIn"; user: HubUser };

interface SessionContextValue {
  status: SessionState["status"];
  user: HubUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  /** True from the moment sign-out starts until the user is signed out. */
  isSigningOut: boolean;
  /** Re-reads the session (call after sign-in / sign-out). */
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading", user: null });
  const [isSigningOut, setIsSigningOut] = useState(false);
  const signingOut = useRef(false);

  const refresh = useCallback(async () => {
    if (isViewingAs()) {
      // Admin "View as" tab: no own sign-in; the API answers as the viewed account (view only).
      try {
        setState({ status: "signedIn", user: await authApi.me() });
      } catch {
        forgetViewAs();
        window.location.replace("/view-as-ended");
      }
      return;
    }
    try {
      const session = await authApi.getSession();
      if (!session) {
        setState({ status: "signedOut", user: null });
        return;
      }
      setState({ status: "signedIn", user: await authApi.me() });
    } catch {
      setState({ status: "signedOut", user: null });
    }
  }, []);

  const signOut = useCallback(async () => {
    if (isViewingAs()) return endViewAs(); // never signs the admin out
    if (signingOut.current) return; // ignore double taps
    signingOut.current = true;
    setIsSigningOut(true);
    try {
      await forgetThisDevice(); // this phone stops getting the signed-out person's notifications
      await authApi.signOut();
    } catch {
      // Even if the request fails (offline), end the session on this device.
    } finally {
      setState({ status: "signedOut", user: null });
      setIsSigningOut(false);
      signingOut.current = false;
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Someone else signed in (or signed out): drop the pages' remembered data.
  const userId = state.user?.id;
  useEffect(() => clearKeptData, [userId]);

  // A change anywhere in the app (a Settings save, a Kohda action after Confirm) may have changed this person's own
  // profile: re-read it. Only swap the object when something differs, so a half-edited Settings form isn't reset by an
  // unrelated change elsewhere.
  const signedIn = state.status === "signedIn";
  useEffect(() => {
    if (!signedIn) return;
    return onDataChanged(() => {
      authApi.me().then(user => setState(s => (
        s.status === "signedIn" && JSON.stringify(s.user) !== JSON.stringify(user) ? { status: "signedIn", user } : s
      ))).catch(() => {});
    });
  }, [signedIn]);

  const value = useMemo<SessionContextValue>(
    () => ({
      status: state.status,
      user: state.user,
      isLoading: state.status === "loading",
      isAuthenticated: state.status === "signedIn",
      isSigningOut,
      refresh,
      signOut,
    }),
    [state, isSigningOut, refresh, signOut],
  );

  return (
    <SessionContext.Provider value={value}>
      {isViewingAs() && state.user && <ViewAsBanner name={state.user.name} email={state.user.email} />}
      {children}
      {isSigningOut && <SigningOutOverlay />}
    </SessionContext.Provider>
  );
}

/** Always on top in a "View as" tab: whose account this is, that it's view only, and how to end it. */
function ViewAsBanner({ name, email }: { name: string; email: string }) {
  return (
    <div role="status" data-testid="view-as-banner"
      className="sticky top-0 z-[90] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-500 px-4 py-2 text-center text-sm font-semibold text-black">
      <span>Viewing {name} ({email}) · view only · closing this tab ends it</span>
      <button type="button" onClick={endViewAs} className="rounded-md bg-black px-3 py-1 text-white">End view</button>
    </div>
  );
}

/** Full-screen "Signing out…" shown while the sign-out request runs (blocks further taps). */
function SigningOutOverlay() {
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="signing-out"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-background/85 backdrop-blur-sm"
    >
      <Loader2 className="size-7 animate-spin text-primary" />
      <p className="text-sm font-medium">Signing out…</p>
    </div>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}

/**
 * Drop-in for the old `useQuery(api.auth.currentUser)`: same shape the pages read
 * (`_id`, `name`, `email`). undefined while loading, null when signed out.
 */
export function useCurrentUser(): { _id: string; name: string; email: string; role: HubUser["role"]; permissions?: string[] } | null | undefined {
  const ctx = useContext(SessionContext);
  if (!ctx || ctx.status === "loading") return undefined;
  if (!ctx.user) return null;
  return { _id: ctx.user.id, name: ctx.user.name, email: ctx.user.email, role: ctx.user.role, permissions: ctx.user.permissions };
}

/** For shared UI (e.g. the header) that may render outside <SessionProvider>: signed-out when absent. */
export function useOptionalSession(): Pick<SessionContextValue, "isAuthenticated" | "isLoading"> {
  const ctx = useContext(SessionContext);
  return ctx ?? { isAuthenticated: false, isLoading: false };
}
