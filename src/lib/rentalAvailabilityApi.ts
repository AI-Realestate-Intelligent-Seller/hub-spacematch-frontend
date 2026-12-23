// Rental availability on the new backend (backend/src/modules/rental-inventory).
import { apiGet, apiSend } from "./apiData";

export interface RentalUnit {
  unit: string;
  floorPlan?: string;
  beds: number;
  baths: number;
  sqft?: number;
  rent: number;
  /** "now" or YYYY-MM-DD. */
  availableOn: string;
}

export interface RentalSource {
  _id: string;
  name: string;
  neighborhood: string;
  website: string;
  units: RentalUnit[];
  checkedAt?: number;
  attemptAt?: number;
  running: boolean;
  error?: string;
  failedAt?: number;
  checkable: boolean;
  canEdit: boolean;
  officialUrl: string;
  addedByName: string;
}

export interface RentalData {
  canAdd: boolean;
  firecrawl: boolean;
  limits: { manualRefreshMs: number; staleAfterMs: number; workTimeoutMs: number };
  sources: RentalSource[];
}

export type SourceFields = { name: string; neighborhood: string; website: string };

const enc = encodeURIComponent;

export const rentalAvailabilityApi = {
  list: () => apiGet<RentalData>("/rental-inventory"),
  add: (input: SourceFields) => apiSend<RentalSource>("POST", "/rental-inventory", input),
  update: (id: string, input: SourceFields) => apiSend<RentalSource>("PUT", `/rental-inventory/${enc(id)}`, input),
  remove: (id: string) => apiSend<{ ok: true }>("DELETE", `/rental-inventory/${enc(id)}`),
  check: (id: string) => apiSend<{ result: "checked" | "failed" | "skipped"; source: RentalSource }>("POST", `/rental-inventory/${enc(id)}/check`),
  refresh: () => apiSend<{ checked: number; failed: number; skipped: number }>("POST", "/rental-inventory/refresh"),
};
