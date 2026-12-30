import { apiGet, apiSend } from "./apiData";
import type { Household } from "./mailerBuilder";

export type MailStatus = "draft" | "print_requested" | "mailed";
export type Campaign = {
  _id: string; name: string; design: string; agentName: string; agentEmail: string; status: MailStatus;
  households: number; scans: number; scannedHouseholds: number; leads: number;
  note?: string | null; cost?: number | null; mailedOn?: string | null; wpCode?: string | null; wpScans: number;
  /** Hand-deliver cards of this listing: printed from its Launch tools, never mailed. */
  listingId?: string | null;
  orderId?: string | null; lobStatus?: "proofing" | "proof" | "requested" | "sending" | "sent" | "failed" | null;
  lobAccount?: "own" | null;
  lobMode?: "live" | "test" | null; lobMemo?: string | null; lobProofUrl?: string | null;
  lobProofThumbs?: string[] | null; lobError?: string | null; lobAmount?: number | null;
  lobSent: number; lobFailed: number; lobExpected?: string | null; lobPayment?: "paid" | "waived" | null;
  copyLobId?: string | null; copyTo?: string | null; copyError?: string | null;
};
type CampaignHome = Household & {
  _id: string; scans: number; lastScanAt?: number; leadAt?: number; submissionId?: string | null; lobId?: string | null; lobError?: string | null;
};
type LobInfo = { own?: { mode: "test" | "live" }; email: string; configured: boolean; mode: "test" | "live"; canConfirm: boolean; price: number; monthCards: number; freeMonthly: number; zelleTo: string };
type Action =
  | { action: "print"; note?: string }
  | { action: "status"; status: MailStatus; cost?: number }
  | { action: "approve"; payment: "paid" | "waived" }
  | { action: "proof" | "request" | "cancel" };

const path = (id: string) => `/mailers/${encodeURIComponent(id)}`;
export const mailersApi = {
  list: (scope: "mine" | "all") => apiGet<{ campaigns: Campaign[] }>(`/mailers?scope=${scope}`),
  detail: (id: string) => apiGet<{ campaign: Campaign; households: CampaignHome[]; baseUrl: string; isAdmin: boolean }>(path(id)),
  create: (input: { requestId: string; name: string; design: string; agentEmail: string; homes: Omit<Household, "code">[]; wisePelican?: boolean }) =>
    apiSend<{ _id: string; baseUrl: string; households: CampaignHome[] }>("POST", "/mailers", input),
  action: (id: string, body: Action) => apiSend<{ ok: true }>("POST", `${path(id)}/actions`, body),
  wisePelican: (id: string) => apiSend<{ code: string; baseUrl: string }>("POST", `${path(id)}/actions`, { action: "wise-pelican" }),
  remove: (id: string) => apiSend<{ ok: true }>("DELETE", path(id)),
  lob: () => apiGet<LobInfo>("/mailers/lob"),
  csv: (id: string) => apiGet<{ url: string; name: string; code: string; zips: string[]; buildings?: { address: string }[]; agentName: string }>(`/seller-lists/${encodeURIComponent(id)}/mailer-csv`),
};
