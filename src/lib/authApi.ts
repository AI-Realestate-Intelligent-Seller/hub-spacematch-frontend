// Calls to the new backend's auth endpoints (Better Auth at /api/v1/auth/*) and the users module.
import { ApiError, api } from "./api";
import { useApiData } from "./apiData";

export type Role = "admin" | "ops" | "agent" | "broker" | "guest";

/** The company domain: placeholders and the sign-in typo hint only. Who may join is decided by the
 *  domains admins add in Settings › Login domains (useLoginDomains); the backend enforces that list. */
export const ALLOWED_EMAIL_DOMAIN = (
  (import.meta.env.VITE_ALLOWED_EMAIL_DOMAIN as string | undefined) || "linchpinglobal.net"
)
  .trim()
  .toLowerCase();

/** Settings › Login domains (public list). undefined while loading or if it can't be read. */
export function useLoginDomains(): string[] | undefined {
  return useApiData("public:login-domains", () => api<{ domains: string[] }>("/public/login-domains")).data?.domains;
}

const domainOf = (email: string) => email.trim().toLowerCase().split("@").at(-1) ?? "";

/** True when the email is at an allowed domain. Unknown list (still loading/offline): true, and the backend decides. */
export function isAllowedSignupEmail(email: string, domains: string[] | undefined): boolean {
  return !domains?.length || domains.includes(domainOf(email));
}

/** "@a.com, @b.com" for messages. */
export const domainsLabel = (domains: string[] | undefined) =>
  domains?.length ? domains.map(d => `@${d}`).join(", ") : `@${ALLOWED_EMAIL_DOMAIN}`;

export interface HubUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** What their role may do (lib/permissions can()). */
  permissions?: string[];
  status: "active" | "removed";
  deletionRequestedAt?: string | null;
  emailVerified: boolean;
  phone: string | null;
  title: string | null;
  licenseNo: string | null;
  /** Languages Kohda uses with them, main one first (default ["en"]). */
  preferredLanguages?: string[];
  bio: string | null;
  lastLoginAt: string | null;
  /** Set once they finish the "your details" step after joining (null = show it). */
  onboardedAt: string | null;
  /** Set once they finish or skip the Hub tour (null = show it). */
  tourCompletedAt: string | null;
  /** Agents: the broker they work under ("pending" until the broker approves). */
  brokerId?: string | null;
  brokerStatus?: "pending" | "active" | null;
  /** Agents: their brokerage's name / office number. Brokers: their own brokerage. */
  brokerageName?: string | null;
  brokeragePhone?: string | null;
  createdAt: string;
}

export type BrokerOption = { id: string; name: string; brokerageName: string | null; brokeragePhone: string | null };
export const brokerLabel = (b: BrokerOption) => (b.brokerageName ? `${b.brokerageName} (${b.name})` : b.name);

/** Self sign-up remembers "joining as" until the details step (which sends it once). */
export const SIGNUP_AS_KEY = "hub:signup-as";

const post = <T>(path: string, body: unknown) => api<T>(path, { method: "POST", body: JSON.stringify(body) });
const norm = (email: string) => email.trim().toLowerCase();

export const authApi = {
  /** Current session, or null when signed out. */
  getSession: () => api<{ user: { id: string; email: string; name: string } } | null>("/auth/get-session"),

  signIn: (email: string, password: string) => post("/auth/sign-in/email", { email: norm(email), password }),
  signUp: (name: string, email: string, password: string) =>
    post("/auth/sign-up/email", { name: name.trim(), email: norm(email), password }),
  signOut: () => post("/auth/sign-out", {}),

  /** Sends a 6-digit code. type: confirm a new account, or sign in by code. */
  sendCode: (email: string, type: "email-verification" | "sign-in") =>
    post("/auth/email-otp/send-verification-otp", { email: norm(email), type }),
  verifyEmail: (email: string, otp: string) => post("/auth/email-otp/verify-email", { email: norm(email), otp: otp.trim() }),

  requestPasswordReset: (email: string) => post("/auth/email-otp/request-password-reset", { email: norm(email) }),
  /** Checks a reset code without using it up (the same code is then used by resetPassword). */
  checkResetCode: (email: string, otp: string) =>
    post("/auth/email-otp/check-verification-otp", { email: norm(email), type: "forget-password", otp: otp.trim() }),
  resetPassword: (email: string, otp: string, password: string) =>
    post("/auth/email-otp/reset-password", { email: norm(email), otp: otp.trim(), password }),

  me: () => api<HubUser>("/users/me"),
  /** Settings → Delete account: revokes access now; an admin finishes it (or restores the account). */
  requestDeletion: (reason?: string) => post<{ ok: true }>("/users/me/delete-request", reason?.trim() ? { reason: reason.trim() } : {}),
};

export interface ProfilePatch {
  name?: string;
  phone?: string | null;
  title?: string | null;
  licenseNo?: string | null;
  bio?: string | null;
  brokerageName?: string | null;
  brokeragePhone?: string | null;
  preferredLanguages?: string[];
}

