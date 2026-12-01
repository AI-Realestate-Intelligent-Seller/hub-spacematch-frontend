// Neighborhood & marketing plan on the new backend (backend/src/modules/listing-plans). Replaces convex/listingPlans.ts.
import { apiGet, apiSend } from "./apiData";

export type PlanStatus = "queued" | "building" | "ready" | "error";

/** The listing's plan row (timestamps in ms). `plan` and `facts` are filled once a build finishes. */
export interface ListingPlanRow {
  _id: string;
  listingId: string;
  status: PlanStatus;
  step?: string;
  neighborhood?: string;
  notes?: string;
  error?: string;
  builds: number;
  facts?: Record<string, unknown>;
  plan?: Record<string, unknown>;
  startedAt?: number;
  finishedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ListingPlanData {
  listing: {
    _id: string;
    address: string;
    price: string | null;
    mlsNumber?: string;
    agentName: string;
    status: string;
  };
  plan: ListingPlanRow | null;
  /** null = staff (no limit). */
  buildsLeft: number | null;
  prompt: string;
}

const enc = encodeURIComponent;
const STALE_MS = 15 * 60 * 1000;

export const listingPlanApi = {
  get: (listingId: string) =>
    apiGet<ListingPlanData>(`/listings/${enc(listingId)}/plan`),
  request: (
    listingId: string,
    input: { neighborhood?: string; notes?: string },
  ) =>
    apiSend<ListingPlanData>("POST", `/listings/${enc(listingId)}/plan`, input),
};

/** True while a build is queued or running (a build stuck for 15 minutes counts as finished, so it can be restarted). */
export const planBuilding = (p: ListingPlanRow | null | undefined) =>
  !!p &&
  (p.status === "queued" || p.status === "building") &&
  Date.now() - p.updatedAt < STALE_MS;
