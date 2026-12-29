// Every place the Home search can take someone: Hub pages (the /tools catalog), the "What are you working on?"
// moments, each Settings section and app connection, and (admins) the admin panel pages.
// Static copy, no AI. Every `to` must be an existing route; Settings anchors are the ids in SettingsPage.
import { ALL_TOOLS, CATALOG, MOMENTS, type Access } from "./catalog";
import { PROFILE_APPS, profileAppPath } from "./hub";
import { can, canOpenAdminPage } from "./permissions";

export type SearchPlace = {
  kind: "Page" | "Settings" | "Connect" | "Guide" | "Admin";
  title: string;
  sub: string;
  to: string;
  keys?: string; // extra words people search with
  access?: Access | "broker" | "agentOrBroker";
};

/** Not a page: GlobalSearch opens the assistant panel for this `to`. */
export const ASSISTANT = "#assistant";

export type SearchViewer = { role?: string; permissions?: string[] } | null | undefined;

export function canSeePlace(p: SearchPlace, me: SearchViewer): boolean {
  const a = p.access ?? "all";
  if (p.kind === "Admin") return canOpenAdminPage(me, p.to.slice("/admin-panel".length));
  if (a === "all") return true;
  const role = me?.role;
  if (!role) return false;
  if (a === "admin") return role === "admin";
  if (a === "broker") return role === "broker";
  if (a === "agentOrBroker") return role === "agent" || role === "broker";
  return can(me, a);
}

const groupOf = (to: string) => CATALOG.find(g => g.tools.some(t => t.to === to))?.title ?? "";

const PAGES: SearchPlace[] = ALL_TOOLS.map(t => ({
  kind: "Page",
  title: t.name,
  sub: `${groupOf(t.to)} · ${t.what}`,
  to: t.to,
  keys: t.to === "/settings" ? `${t.keys ?? ""} profile preferences options my account` : t.keys,
  access: t.access,
}));

const MORE_PAGES: SearchPlace[] = [
  { kind: "Page", title: "Home", sub: "Today's leads, showings and follow-ups", to: "/home", keys: "today dashboard start main" },
  { kind: "Page", title: "All tools", sub: "Every Hub tool, grouped by what it's for", to: "/tools", keys: "tools menu everything list features" },
  { kind: "Page", title: "Ask Kohda, the Hub assistant", sub: "Chat or talk: look things up, make Reels, send forms, write PDFs", to: ASSISTANT, keys: "kohda assistant ai chat chatbot jarvis ask help voice talk" },
  { kind: "Page", title: "Morning reports", sub: "Each day's new leads, listings and changes", to: "/morning-reports", keys: "morning report daily summary digest", access: "morning_report.view" },
  { kind: "Page", title: "Brokerage dashboard", sub: "Your agents and how they're doing", to: "/broker", keys: "broker brokerage agents dashboard", access: "broker" },
];

