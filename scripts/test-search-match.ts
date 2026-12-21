// Offline check of Home search loose matching (src/lib/searchMatch.ts) over the
// static catalogs GlobalSearch searches (shortcuts, places, forms, tools, docs,
// playbooks, templates, scripts, team). Run: npx tsx scripts/test-search-match.ts

import { FORMS } from "../convex/formDefs";
import { DOCS, TEAM, TOOLS } from "../src/lib/hub";
import { PLAYBOOKS } from "../src/lib/playbooks";
import { SEARCH_PLACES } from "../src/lib/searchCatalog";
import {
  allIn,
  INTENTS,
  intentScore,
  intentText,
  score,
  terms,
} from "../src/lib/searchMatch";
import { SCRIPTS, TEMPLATES } from "../src/lib/templates";

function top(q: string) {
  const ts = terms(q);
  const iq = intentText(q, ts);
  const out: { t: string; s: number }[] = [];
  const add = (t: string, s: number) => s && out.push({ t, s });
  for (const it of INTENTS) add(it.title, intentScore(it, q, iq));
  for (const p of SEARCH_PLACES) {
    const s = score(ts, p.title, p.sub, p.keys, p.kind);
    add(`Place: ${p.title}`, s && s + (allIn(ts, p.title) ? 112 : 4));
  }
  for (const f of FORMS) {
    const s = score(ts, f.title, f.blurb, f.group);
    add(`Form: ${f.title}`, s && s + 2);
  }
  for (const t of TOOLS)
    add(`Tool: ${t.name}`, score(ts, t.name, t.note, t.tags));
  for (const d of DOCS)
    add(`Doc: ${d.name}`, score(ts, d.name, d.note, d.tags));
  for (const p of PLAYBOOKS) {
    const s = score(ts, p.title, p.summary, p.tags);
    add(`Playbook: ${p.title}`, s && s + 2);
  }
  for (const t of TEMPLATES)
    add(`Template: ${t.title}`, score(ts, t.title, t.note, t.section));
  for (const x of SCRIPTS)
    add(`Script: ${x.title}`, score(ts, x.title, x.use, x.group));
  for (const p of TEAM)
    add(`Team: ${p.name}`, score(ts, p.name, p.role, p.does));
  return out
    .sort((a, b) => b.s - a.s)
    .slice(0, 9)
    .map(h => h.t);
}

const CASES: [string, string][] = [
  ["Find me a lender", "Find a lender"],
  ["I need a mortgage guy", "Find a lender"],
  ["someone to take pictures of the house", "Listing prep & media"],
  ["who does closings", "Find an attorney"],
  ["I need a lawyer for my client", "Find an attorney"],
  ["get the house inspected", "Find an inspector"],
  ["someone to fix the roof", "Find a contractor"],
  ["what's this house worth", "Request a CMA"],
  ["how much can I rent my condo for", "Request a lease CMA"],
  ["I need yard signs", "Marketing request"],
  ["send postcards to the neighborhood", "Seller mailers"],
  ["how do I get paid", "Deal / commission sheet"],
  ["who can help me move", "Movers & storage"],
  ["homeowners insurance", "Insurance"],
  ["title company", "Title & closing"],
  ["what do I say to a seller", "Scripts & emails"],
  ["how much will my seller walk away with", "Seller net sheet"],
  ["make my email signature", "Email signature"],
  ["stage the condo", "Listing prep & media"],
  ["new agent training", "SpaceMatch Academy"],
  ["open house sign in", "Open house sign-in (QR)"],
  ["link in bio", "My page (link in bio)"],
  ["where is my page", "My page (link in bio)"],
  ["my instagram link", "My page (link in bio)"],
  ["appointment setting script", "Appointment-setting call script"],
  ["call script for a new lead", "Appointment-setting call script"],
  ["book an appointment with a lead", "Appointment-setting call script"],
];
let fail = 0;
for (const [q, want] of CASES) {
  const hits = top(q);
  const ok = hits.slice(0, 3).includes(want);
  if (!ok) fail++;
  console.log(
    `${ok ? "✅" : "❌"} "${q}" → ${hits.slice(0, 3).join(" | ") || "(nothing)"}`,
  );
}
console.log(fail ? `\n${fail} FAILED` : "\nAll passed");
process.exit(fail ? 1 : 0);
