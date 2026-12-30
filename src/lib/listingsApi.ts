// Listings module on the new Express backend (backend/src/modules/listings).
// Replaces convex/listings.ts + convex/suggestions.ts for the listing pages and the seller portal.
//
// The API sends `id` and ISO dates; the pages were written against Convex (`_id`, millisecond
// timestamps, missing = undefined). fromApi() converts responses to that shape so the pages
// keep working with small changes.
import type { ListingCopy } from "./launchApi";
import { api } from "./api";

// ---------- Types (as the pages see them, after fromApi) ----------

export type LaunchStep = { key: string; done: boolean; doneAt?: number; note?: string };
export type ListingLinks = { zillow?: string; homes?: string; website?: string; reel?: string; tour?: string; youtube?: string; tiktok?: string; facebook?: string };

export interface Listing {
  _id: string;
  address: string;
  mlsNumber?: string;
  priceCents?: number;
  price?: string; // "$549,000"
  status: string;
  photoUrl?: string;
  agentUserId?: string;
  agentEmail: string;
  agentName: string;
  /** Co-listing agents: they see and work on the listing too. */
  coAgents?: CoAgent[];
  sellerName: string;
  sellerEmail?: string;
  sellerPhone?: string;
  token: string;
  steps: LaunchStep[];
  links: ListingLinks;
  liveDate?: string;
  /** Launch desk (lib/launchApi.ts). */
  mlsStatus?: "Private" | "Active";
  tanAt?: number;
  tanBy?: string;
  mediaLink?: string;
  facts?: Record<string, string>;
  copy?: ListingCopy;
  /** Read off the public Zillow page. Timestamps are ISO strings. lastCheck.result "blocked" = Zillow showed a bot check. */
  zillowPage?: {
    url?: string; views?: number; saves?: number; checkedAt?: string; price?: number; homeStatus?: string; daysOnZillow?: number;
    lastCheck?: { at: string; result: "ok" | "blocked" | "not_found" | "no_stats" | "error"; message: string };
    /** "Connect to Zillow" progress (worker: Firecrawl, or proxy + disguised browser + retries). */
    connect?: { at: string; state: "queued" | "running" | "ok" | "blocked" | "not_found" | "no_stats" | "error"; message: string; attempt?: number; attempts?: number };
    /** Property details from the last Firecrawl read (Zillow's numbers, for reference only). */
    facts?: ZillowFacts;
  };
  /** Homes.com tags, filled from its emails. */
  homesPage?: { propertyId: string; liveAt?: number; popularAt?: number; hotAt?: number; lastEmailAt: number };
  loftyLeadId?: string;
  loftyError?: string;
  loftyAt?: number;
  reelAuto?: { mediaId: string; permalink: string; views: number; matchedBy: string; checkedAt: number };
  ytAuto?: { videoId: string; url: string; title: string; views: number; matchedBy: string; checkedAt: number };
  weeklyEmail: boolean;
  sellerLastSeenAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type CoAgent = { email: string; name: string };
export type TeamChoice = { _id: string; name: string; email: string };

export interface ListingSummary {
  _id: string;
  address: string;
  status: string;
  agentName: string;
  coAgentNames?: string[];
  sellerName: string;
  photoUrl?: string;
  price?: string;
  mlsNumber?: string | null;
  stepsDone: number;
  stepsTotal: number;
  pending: number;
  showings: number;
  numbersThisWeek: boolean;
  adsRunning: number;
  sellerLastSeenAt?: number;
  updatedAt: number;
}

export interface ListingEvent {
  _id: string;
  listingId: string;
  kind: string;
  status: "pending" | "published" | "hidden";
  title: string;
  body?: string;
  interest?: string;
  priceOpinion?: string;
  rating?: string;
  when?: string;
  agentOnly?: string;
  source: string;
  createdAt: number;
}

export const METRIC_KEYS = [
  "zillowViews", "zillowSaves", "mlsSaved", "mlsMaybe", "mlsNotInterested",
  "adViews", "adClicks", "reelViews", "tiktokViews", "fbViews", "youtubeViews", "homesViews", "homesFavorites",
] as const;
export type MetricKey = (typeof METRIC_KEYS)[number];

export type ZillowFacts = {
  beds?: number; baths?: number; sqft?: number; yearBuilt?: number; homeType?: string;
  hoaMonthly?: number; pricePerSqft?: number; annualTax?: number; taxAssessed?: number; mlsNumber?: string;
  zestimate?: number; rentZestimate?: number;
  priceHistory?: { date: string; event: string; price?: number }[];
};

export type ListingMetric = { _id: string; listingId: string; weekOf: string; auto?: string[]; enteredByEmail: string; updatedAt: number } & Partial<Record<MetricKey, number>>;

export interface ListingSuggestion {
  _id: string;
  listingId: string;
  ruleKey: string;
  title: string;
  why: string;
  action: string;
  status: "draft" | "published" | "dismissed";
  approvedAt?: number;
  stillTrue: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ListingDetail {
  listing: Listing;
  events: ListingEvent[];
  metrics: ListingMetric[];
  pending?: number;
  openHouse: { _id: string; name: string; at: number; status: string }[];
  thisWeek: string;
  me: { email: string; staff: boolean };
}

export interface PickedListing {
  _id: string;
  address: string;
  street: string;
  unit: string;
  city: string;
  state: string;
  zip: string;
  mlsNumber: string;
  price: string;
  status: string;
  agentName: string;
  agentEmail: string;
  coAgentNames?: string[];
  sellerName: string;
  sellerEmail: string;
  sellerPhone: string;
  photoUrl: string;
  zillow: string;
  website: string;
  /** Status of a CMA already under way on this listing (queued, approval, collecting, draft…), else null. */
  cmaOpen?: string | null;
}

export interface ShowingInboxRow {
  _id: string;
  subject: string;
  address: string;
  mls?: string;
  createdAt: number;
}

export interface AgentOption {
  _id: string;
  name: string;
  email: string;
  role: string;
}

export interface PortalData {
  address: string;
  price?: string;
  status: string;
  photoUrl?: string;
  liveDate?: string;
  links: ListingLinks;
  sellerFirstName: string;
  agent: { name: string; phone?: string; email?: string };
  steps: LaunchStep[];
  metrics: ({ weekOf: string; auto: string[]; updatedAt: number } & Partial<Record<MetricKey, number>>)[];
  counts: { showings: number; feedback: number; openHouse: number };
  events: { _id: string; kind: string; title: string; body?: string; interest?: string; priceOpinion?: string; rating?: string; when?: string; createdAt: number }[];
  // biome-ignore lint/suspicious/noExplicitAny: ad campaigns are a later slice; SellerAdCampaigns types its own rows
  ads: any[];
  social: { reelCheckedAt?: number; youtubeCheckedAt?: number };
  suggestions: { _id: string; title: string; why: string; action: string; approvedAt?: number }[];
  zillowTotals?: { views: number; saves: number };
  /** The Homes.com tag the home has now. */
  homesTag?: { name: string; at: number };
  updatedAt: number;
}

// ---------- Inputs ----------

export interface NewListingInput {
  address: string;
  mlsNumber?: string | null;
  priceCents?: number | null;
  sellerName: string;
  sellerEmail?: string | null;
  sellerPhone?: string | null;
  agentUserId?: string | null;
  coAgentEmails?: string[];
}

export type ListingPatch = Partial<{
  address: string;
  mlsNumber: string | null;
  priceCents: number | null;
  status: string;
  photoUrl: string | null;
  sellerName: string;
  sellerEmail: string | null;
  sellerPhone: string | null;
  liveDate: string | null;
  weeklyEmail: boolean;
  links: Partial<Record<keyof ListingLinks, string | null>>;
}>;

export type MetricsInput = Partial<Record<MetricKey, number | null>> & { tiktokLink?: string | null; facebookLink?: string | null };

import { fromApi, notifyDataChanged } from "./apiData";


/** Zillow "Daily Listing Report" emails forwarded to the reports mailbox, summed into the weekly numbers. */
export type ZillowReports = {
  days: { day: string; views: number; saves: number }[];
  lastScanAt: number | null;
  scanOk: boolean | null;
  /** The mailbox agents forward Zillow emails to (team@ in production). */
  forwardTo: string | null;
  page: { url?: string; views: number; saves: number; checkedAt?: string } | null;
  reel: { permalink: string; views: number; matchedBy: string } | null;
};

export { apiErrorMessage, fieldErrors, fromApi, useApiData as useListingsData } from "./apiData";
/** Tells every mounted view to reload (kept for older imports). */
export const notifyListingsChanged = notifyDataChanged;

const get = async <T>(path: string) => fromApi<T>(await api<unknown>(path));
const send = async <T>(method: "POST" | "PATCH" | "PUT" | "DELETE", path: string, body?: unknown, notify = true) => {
  const r = fromApi<T>(await api<unknown>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) }));
  if (notify) notifyListingsChanged();
  return r;
};
const enc = encodeURIComponent;

