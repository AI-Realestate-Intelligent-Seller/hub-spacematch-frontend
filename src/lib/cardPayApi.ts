// "Pay by card" (Stripe Checkout) next to Zelle: backend/src/modules/card-payments. The browser only
// opens Stripe's own payment page; no Stripe keys here.
import { apiGet, apiSend, useApiData } from "./apiData";

export const CARD_FEE_PCT = 3; // the agent's extra when the confirmer picked "agent pays the card fee"
export type CardKind = "list" | "lob" | "reel" | "ad";
export type FeeMode = "agent" | "absorb";
export const cardFee = (amount: number, feePct: number) => Math.round(amount * feePct) / 100;
export const cardTotal = (amount: number, feePct: number) => Math.round((amount + cardFee(amount, feePct)) * 100) / 100;

export type CardPaymentRow = {
  _id: string; // apiGet renames id → _id
  code: string;
  kind: CardKind;
  agentName: string;
  agentEmail: string;
  label: string;
  amount: number;
  fee: number;
  total: number;
  status: "open" | "paid" | "expired" | "problem";
  mode: "live" | "test";
  note: string;
  at: number;
  createdAt: number;
};

export type CardInfo = {
  enabled: boolean;
  feePct: number;
  canManage: boolean;
  admin?: {
    connected: boolean;
    source: "settings" | "env" | "";
    keyHint: string;
    mode: "live" | "test" | "";
    feeMode: FeeMode | "";
    savedBy: string;
    savedAt: number;
    hiddenTestKey: boolean;
    testKey: boolean;
    webhook: boolean;
    feePct: number;
    payments: CardPaymentRow[];
  };
};

export type CardReturn = { status: string; code: string; label: string; amount: number; fee: number; total: number; backPath: string; kind: CardKind; note: string } | null;

export const cardPayApi = {
  info: () => apiGet<CardInfo>("/card-payments/info"),
  connect: (apiKey: string, feeMode: FeeMode) => apiSend<{ mode: "live" | "test" }>("POST", "/card-payments/connect", { apiKey, feeMode }),
  setFee: (feeMode: FeeMode) => apiSend<CardInfo>("PATCH", "/card-payments/fee", { feeMode }),
  disconnect: () => apiSend<CardInfo>("DELETE", "/card-payments/connect"),
  /** Stripe's payment page for this order; the browser goes there. */
  start: (kind: CardKind, id: string) => apiSend<{ url: string }>("POST", "/card-payments/start", { kind, id }, false),
  returned: (sessionId: string) => apiGet<{ payment?: CardReturn }>(`/card-payments/return?s=${encodeURIComponent(sessionId)}`).then(r => r.payment ?? null),
};

/** undefined while loading. */
export function useCardInfo() {
  return useApiData("card-payments:info", cardPayApi.info).data;
}