export interface Invitation {
  email: string;
  role: Role;
  name: string | null;
  invitedBy: string;
  note: string | null;
  brokerId?: string | null;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

const send = <T>(method: "PATCH" | "DELETE", path: string, body?: unknown) =>
  api<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

/** Profile (any signed-in user) and team management (admins) on the new backend. */
/** What staff see after sending an invite or new-password link. `link` only when the email didn't go out. */
export interface LinkSent {
  emailSent: boolean;
  link: string | null;
  emailError: string | null;
  expiresAt: string | null;
}

export interface OnboardingDetails {
  name: string;
  phone: string;
  title?: string | null;
  licenseNo?: string | null;
  bio?: string | null;
  accountType?: "agent" | "broker";
  brokerId?: string | null;
  brokerageName?: string | null;
  brokeragePhone?: string | null;
  preferredLanguages?: string[];
}

export const usersApi = {
  updateMe: (patch: ProfilePatch) => send<HubUser>("PATCH", "/users/me", patch),
  completeOnboarding: (details: OnboardingDetails) => post<HubUser>("/users/me/onboarding", details),
  finishTour: () => post<HubUser>("/users/me/tour", {}),
  brokers: () => api<{ brokers: BrokerOption[] }>("/users/brokers").then(r => r.brokers),
  /** Agent: ask to join a broker (they approve), or leave with null. */
  chooseBroker: (brokerId: string | null) => api<HubUser>("/users/me/broker", { method: "PUT", body: JSON.stringify({ brokerId }) }),
  cmaHeadshot: () => api<{ url: string | null }>("/users/me/cma-headshot"),
  uploadCmaHeadshot: (file: File) => api<{ url: string }>("/users/me/cma-headshot", {
    method: "PUT", headers: { "Content-Type": file.type }, body: file,
  }),

  list: (filter: { role?: Role; status?: "active" | "removed" } = {}) => {
    const q = new URLSearchParams(Object.entries(filter).filter(([, v]) => v) as [string, string][]).toString();
    return api<{ items: HubUser[] }>(`/users${q ? `?${q}` : ""}`);
  },
  update: (id: string, patch: ProfilePatch & { role?: Role; status?: "active" | "removed"; brokerId?: string | null }) =>
    send<HubUser>("PATCH", `/users/${encodeURIComponent(id)}`, patch),

  listInvitations: () => api<{ items: Invitation[] }>("/users/invitations"),
  invite: (email: string, role: Role, note?: string, name?: string, brokerId?: string) =>
    post<Invitation & LinkSent>("/users/invitations", {
      email: norm(email), role, ...(note ? { note } : {}), ...(name?.trim() ? { name: name.trim() } : {}), ...(brokerId && role === "agent" ? { brokerId } : {}),
    }),
  resendInvitation: (email: string) => post<LinkSent>(`/users/invitations/${encodeURIComponent(norm(email))}/resend`, {}),
  revokeInvitation: (email: string) => send<Invitation>("DELETE", `/users/invitations/${encodeURIComponent(norm(email))}`),
};

/** The /join/<token> page: invite and new-password links (no sign-in). */
export const invitesApi = {
  check: (token: string) =>
    api<{ email: string; name: string | null; purpose: "invite" | "reset"; expiresAt: string }>(`/invites/${encodeURIComponent(token)}`),
  accept: (token: string, password: string) => post<{ email: string }>(`/invites/${encodeURIComponent(token)}`, { password }),
};

export const ROLE_LABEL: Record<Role, string> = { admin: "Admin", ops: "Operations", agent: "Agent", broker: "Broker", guest: "Guest" };

/** Active brokers for pickers (signed in). */
export const useBrokers = (enabled = true) => useApiData(enabled ? "users:brokers" : null, usersApi.brokers);

/** Plain-English message for an auth error (falls back to the server's own message). */
export function authErrorMessage(e: unknown, fallback = "Something went wrong. Please try again."): string {
  if (!(e instanceof ApiError)) return "Can't reach the server. Check your connection and try again.";
  switch (e.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Wrong email or password. Tap Forgot password if you're not sure.";
    case "EMAIL_NOT_VERIFIED":
      return "Please confirm your email first. We've sent you a new code.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account with this email already exists. Continue to login.";
    case "INVALID_OTP":
    case "OTP_EXPIRED":
      return "That code is wrong or has expired. Request a new one.";
    case "TOO_MANY_ATTEMPTS":
      return "Too many tries with this code. Request a new one.";
    case "PASSWORD_TOO_SHORT":
      return "Your password must be at least 8 characters.";
    case "PASSWORD_TOO_LONG":
      return "Your password is too long (128 characters max).";
    case "PASSWORD_REUSED":
      return "Your new password must be different from your current password.";
    case "USER_NOT_FOUND":
      return "There's no account with this email.";
    default:
      if (e.status === 429) return "Too many attempts. Wait a minute and try again.";
      return e.message || fallback;
  }
}
