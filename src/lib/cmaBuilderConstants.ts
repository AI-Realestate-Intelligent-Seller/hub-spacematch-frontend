// CMA Builder constants with no imports, so pure helpers (cmaFromRequest.ts) can use them without the API client.
export type PropertyType = "single_family" | "townhome" | "condo" | "multi_2_4" | "land" | "other";
export const CONDITIONS = ["Needs work", "Original / dated", "Average / well maintained", "Partially updated", "Fully renovated"] as const;