// ---------- Calls ----------

export const listingsApi = {
  list: (scope: "mine" | "all" | "team") => get<{ items: ListingSummary[]; me: { email: string; staff: boolean } }>(`/listings?scope=${scope}`),
  get: (id: string, section?: "summary" | "numbers" | "activity") => get<ListingDetail>(`/listings/${enc(id)}${section ? `?section=${section}` : ""}`),
  deck: (id: string) => get<{ sellerName: string; address: string; agent: { email: string; name: string; phone: string; title: string } }>(`/listings/${enc(id)}/deck`),
  pick: () => get<{ items: PickedListing[] }>("/listings/pick"),
  agents: () => get<{ items: AgentOption[] }>("/listings/agents"),
  teamChoices: () => get<{ items: TeamChoice[] }>("/listings/team-choices"),
  setTeam: (id: string, body: { agentUserId?: string | null; coAgentEmails: string[] }) => send<Listing>("PUT", `/listings/${enc(id)}/team`, body),

  create: (input: NewListingInput) => send<Listing>("POST", "/listings", input),
  update: (id: string, patch: ListingPatch) => send<Listing>("PATCH", `/listings/${enc(id)}`, patch),
  remove: (id: string) => send<{ ok: true }>("DELETE", `/listings/${enc(id)}`),
  rotateLink: (id: string) => send<Listing>("POST", `/listings/${enc(id)}/rotate-link`),
  linkLofty: (id: string) => send<Listing>("POST", `/listings/${enc(id)}/link-lofty`),
  zillowReports: (id: string) => get<ZillowReports>(`/listings/${enc(id)}/zillow-reports`),
  zillowForwardingCode: (email: string) => send<{ result: { code: string; from: string; at: string } | null }>("POST", "/listings/zillow/forwarding-code", { email }),
  zillowPaste: (id: string, body: { text: string; url?: string }) =>
    send<{ views: number; saves: number; price?: number; daysOnZillow?: number }>("POST", `/listings/${enc(id)}/zillow-paste`, body),
  checkZillow: (id: string) => send<{ queued: boolean; message: string }>("POST", `/listings/${enc(id)}/zillow-check`),
  connectZillow: (id: string) => send<{ queued: boolean; message: string }>("POST", `/listings/${enc(id)}/zillow-connect`),
  toggleStep: (id: string, key: string, done: boolean, note?: string | null) =>
    send<Listing>("PATCH", `/listings/${enc(id)}/steps/${enc(key)}`, note === undefined ? { done } : { done, note }),
  saveMetrics: (id: string, weekOf: string, input: MetricsInput) => send<{ metrics: ListingMetric[] }>("PUT", `/listings/${enc(id)}/metrics/${enc(weekOf)}`, input),

  addEvent: (id: string, input: { kind: "update" | "offer" | "showing" | "feedback"; title: string; body?: string | null; when?: string | null }) =>
    send<ListingEvent>("POST", `/listings/${enc(id)}/events`, input),
  addParsedShowing: (id: string, parsed: unknown) => send<ListingEvent>("POST", `/listings/${enc(id)}/events/showingtime`, parsed),
  setEventStatus: (eventId: string, status: ListingEvent["status"], body?: string | null) =>
    send<ListingEvent>("PATCH", `/listings/events/${enc(eventId)}`, body === undefined ? { status } : { status, body }),
  removeEvent: (eventId: string) => send<{ ok: true }>("DELETE", `/listings/events/${enc(eventId)}`),

  showingInbox: () => get<{ items: ShowingInboxRow[] }>("/listings/showing-inbox"),
  assignInbox: (inboxId: string, listingId: string) => send<{ ok: true }>("POST", `/listings/showing-inbox/${enc(inboxId)}/assign`, { listingId }),

  suggestions: (id: string) => get<{ items: ListingSuggestion[] }>(`/listings/${enc(id)}/suggestions`),
  refreshSuggestions: async (id: string) => {
    const r = await send<{ added: number }>("POST", `/listings/${enc(id)}/suggestions/refresh`, undefined, false);
    if (r.added) notifyListingsChanged();
    return r;
  },
  addSuggestion: (id: string, input: { title: string; why: string; action: string }) => send<ListingSuggestion>("POST", `/listings/${enc(id)}/suggestions`, input),
  updateSuggestion: (suggestionId: string, patch: Partial<{ title: string; why: string; action: string; status: ListingSuggestion["status"] }>) =>
    send<ListingSuggestion>("PATCH", `/listings/suggestions/${enc(suggestionId)}`, patch),

  // Seller portal (public)
  portal: (token: string) => get<PortalData>(`/portal/${enc(token)}`),
  portalSeen: (token: string) => send<{ ok: true }>("POST", `/portal/${enc(token)}/seen`, undefined, false),
  approvePlan: (token: string) => send<{ ok: true }>("POST", `/portal/${enc(token)}/approve-plan`),
};


