// "Property details" tab of the CMA Builder: what Zillow, Redfin and Realtor.com show for the home (one Firecrawl page
// each, about 1 credit), next to the county building record. Backend: property-intelligence/portals.
import { Image as ImageIcon, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/lib/apiData";
import { cmaBuilderApi, dateTime, money, num, type PortalSite, type Report, SITE_LABEL, shortDate } from "@/lib/cmaBuilderApi";
import { btnGhost, cardCls } from "../shared";
import { PhotoGallery } from "./PhotoGallery";

const tile = (label: string, value: string) => (
  <div key={label} className="rounded-xl bg-[#F7F5F1] p-2.5">
    <div className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">{label}</div>
    <div className="font-display text-lg">{value}</div>
  </div>
);

export function OnlineDataTab({ r, reload }: { r: Report; reload: () => unknown }) {
  const [busy, setBusy] = useState<"" | "refresh" | "photos">("");
  const p = r.portals;

  const refresh = async () => {
    if (!window.confirm("Fetch fresh data from Zillow, Redfin and Realtor.com? This uses about 1 Firecrawl credit per site.")) return;
    setBusy("refresh");
    try {
      const res = await cmaBuilderApi.refresh(r.id, undefined, true);
      toast.success(res.id === r.id ? "Fetching fresh online data. This page updates by itself." : `Started version ${res.version} with fresh online data.`);
      await reload();
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy("");
    }
  };
  const togglePhotos = async (on: boolean) => {
    setBusy("photos");
    try {
      await cmaBuilderApi.update(r.id, { content: { showPortalPhotos: on } });
      toast.success(on ? "Photos will show on the seller's report" : "Photos hidden from the seller's report");
      await reload();
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy("");
    }
  };

  if (!p) {
    return (
      <section className={cardCls} data-testid="online-data-empty">
        <h2 className="font-display text-xl">Property details</h2>
        <p className="mt-1 text-sm text-stone-600">No Zillow, Redfin or Realtor.com data on this version yet. It's collected with the comparables when the online data service (Firecrawl) is set up.</p>
        <button type="button" className={`${btnGhost} mt-3`} disabled={!!busy} onClick={() => void refresh()}>{busy === "refresh" ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Fetch online data</button>
      </section>
    );
  }

  const ok = p.pages.filter(pg => pg.ok);
  // MLS ID: Zillow's first, then the other portals'.
  const mls = [...ok].sort((a, b) => Number(b.site === "zillow") - Number(a.site === "zillow")).map(pg => ({ id: pg.facts.mlsNumber, site: pg.site })).find(x => x.id);
  // Schools from every portal, one row per school.
  const schools = [...new Map(ok.flatMap(pg => pg.schools.map(sc => ({ ...sc, site: pg.site }))).map(sc => [sc.name.toLowerCase(), sc])).values()];
  const conflicts = p.factRows.filter(f => f.conflict);
  const cols: [PortalSite | "county" | "subject", string][] = [["subject", "This CMA"], ...ok.map(pg => [pg.site, SITE_LABEL[pg.site]] as [PortalSite, string]), ...(p.county ? [["county", "County record"] as ["county", string]] : [])];
  const scores = Object.assign({}, ...ok.map(pg => pg.scores)) as Record<string, number>;
  const history = ok.flatMap(pg => pg.history.map(h => ({ ...h, site: pg.site }))).sort((a, b) => b.date.localeCompare(a.date));
  const taxes = [...ok].sort((a, b) => b.taxes.length - a.taxes.length)[0]?.taxes ?? [];
  const comps = ok.flatMap(pg => pg.comps.map(c => ({ ...c, site: pg.site })));
  const inValuation = new Set(r.comparables.filter(c => ["zillow", "redfin", "realtor"].includes(c.source)).map(c => c.address.toLowerCase()));
  const showPhotos = r.content.showPortalPhotos !== false;

  return (
    <div className="space-y-4" data-testid="online-data">
      <section className={cardCls}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl">Property details</h2>
            {mls && <p className="mt-0.5 text-sm" data-testid="portal-mls">MLS ID <b>#{mls.id}</b> <span className="text-stone-500">(from {SITE_LABEL[mls.site]})</span></p>}
            <p className="text-sm text-stone-600">Read {dateTime(p.collectedAt)} · {p.creditsUsed} Firecrawl credit{p.creditsUsed === 1 ? "" : "s"} · reused for 3 days unless you fetch again.</p>
          </div>
          <button type="button" className={btnGhost} disabled={!!busy} onClick={() => void refresh()} data-testid="portal-refresh">{busy === "refresh" ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Fetch fresh data</button>
        </div>
        {p.notes.length > 0 && <ul className="mt-2 list-disc pl-5 text-xs text-stone-500">{p.notes.map(n => <li key={n}>{n}</li>)}</ul>}
      </section>

      {p.photos.length > 0 && (
        <section className={cardCls}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold"><ImageIcon className="size-4 text-[#9C7434]" /> Property photos ({p.photos.length})</h3>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={showPhotos} disabled={!!busy || !r.editable} onChange={e => void togglePhotos(e.target.checked)} data-testid="portal-photos-seller" /> Show photos on the seller's report
            </label>
          </div>
          <PhotoGallery photos={p.photos} />
          <p className="mt-1 text-xs text-stone-500">Listing photos from {SITE_LABEL[p.photos[0]!.source]}. Fine for your own listings; for other homes, check you may use them before showing sellers.</p>
        </section>
      )}

      {p.factRows.length > 0 && (
        <section className={`${cardCls} overflow-x-auto`}>
          <h3 className="font-semibold">Facts from every source</h3>
          {conflicts.length > 0 && <p className="mt-1 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="portal-conflicts">Sources disagree on <b>{conflicts.map(c => c.label).join(", ")}</b>. Confirm with the seller before relying on them.</p>}
          <table className="mt-2 w-full text-left text-[13px]">
            <thead className="text-stone-500"><tr><th className="py-1 pr-3">Fact</th>{cols.map(([, l]) => <th key={l} className="py-1 pr-3">{l}</th>)}</tr></thead>
            <tbody>
              {ok.some(pg => pg.listingUpdated) && (
                <tr className="border-t border-stone-100" data-testid="portal-updated">
                  <td className="py-1 pr-3 font-medium">Last updated</td>
                  {cols.map(([k]) => <td key={k} className="py-1 pr-3">{ok.find(pg => pg.site === k)?.listingUpdated ?? "–"}</td>)}
                </tr>
              )}
              {p.factRows.map(f => (
                <tr key={f.key} className={`border-t border-stone-100 ${f.conflict ? "bg-amber-50" : ""}`}>
                  <td className="py-1 pr-3 font-medium">{f.label}</td>
                  {cols.map(([k]) => <td key={k} className="py-1 pr-3">{f.values[k] ?? "–"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className={cardCls}>
        <h3 className="font-semibold">Activity, market and location</h3>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ok.flatMap(pg => [
            pg.facts.views != null ? tile(`${SITE_LABEL[pg.site]} views · saves`, `${num(Number(pg.facts.views))} · ${num(Number(pg.facts.saves))}`) : null,
            pg.facts.daysOnSite != null ? tile(`Days on ${SITE_LABEL[pg.site]}`, num(Number(pg.facts.daysOnSite))) : null,
          ])}
          {ok.map(pg => pg.market.saleToListPct ? tile("Area sale-to-list", `${pg.market.saleToListPct}%`) : null)}
          {ok.map(pg => pg.market.avgDaysToPending ? tile("Area days to pending", num(pg.market.avgDaysToPending)) : null)}
          {scores.walk != null && tile("Walk score", `${scores.walk}/100`)}
          {scores.transit != null && tile("Transit score", `${scores.transit}/100`)}
          {scores.flood != null && tile("Flood risk", `${scores.flood}/10`)}
          {scores.heat != null && tile("Heat risk", `${scores.heat}/10`)}
        </div>
      </section>

      {schools.length > 0 && (
        <section className={`${cardCls} overflow-x-auto`} data-testid="portal-schools">
          <h3 className="font-semibold">Nearby schools</h3>
          <table className="mt-2 w-full text-left text-[13px]">
            <thead className="text-stone-500"><tr><th className="py-1 pr-3">School</th><th className="py-1 pr-3">Grades</th><th className="py-1 pr-3 text-right">Distance</th><th className="py-1 pr-3 text-right">Rating</th><th className="py-1">Source</th></tr></thead>
            <tbody>
              {schools.map(sc => (
                <tr key={sc.name} className="border-t border-stone-100">
                  <td className="py-1 pr-3 font-medium">{sc.name}</td>
                  <td className="py-1 pr-3">{sc.grades ?? "–"}</td>
                  <td className="py-1 pr-3 text-right">{sc.distanceMi != null ? `${sc.distanceMi} mi` : "–"}</td>
                  <td className="py-1 pr-3 text-right">{sc.rating != null ? <span className={`inline-block min-w-10 rounded-full px-2 py-0.5 text-center text-xs font-semibold ${sc.rating >= 7 ? "bg-emerald-100 text-emerald-800" : sc.rating >= 4 ? "bg-amber-100 text-amber-900" : "bg-red-100 text-red-800"}`}>{sc.rating}/10</span> : "–"}</td>
                  <td className="py-1 text-stone-500">{SITE_LABEL[sc.site]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {/* <p className="mt-1 text-xs text-stone-500">Ratings are the portal's (GreatSchools, out of 10). Attendance zones can change; check with the district.</p> */}
        </section>
      )}

      {(history.length > 0 || taxes.length > 0) && (
        <section className={`${cardCls} grid gap-4 md:grid-cols-2`}>
          <div>
            <h3 className="font-semibold">Price history</h3>
            <table className="mt-2 w-full text-[13px]"><tbody>
              {history.slice(0, 10).map(h => <tr key={`${h.site}${h.date}${h.event}`} className="border-t border-stone-100"><td className="py-1 pr-2">{shortDate(h.date)}</td><td className="py-1 pr-2">{h.event}</td><td className="py-1 text-right">{money(h.price)}</td><td className="py-1 pl-2 text-xs text-stone-500">{SITE_LABEL[h.site]}</td></tr>)}
            </tbody></table>
          </div>
          <div>
            <h3 className="font-semibold">Tax and assessment</h3>
            <table className="mt-2 w-full text-[13px]"><thead className="text-stone-500"><tr><th className="text-left">Year</th><th className="text-right">Tax</th><th className="text-right">Assessed</th></tr></thead><tbody>
              {taxes.slice(0, 10).map(t => <tr key={t.year} className="border-t border-stone-100"><td className="py-1">{t.year}</td><td className="py-1 text-right">{money(t.tax)}</td><td className="py-1 text-right">{money(t.assessed)}</td></tr>)}
            </tbody></table>
          </div>
        </section>
      )}

      {comps.length > 0 && (
        <section className={`${cardCls} overflow-x-auto`}>
          <h3 className="font-semibold">Comparables the portals list</h3>
          <table className="mt-2 w-full text-left text-[13px]">
            <thead className="text-stone-500"><tr><th className="py-1 pr-2">Property</th><th className="py-1 pr-2 text-right">Price</th><th className="py-1 pr-2">Sold</th><th className="py-1 pr-2">Bd/Ba</th><th className="py-1 pr-2">Sq ft</th><th className="py-1 pr-2">Source</th><th className="py-1">In Comparables tab</th></tr></thead>
            <tbody>
              {comps.map(c => (
                <tr key={`${c.site}${c.address}`} className="border-t border-stone-100">
                  <td className="py-1 pr-2">{c.address}</td>
                  <td className="py-1 pr-2 text-right">{money(c.price)}</td>
                  <td className="py-1 pr-2">{c.soldDate ? shortDate(c.soldDate) : "–"}</td>
                  <td className="py-1 pr-2">{num(c.beds, 1)}/{num(c.baths, 1)}</td>
                  <td className="py-1 pr-2">{num(c.sqft)}</td>
                  <td className="py-1 pr-2">{SITE_LABEL[c.site]}</td>
                  <td className="py-1">{inValuation.has(c.address.toLowerCase()) ? "Yes" : <span className="text-stone-400">No date</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-xs text-stone-500">Those with a sale date (from the portal or Cook County records) are in the Comparables tab, unselected; tick them there to use them in the value.</p>
        </section>
      )}
    </div>
  );
}
