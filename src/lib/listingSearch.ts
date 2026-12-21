// Listings search (Michael 12-07, #team-app-design 1796652311.865999): type or say an address,
// seller, agent, MLS #, town, ZIP or price. Free, runs in the browser, no AI per search.

const ABBR: Record<string, string> = {
  north: "n", south: "s", east: "e", west: "w",
  street: "st", avenue: "ave", av: "ave", drive: "dr", road: "rd", court: "ct", boulevard: "blvd",
  place: "pl", lane: "ln", parkway: "pkwy", terrace: "ter", circle: "cir", highway: "hwy", square: "sq",
  illinois: "il", mount: "mt", saint: "st", fort: "ft",
  first: "1st", second: "2nd", third: "3rd", fourth: "4th", fifth: "5th",
};

// Filler a person says out loud: "find the listing on Gideon Avenue please".
const STOP = new Set([
  "find", "show", "me", "the", "a", "an", "listing", "listings", "at", "on", "for", "please", "open", "search",
  "look", "up", "where", "is", "my", "our", "property", "house", "home", "pull", "get", "go", "to", "of", "and",
  "in", "that", "one", "can", "you", "i", "need", "want", "number", "unit", "apt", "apartment", "suite", "mls",
  "um", "uh", "like", "hey", "ok", "okay", "it", "its", "with", "by", "from", "listed", "seller", "sellers",
]);

const norm = (s: string) =>
  s.toLowerCase()
    .replace(/\$\s?([\d,.]+)\s?k\b/g, (_, n) => String(Math.round(parseFloat(n.replace(/,/g, "")) * 1000)))
    .replace(/\$\s?([\d,.]+)\s?(m|million)\b/g, (_, n) => String(Math.round(parseFloat(n.replace(/,/g, "")) * 1e6)))
    .replace(/(\d),(\d)/g, "$1$2")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export const words = (s: string) => norm(s).split(" ").filter(Boolean).map(w => ABBR[w] ?? w);

/** Meaningful query words (fillers dropped). Keeps everything if only fillers were said. */
export function queryWords(q: string) {
  const all = words(q);
  const kept = all.filter(w => !STOP.has(w));
  return kept.length ? kept : all;
}

function edits(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

// Street types, directions, state: they help rank but never decide a match alone ("Gideon Street" still finds Gideon Ave).
const WEAK = new Set(["n", "s", "e", "w", "st", "ave", "dr", "rd", "ct", "blvd", "pl", "ln", "pkwy", "ter", "cir", "hwy", "sq", "il", "way", "unit"]);

// Consonant outline for words a voice engine misspells: "Dundy"/"Dundee" → "dnd", "Hoin"/"Hoyne" → "hn".
const outline = (w: string) => w.replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1");

/** How well one query word matches the listing's words: 3 exact, 2 starts-with, 1 near miss (voice spelling), 0 none. */
function wordHit(w: string, hay: string[], compact: string) {
  let best = 0;
  for (const h of hay) {
    if (h === w) return 3;
    if (h.startsWith(w)) best = Math.max(best, 2);
    else if (/^\d+$/.test(w) && w.length >= 3 && h.includes(w)) best = Math.max(best, 2);
    else if (w.length >= 5 && !/\d/.test(w) && edits(w, h, w.length >= 8 ? 2 : 1) <= (w.length >= 8 ? 2 : 1)) best = Math.max(best, 1);
  }
  if (!best && w.length >= 4 && compact.includes(w)) best = 1;
  if (!best && w.length >= 4 && !/\d/.test(w)) {
    const o = outline(w);
    if (o.length >= 2 && hay.some(h => h.length >= 4 && h[0] === w[0] && outline(h) === o)) best = 1;
  }
  return best;
}

export type Searchable = { fields: (string | undefined | null)[] };

export function scoreItem(qw: string[], fields: (string | undefined | null)[]) {
  const hay = words(fields.filter(Boolean).join(" "));
  const compact = hay.join("");
  const strong = qw.filter(w => !WEAK.has(w));
  const need = strong.length ? strong : qw;
  let matched = 0;
  let pts = 0;
  for (const w of qw) {
    const s = wordHit(w, hay, compact);
    if (!s) continue;
    pts += s;
    if (need.includes(w)) matched++;
  }
  // "cobble wood" said as two words → "cobblewood"
  if (matched < need.length && need.length > 1 && compact.includes(need.join(""))) { matched = need.length; pts += need.length * 2; }
  return { matched, pts, need: need.length };
}

/**
 * Filter + rank. Every real word said must match ("all"); if nothing matches every word,
 * fall back to the listings matching the most words ("closest") so a misheard word never empties the page.
 */
export function searchItems<T>(q: string, items: T[], fields: (t: T) => (string | undefined | null)[]): { rows: T[]; mode: "none" | "all" | "closest" } {
  const qw = queryWords(q);
  if (!qw.length) return { rows: items, mode: "none" };
  const scored = items.map((t, i) => ({ t, i, ...scoreItem(qw, fields(t)) }));
  const rank = (a: (typeof scored)[number], b: (typeof scored)[number]) => b.pts - a.pts || a.i - b.i;
  const all = scored.filter(s => s.matched === s.need);
  if (all.length) return { rows: all.sort(rank).map(s => s.t), mode: "all" };
  const top = Math.max(0, ...scored.map(s => s.matched));
  const need = scored[0]?.need ?? 0;
  if (top === 0 || (need > 2 && top < need / 2)) return { rows: [], mode: "all" };
  return { rows: scored.filter(s => s.matched === top).sort(rank).map(s => s.t), mode: "closest" };
}

/** Spoken text → search box: "Find 2106 Gideon Avenue." → "2106 Gideon Avenue" */
export const spokenToBox = (s: string) => s.replace(/[.,!?;:"“”]+/g, " ").replace(/\s+/g, " ").trim();

/** Words the speech engine should spell right: street names, sellers, agents. */
export function listingKeyterms(rows: { address: string; sellerName?: string; agentName?: string }[]) {
  const out = new Set<string>();
  for (const r of rows) {
    const street = r.address.split(",")[0].replace(/^\d+[\w-]*\s+/, "").replace(/#.*$/, "").trim();
    if (street) out.add(street);
    if (r.sellerName) out.add(r.sellerName);
    if (r.agentName) out.add(r.agentName);
  }
  return [...out].filter(t => t.length >= 3 && t.length <= 50).slice(0, 60);
}
