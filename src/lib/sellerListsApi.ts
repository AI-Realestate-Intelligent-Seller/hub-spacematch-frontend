// Seller lists ("Mail the neighbors") on the new backend (backend/src/modules/seller-lists). Replaces convex/sellerLists.ts.
import { apiGet, apiSend } from "./apiData";

export type Building = { address: string; zip: string };
export type OrderStatus = "queued" | "building" | "delivered" | "failed" | "cancelled";
export type Payment = { code: string; amount: number; status: "awaiting" | "sent" | "confirmed" | "waived"; note?: string; createdAt: number; sentAt?: number; confirmedAt?: number; confirmedBy?: string };
export type Summary = {
  total: number;
  designs: Record<string, number>;
  zips: { zip: string; city: string; clean: number; inList: number; houses: number; condos: number; designs: Record<string, number> }[];
  buildings?: { address: string; zip: string; inList: number; clean: number }[];
};

/** "Mail it for me": one drop = one round of cards (a series mails 3, four weeks apart). */
export type MailDrop = {
  n: number;
  status: "scheduled" | "building" | "proofing" | "ready" | "mailing" | "mailed" | "failed" | "stopped";
  code: string;
  campaignIds: string[];
  cards: number;
  copies: number;
  account?: "own"; // mailed and billed on the agent's own Lob account
  listAmount: number;
  cardAmount: number;
  amount: number;
  scheduledFor?: string; // ISO
  readyAt?: number; // "…At" fields arrive as milliseconds (fromApi)
  approvedAt?: number;
  payment?: "paid" | "waived";
  mailedAt?: number;
  sent?: number;
  refused?: number;
  expected?: string;
  error?: string;
};
export type MailCampaignView = {
  _id: string;
  name: string;
  design: string;
  title: string;
  households: number;
  lobStatus?: string;
  lobProofUrl?: string;
  lobProofThumbs: string[];
  lobSent: number;
  lobFailed: number;
  lobMode?: "test" | "live";
  lobError?: string;
  scannedHouseholds: number;
  leads: number;
  copyLobId?: string;
  copyTo?: string;
  copyError?: string;
};
export type OrderMailView = {
  mode: "once" | "series";
  stopped: boolean;
  drops: (MailDrop & { campaigns: MailCampaignView[] })[];
  own: boolean;
  ownLob?: { mode: "test" | "live" };
  price: number;
  seriesDrops: number;
  gapDays: number;
};
export type CopyAddress = { line1: string; line2?: string; city: string; state: string; zip: string };