// ---------- Ads & web, ad orders, social stats ----------

import { apiGet, apiSend } from "./apiData";
import type { AdKit, AdPricing } from "../../convex/adKit";

export type AdChannel = "meta" | "google" | "lofty";
export interface ListingAdRow {
  _id: string;
  channel: string;
  status: string;
  startDate?: string;
  endDate?: string;
  reach?: number;
  views?: number;
  clicks?: number;
  leads?: number;
  spend?: number;
  budget?: number;
  campaignRef?: string;
  adLink?: string;
  note?: string;
  pages: { host: string; path: string; views: number }[];
  campaigns?: string;
  source: string;
  error?: string;
  updatedAt: number;
}
export interface ListingAdsData {
  rows: ListingAdRow[];
  webMatch: { patterns: string[]; by: string[]; offSite?: string };
  webConnected: boolean;
  street: string;
  webRefreshing: boolean;
  staff: boolean;
}
export type AdInput = {
  status: string;
  startDate: string | null;
  endDate: string | null;
  reach: number | null;
  clicks: number | null;
  leads: number | null;
  spend: number | null;
  budget: number | null;
  campaignRef: string | null;
  adLink: string | null;
  note: string | null;
};

export interface AdOrder {
  _id: string;
  listingId?: string;
  address: string;
  agentEmail: string;
  agentName: string;
  tier: string;
  tierName: string;
  openHouse: boolean;
  payment: "ahead" | "closing";
  spend: number;
  fee: number;
  surcharge: number;
  total: number;
  status: string;
  paymentStatus: string;
  paymentNote?: string;
  note?: string;
  adminNote?: string;
  metaCampaignId?: string;
  draftError?: string;
  hasKit: boolean;
  kit?: AdKit;
  createdAt: number;
}
export type LedgerRow = { agentEmail: string; agentName: string; owed: number; owedAhead: number; owedClosing: number; paid: number; feesEarned: number; feesPending: number; orders: number };