const SETTINGS: SearchPlace[] = [
  { kind: "Settings", title: "Profile", sub: "Headshot, name, phone, title, license and bio", to: "/settings#profile", keys: "profile photo picture headshot avatar name phone number title license bio about me edit details" },
  { kind: "Settings", title: "Brokerage", sub: "Your broker, brokerage name and office phone", to: "/settings#brokerage", keys: "broker brokerage office", access: "agentOrBroker" },
  { kind: "Settings", title: "App connections", sub: "Connect Google Calendar, Google Drive, Lofty, Follow Up Boss, dotloop and more", to: "/settings#connections", keys: "connect connection connections integration integrations apps link crm lofty fub follow up boss dotloop google drive showingtime canva mls" },
  { kind: "Settings", title: "Notifications", sub: "Phone and browser alerts for new leads and replies", to: "/settings#notifications", keys: "notification notifications alerts push sound bell" },
  { kind: "Settings", title: "Hub on your phone", sub: "Add the Hub to your home screen like an app", to: "/settings#install", keys: "install app phone mobile home screen pwa iphone android" },
  { kind: "Settings", title: "My voice", sub: "Record your voice for the assistant and videos", to: "/settings#voice", keys: "voice clone recording audio speak" },
  { kind: "Settings", title: "Team", sub: "Invite people and manage roles", to: "/settings#team", keys: "invite team roles members add user", access: "users.manage" },
  { kind: "Settings", title: "Team Google Drive", sub: "The office Drive the Hub saves into", to: "/settings#drive", keys: "drive google team folder", access: "admin" },
  { kind: "Settings", title: "GitHub", sub: "Connect your GitHub account for Kohda and the Coding desk", to: "/settings?app=github", keys: "github git repositories repos code connectors connect", access: "admin" },
  { kind: "Settings", title: "Card payments (Stripe)", sub: "Accept card payments in the Hub", to: "/settings#payments", keys: "stripe card payments billing pay", access: "admin" },
  { kind: "Settings", title: "Appearance", sub: "Light or dark mode", to: "/settings#appearance", keys: "theme dark mode light mode appearance colors" },
  { kind: "Settings", title: "Change password", sub: "Account · update your password", to: "/settings#account", keys: "password change reset login security account" },
  { kind: "Settings", title: "Delete my account", sub: "Account · close your Hub account", to: "/settings#account", keys: "delete remove close account deactivate" },
];

// Calendar has a dedicated Settings row and no external launcher in PROFILE_APPS.
const CONNECTIONS: SearchPlace[] = [
  ...PROFILE_APPS,
  {
    name: "Google Calendar",
    note: "Sync Hub appointments and open houses with your calendar",
    tags: "gcal g cal schedule events scheduling",
  },
].map(app => ({
  kind: "Connect",
  title: `Connect ${app.name}`,
  sub: `Settings › App connections · ${app.note}`,
  to: profileAppPath(app.name),
  keys: `${app.name} ${app.tags ?? ""} connect connection integration app setup link`,
}));

const GUIDES: SearchPlace[] = MOMENTS.map(m => ({
  kind: "Guide",
  title: m.title,
  sub: `Step by step · ${m.sub}`,
  to: `/do/${m.id}`,
  keys: `${m.label} ${m.goal}`,
}));

const ADMIN: SearchPlace[] = ([
  ["Overview", "", "admin dashboard"],
  ["Users", "/users", "users accounts roles agents"],
  ["Permissions", "/permissions", "permissions roles access rbac"],
  ["Invitations", "/invitations", "invite invitations join"],
  ["Forms inbox", "/inbox", "forms leads replies"],
  ["Help requests", "/help", "help requests tickets"],
  ["CMA requests", "/cma-approvals", "cma approvals reports"],
  ["Card payments", "/card-payments", "stripe payments cards billing"],
  ["Commission buildings", "/commission-buildings", "rentals buildings commission"],
  ["Growth Score", "/growth-score", "growth score agents"],
  ["Academy & 90-day plan", "/learning", "academy training learning"],
  ["Announcements", "/announcements", "news announce post"],
  ["Notifications", "/notifications", "push notifications send"],
  ["Email templates", "/email-templates", "email templates"],
  ["Kohda assistant", "/kohda", "kohda assistant ai chatbot limits web search"],
  ["Knowledge", "/knowledge", "knowledge rag documents assistant"],
  ["Coding desk", "/coding", "coding desk changes ai developer"],
  ["Admin settings", "/settings", "settings admin config slack"],
  ["API keys", "/api-keys", "api keys credentials integrations"],
] as const).map(([title, path, keys]) => ({
  kind: "Admin" as const,
  title,
  sub: "Admin panel",
  to: `/admin-panel${path}`,
  keys: `${keys} admin panel`,
  access: "admin" as const,
}));

export const SEARCH_PLACES: SearchPlace[] = [...PAGES, ...MORE_PAGES, ...SETTINGS, ...CONNECTIONS, ...GUIDES, ...ADMIN];