export interface SellerListOrder {
  _id: string;
  code: string;
  agentEmail: string;
  agentName: string;
  zips: string[];
  buildings?: Building[];
  filters: { years: number; types: string; top: number; skipTrusts: boolean };
  status: OrderStatus;
  statusLabel: string;
  statusNote?: string;
  source: string;
  free: boolean;
  homes?: number;
  summary?: Summary;
  files: { kind: "details" | "mailing"; name: string; size: number; url?: string }[];
  price?: number;
  payment?: Payment;
  /** "Mail it for me". */
  mail?: { mode: "once" | "series"; stopped?: boolean; drops: MailDrop[] };
  queueAhead?: number;
  queuedAt?: number;
  pickedUpAt?: number;
  deliveredAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface SellerListConfig {
  isStaff: boolean;
  canConfirm: boolean;
  toConfirm: number;
  zelleTo: string;
  firstFree: boolean;
  unpaid: { _id: string; code: string; amount: number }[];
  open: number;
  maxOpen: number;
  agents: { name: string; email: string }[];
  pricePerZip: number;
  cardPrice: number;
  mailTops: number[];
  seriesDrops: number;
  gapDays: number;
  lob: { configured: boolean; mode: "test" | "live"; own: boolean };
  maxZips: number;
  maxBuildings: number;
  source: string;
}

export type PlaceInput = { zips: string[]; buildings?: Building[]; years: number; types: string; top: number; skipTrusts: boolean; as?: string; mail?: "once" | "series" };

const enc = encodeURIComponent;
const asQ = (as?: string) => (as ? `?as=${enc(as)}` : "");

export const sellerListsApi = {
  config: (as?: string) => apiGet<SellerListConfig>(`/seller-lists/config${asQ(as)}`),
  checkZip: (zip: string) => apiGet<{ zip: string; covered?: boolean; message?: string }>(`/seller-lists/zip/${enc(zip)}`),
  mine: (as?: string) => apiGet<{ items: SellerListOrder[] }>(`/seller-lists/mine${asQ(as)}`),
  orders: () => apiGet<{ orders: SellerListOrder[]; totals: { delivered: number; homes: number; paid: number; owed: number }; canConfirm: boolean }>("/seller-lists/orders"),
  place: (input: PlaceInput) => apiSend<SellerListOrder>("POST", "/seller-lists", input),
  cancel: (id: string) => apiSend<SellerListOrder>("POST", `/seller-lists/${enc(id)}/cancel`),
  markSent: (id: string) => apiSend<SellerListOrder>("POST", `/seller-lists/${enc(id)}/sent`),
  confirmPayment: (id: string, received: boolean, note?: string) => apiSend<SellerListOrder>("POST", `/seller-lists/${enc(id)}/payment`, { received, ...(note ? { note } : {}) }),
  waive: (id: string) => apiSend<SellerListOrder>("POST", `/seller-lists/${enc(id)}/waive`),
  adminCancel: (id: string, note?: string) => apiSend<SellerListOrder>("POST", `/seller-lists/${enc(id)}/admin-cancel`, note ? { note } : {}),
  retry: (id: string) => apiSend<SellerListOrder>("POST", `/seller-lists/${enc(id)}/retry`),
  // "Mail it for me"
  mail: (id: string) => apiGet<OrderMailView | null>(`/seller-lists/${enc(id)}/mail`),
  stopSeries: (id: string) => apiSend<SellerListOrder>("POST", `/seller-lists/${enc(id)}/stop-series`),
  cancelMailing: (id: string) => apiSend<SellerListOrder>("POST", `/seller-lists/${enc(id)}/cancel-mailing`),
  mailNow: (id: string) => apiSend<SellerListOrder>("POST", `/seller-lists/${enc(id)}/mail-now`),
  retryDrop: (id: string) => apiSend<{ message: string }>("POST", `/seller-lists/${enc(id)}/retry-drop`),
  lobMonth: () => apiGet<{ cards: number; freeMonthly: number; mode: "test" | "live"; configured: boolean }>("/seller-lists/lob-month"),
  copyAddress: (as?: string) => apiGet<{ email: string; address?: CopyAddress }>(`/seller-lists/copy-address${asQ(as)}`),
  saveCopyAddress: (a: CopyAddress & { agentEmail?: string }) => apiSend<{ email: string; address?: CopyAddress }>("PUT", "/seller-lists/copy-address", a),
};

/** Public QR landing (/v/<code>): no sign-in. */
export type MailerLanding = { code: string; propAddr: string; propShort: string; replied: boolean; design: string; askAddress?: boolean; agent: { name: string; phone: string; email: string; slug: string } };
export const mailerPublicApi = {
  scan: (code: string, repeat: boolean) => apiGet<MailerLanding>(`/public/mailers/${enc(code)}${repeat ? "?repeat=1" : ""}`),
  reply: (code: string, body: { fullName: string; email: string; phone: string; timeline: string; want: string; notes?: string; propAddr?: string; website?: string }) =>
    apiSend<{ ok: boolean }>("POST", `/public/mailers/${enc(code)}/reply`, body, false),
};

/** True while an order is waiting or being built (the page refreshes itself then). */
export const listBusy = (o: Pick<SellerListOrder, "status">) => o.status === "queued" || o.status === "building";