export type SocialPlatform = "instagram" | "youtube" | "tiktok" | "facebook";
export interface SocialStat {
  platform: SocialPlatform;
  url?: string;
  views?: number;
  okAt?: number;
  checkedAt?: number;
  error?: string;
  status: "ok" | "pending" | "stale" | "invalid" | "none";
}
export interface SocialData {
  connected: boolean;
  links: Partial<Record<SocialPlatform, string>>;
  stats: SocialStat[];
  lastSyncedAt?: number;
  lastRefreshStatus?: string;
  notice?: string;
}

const e2 = encodeURIComponent;

export const listingAdsApi = {
  forListing: (id: string) => apiGet<ListingAdsData>(`/listings/${e2(id)}/ads`),
  save: (id: string, channel: AdChannel, input: AdInput) => apiSend<ListingAdRow>("PUT", `/listings/${e2(id)}/ads/${channel}`, input),
};

export const adOrdersApi = {
  config: () => apiGet<{ pricing: AdPricing; isAdmin: boolean; pending: number }>("/ad-orders/config"),
  forListing: (listingId: string) => apiGet<{ orders: AdOrder[]; isAdmin: boolean }>(`/ad-orders/listing/${e2(listingId)}`),
  place: (input: { listingId: string; tier: string; openHouse: boolean; payment: "ahead" | "closing"; authorized: true; note: string | null }) => apiSend<AdOrder>("POST", "/ad-orders", input),
  cancel: (id: string) => apiSend<AdOrder>("POST", `/ad-orders/${e2(id)}/cancel`),
  mine: () => apiGet<{ orders: AdOrder[]; ledger?: LedgerRow }>("/ad-orders/mine"),
  queue: () => apiGet<{ orders: AdOrder[]; ledger: { list: LedgerRow[]; totals: { owed: number; paid: number; feesEarned: number; feesPending: number } } }>("/ad-orders/queue"),
  decide: (id: string, action: "approve" | "decline", tier?: string, note?: string | null) => apiSend<AdOrder>("POST", `/ad-orders/${e2(id)}/decision`, { action, ...(tier ? { tier } : {}), ...(note ? { note } : {}) }),
  setStatus: (id: string, status: "live" | "done" | "approved") => apiSend<AdOrder>("PATCH", `/ad-orders/${e2(id)}/status`, { status }),
  setPayment: (id: string, paymentStatus: "unpaid" | "paid" | "deducted" | "rolled", note?: string) => apiSend<AdOrder>("PATCH", `/ad-orders/${e2(id)}/payment`, note ? { paymentStatus, note } : { paymentStatus }),
  savePricing: (input: { tiers: { key: string; spend: number; fee: number }[]; ohSpend: number; ohFee: number; closingSurcharge: number }) => apiSend<AdPricing>("PUT", "/ad-orders/pricing", input),
};

export const socialApi = {
  /** `live`: the server copies the latest views from the Reels service first (polled while Fetch runs). */
  get: (id: string, live = false) => apiGet<SocialData>(`/listings/${e2(id)}/social${live ? "?live=1" : ""}`),
  /** Saves links only (no views read). Only the platforms sent are changed. */
  saveLinks: (id: string, links: Partial<Record<SocialPlatform, string | null>>) => apiSend<SocialData>("PUT", `/listings/${e2(id)}/social/links`, links),
  /** Saves the links and reads their views (can take a minute or two). */
  fetch: (id: string, links: Record<SocialPlatform, string | null>) => apiSend<SocialData>("POST", `/listings/${e2(id)}/social/fetch`, links),
};
