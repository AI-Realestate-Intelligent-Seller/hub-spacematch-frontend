// "Request a CMA" (/new) → a CMA Builder request on the picked listing.
// The form keeps its familiar fields; this turns them into the builder's subject property and
// search instructions. Pure (no network), so the form only adds the listing's defaults and sends it.
import type { Subject } from "./cmaBuilderApi";
import { CONDITIONS, type PropertyType } from "./cmaBuilderConstants";

type Strings = Record<string, string>;
export type RequestUpgrade = { item: string; year?: string; notes?: string };

export type CmaRequestInput = {
  kind: "residential" | "commercial";
  form: Strings; // the form's fields (street, city, beds, condition, notes, …)
  commercial?: Strings; // building facts (commercial only)
  upgrades: RequestUpgrade[];
  mlsNumber?: string | null; // from the picked listing
  investorNote?: string | null; // investor / ARV request, summarised
};

const RESIDENTIAL_TYPE: Record<string, PropertyType> = {
  "Single-family": "single_family",
  Townhome: "townhome",
  Condo: "condo",
  "2–4 unit": "multi_2_4",
  Other: "other",
};
// The commercial form words condition differently; map it onto the builder's scale.
const COMMERCIAL_CONDITION: Record<string, (typeof CONDITIONS)[number]> = {
  "Needs major work": "Needs work",
  "Dated but functional": "Original / dated",
  "Average / well maintained": "Average / well maintained",
  "Recently renovated": "Fully renovated",
  "New construction": "Fully renovated",
};
const MAX_SQFT = 50_000; // the builder's limit; larger buildings go into the instructions instead
const MAX_INSTRUCTIONS = 2000;

const digits = (v: string | undefined) => {
  const n = Number((v ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const int = (v: string | undefined) => {
  const n = digits(v);
  return n === null ? null : Math.round(n);
};
/** "2-car detached" → 2; "none" → 0; anything else unknown. */
const garageSpaces = (v: string | undefined) => {
  const s = (v ?? "").toLowerCase();
  if (!s.trim()) return null;
  if (/\b(no|none)\b/.test(s)) return 0;
  const n = s.match(/(\d+)/);
  return n ? Math.min(20, Number(n[1])) : null;
};
/** "650k", "$1.2 million", "650000" → dollars. */
const dollars = (v: string | undefined) => {
  const s = (v ?? "").toLowerCase().replace(/[$,\s]/g, "");
  const m = s.match(/^(\d+(?:\.\d+)?)(k|m|million|thousand)?/);
  if (!m) return null;
  const n =
    Number(m[1]) *
    (m[2] === "k" || m[2] === "thousand"
      ? 1_000
      : m[2] === "m" || m[2] === "million"
        ? 1_000_000
        : 1);
  return n >= 1000 ? Math.round(n) : null;
};
const clip = (s: string, max: number) =>
  s.length > max ? `${s.slice(0, max - 1)}…` : s;

export function cmaPropertyType(
  kind: CmaRequestInput["kind"],
  formType: string,
): PropertyType {
  if (kind === "commercial") return /land/i.test(formType) ? "land" : "other";
  return RESIDENTIAL_TYPE[formType] ?? "other";
}

export function buildCmaRequest(input: CmaRequestInput): {
  subject: Subject;
  instructions: string | null;
} {
  const f = input.form;
  const c = input.commercial ?? {};
  const commercial = input.kind === "commercial";
  const propertyType = cmaPropertyType(input.kind, f.propertyType ?? "");
  const street = `${f.street.trim()}${f.unit?.trim() ? ` #${f.unit.trim().replace(/^#/, "")}` : ""}`;
  const state = (f.state || "IL").trim().toUpperCase();
  const address =
    `${street}, ${f.city.trim()}, ${state} ${f.zip.trim()}`.trim();

  const full = digits(f.bathsFull);
  const half = digits(f.bathsHalf);
  const sqftRaw = int(commercial ? c.buildingSf || f.sqft : f.sqft);
  const condition = commercial
    ? (COMMERCIAL_CONDITION[f.condition] ?? null)
    : (CONDITIONS as readonly string[]).includes(f.condition)
      ? (f.condition as (typeof CONDITIONS)[number])
      : null;

  const features = [
    ...input.upgrades.map(
      u =>
        `${u.item}${u.year ? ` (${u.year})` : ""}${u.notes ? `: ${u.notes}` : ""}`,
    ),
    f.basement ? `Basement: ${f.basement}` : "",
    f.garage ? `Garage: ${f.garage}` : "",
    f.hoaDues ? `HOA: ${f.hoaDues}` : "",
  ]
    .filter(Boolean)
    .map(x => clip(x, 60))
    .slice(0, 20);

  const subject: Subject = {
    address,
    street,
    city: f.city.trim() || null,
    state,
    zip: f.zip.trim() || null,
    propertyType,
    beds: commercial ? null : digits(f.beds),
    baths:
      full === null && half === null ? null : (full ?? 0) + 0.5 * (half ?? 0),
    sqft:
      sqftRaw !== null && sqftRaw >= 200 && sqftRaw <= MAX_SQFT
        ? sqftRaw
        : null,
    lotSqft: commercial ? int(c.landSf) : null,
    yearBuilt: int(f.yearBuilt),
    condition,
    garageSpaces: garageSpaces(f.garage),
    askingPrice: dollars(f.sellerPriceExpectation),
    mlsNumber: input.mlsNumber?.trim() || null,
    features,
  };

  const line = (label: string, v: string | undefined) =>
    v?.trim() ? `${label}: ${v.trim()}` : "";
  const instructions = [
    commercial
      ? `Commercial property: ${f.propertyType}. Value by sales comparison.`
      : "",
    sqftRaw !== null && sqftRaw > MAX_SQFT
      ? `Building size: ${sqftRaw.toLocaleString()} sq ft.`
      : "",
    ...(commercial
      ? [
          line("Units", c.units),
          line("Unit mix", c.unitMix),
          line("Stories", c.stories),
          line("Zoning", c.zoning),
          line("Parking", c.parking),
          line("PINs", c.pins),
          line("Occupancy", c.occupancy),
          line("Sale type", c.saleType),
          line("Gross income", c.grossIncome),
          line("Operating expenses", c.operatingExpenses),
          line("NOI", c.noi),
          line("Property taxes", c.propertyTaxes),
          line("Expense structure", c.expenseStructure),
          line("Tenants", c.tenants),
          line("CapEx", c.capex),
          line("Other data", c.dataSources),
        ]
      : []),
    line("Other upgrades", f.otherUpgrades),
    line("Known issues", f.knownIssues),
    line("Purpose", f.purpose),
    line("Seller's timeline", f.timeline),
    line("Needed by", f.neededBy),
    commercial ? "" : line("Schools", f.schools),
    input.investorNote ? `Investor request: ${input.investorNote}` : "",
    line("Comp preferences", f.compNotes),
    line("Additional information", f.notes),
  ]
    .filter(Boolean)
    .join("\n");

  return {
    subject,
    instructions: instructions ? clip(instructions, MAX_INSTRUCTIONS) : null,
  };
}
