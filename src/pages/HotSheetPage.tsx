import { ExternalLink, Flame, Loader2, Mail, Users } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { AgentSelect, LoftyNote } from "@/components/hub/DailyTools";
import { EmptyState, FieldError, LoadError, Skeleton } from "@/components/hub/FormState";
import { btnDark, btnLight, Card, CopyBtn, H2, input, label, PageHead } from "@/components/hub/mm";
import { AreaPicker } from "@/components/hub/AreaPicker";
import { apiErrorMessage, fieldErrors } from "@/lib/apiData";
import { dailyToolsApi, type HotRow, type HotSheet, leadUrl, useHotSheet } from "@/lib/dailyToolsApi";
import { marketMeApi } from "@/lib/marketApi";
import { prettyDate } from "@/lib/marketMe";
import { areaLabel } from "../../convex/marketDefs";

// /hot-sheet — yesterday's MLS changes in the agent's areas (MLS Grid, the licensed MRED feed), the Lofty buyers each
// home fits, and a draft postcard for homes that came off the market. Copy only: the Hub never texts a client.
const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const shortArea = (a: string) => areaLabel(a).replace(/ \(.*$/, "");
const SECTIONS = [
  { kind: "new", title: "New listings", say: (n: number) => `${n} new ${n === 1 ? "home" : "homes"} hit the market in`, ask: "Want the list?" },
  { kind: "price", title: "Price changes", say: (n: number) => `${n} ${n === 1 ? "home" : "homes"} had a price change in`, ask: "Want me to send the new prices?" },
  { kind: "back", title: "Back on market", say: (n: number) => `${n} ${n === 1 ? "home" : "homes"} came back on the market in`, ask: "Want another look?" },
  { kind: "off", title: "Expired, cancelled and withdrawn", say: (n: number) => `${n} ${n === 1 ? "home" : "homes"} came off the market in`, ask: "Want to talk about what that means for your plans?" },
] as const;

function Postcard({ row, day, agent }: { row: HotRow; day: string; agent?: string }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [f, setF] = useState({ city: row.city ?? "", state: row.state ?? "IL", zip: row.zip ?? "" });
  if (!open) return <button type="button" className={`${btnLight} mt-3`} onClick={() => setOpen(true)} data-testid="hot-postcard"><Mail className="size-[18px]" /> Send the owner a postcard</button>;
  const create = async () => {
    setBusy(true);
    try {
      const r = await dailyToolsApi.postcard({ day, key: row.key, ...f, agentEmail: agent });
      if (r.reused) toast(r.sentOn ? `You mailed this home a card on ${prettyDate(r.sentOn)}.` : "You already have a postcard for this home.");
      navigate(`/mailers?open=${r.campaignId}`);
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.error(apiErrorMessage(e));
      setBusy(false);
    }
  };
  const field = (k: "city" | "state" | "zip", name: string) => (
    <div>
      <label className={label} htmlFor={`${row.key}-${k}`}>{name}</label>
      <input id={`${row.key}-${k}`} className={input} readOnly={!!row[k]} value={f[k]} maxLength={k === "state" ? 2 : 60} onChange={e => setF({ ...f, [k]: e.target.value })} />
      <FieldError msg={errors[k]} />
    </div>
  );
  return (
    <div className="mt-3 space-y-3 rounded-xl bg-[#F7F5F1] p-3" data-testid="hot-postcard-form">
      <p className="text-[16px]"><b>{row.street}</b>, addressed to Current Resident. This makes a draft with the home value card. Nothing is mailed or charged now.</p>
      <div className="grid gap-2 sm:grid-cols-3">{field("city", "City")}{field("state", "State")}{field("zip", "ZIP code")}</div>
      <label className="flex min-h-11 items-center gap-3 text-[16px]"><input type="checkbox" className="size-5 shrink-0" checked={sure} onChange={e => setSure(e.target.checked)} /> This is the right address</label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnDark} disabled={!sure || busy} onClick={() => void create()} data-testid="hot-postcard-create">{busy && <Loader2 className="size-[18px] animate-spin" />} Create the draft</button>
        <button type="button" className={btnLight} disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}

function Home({ row: r, day, agent }: { row: HotRow; day: string; agent?: string }) {
  const change = r.oldPrice ? Math.round(((r.price - r.oldPrice) / r.oldPrice) * 1000) / 10 : null;
  const facts = [r.beds !== undefined && `${r.beds} bd`, r.baths !== undefined && `${r.baths} ba`, r.sqft && `${r.sqft.toLocaleString()} sqft`, r.dom !== undefined && `${r.dom} ${r.dom === 1 ? "day" : "days"} on market`].filter(Boolean);
  return (
    <li className="py-4" data-testid="hot-home">
      <div className="text-[17px] font-bold">{[r.street, r.city].filter(Boolean).join(", ")}</div>
      <div className="text-[16px] font-semibold">
        {r.oldPrice ? `${usd(r.oldPrice)} → ${usd(r.price)}` : usd(r.price)}
        {change !== null && <span className="ml-2 text-[#7a5a26]">{change < 0 ? "down" : "up"} {Math.abs(change)}%</span>}
      </div>
      <div className="text-[15px] text-stone-700">{facts.join(" · ")}</div>
      <div className="text-[15px] text-stone-600">{r.status} · {r.areas.filter(a => r.areas.length === 1 || a !== "chicago").map(shortArea).join(", ")} · MLS #{r.mls}</div>
      {r.buyers.length > 0 && (
        <div className="mt-3 space-y-3 rounded-xl bg-[#F7F5F1] p-3" data-testid="hot-buyers">
          <p className="text-[16px] font-bold">Fits {r.buyers.length === 1 ? "1 buyer" : `${r.buyers.length} of your buyers`}</p>
          {r.buyers.map(b => (
            <div key={b.leadId}>
              <p className="text-[16px] leading-snug"><b>{b.name}:</b> {b.text}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <CopyBtn text={b.text} label="Copy text" />
                <a href={leadUrl(b.leadId)} target="_blank" rel="noreferrer" className={btnLight}><ExternalLink className="size-[18px]" /> Open in Lofty</a>
              </div>
            </div>
          ))}
        </div>
      )}
      {r.kind === "off" && <Postcard row={r} day={day} agent={agent} />}
    </li>
  );
}

function Buyers({ data }: { data: HotSheet }) {
  const b = data.buyers;
  if (!b) return null;
  const fits = data.sheet?.rows.filter(r => r.buyers.length).length ?? 0;
  const n = b.stats?.usableBuyers ?? 0;
  return (
    <Card testid="hot-buyer-summary">
      <H2>Your buyers</H2>
      <LoftyNote day={b.day} stale={b.stale} error={b.error} />
      {b.stats && (
        <p className="mt-2 text-[16px]">
          {n === 0 ? "None of your Lofty buyers have both an area and a price range saved. Add them in Lofty and matches show up here."
            : `${n} ${n === 1 ? "buyer has" : "buyers have"} an area and a price range saved in Lofty.${data.sheet ? ` ${fits === 0 ? "No home below fits them." : `${fits} ${fits === 1 ? "home" : "homes"} below ${fits === 1 ? "fits" : "fit"}.`}` : ""}`}
        </p>
      )}
    </Card>
  );
}

export function HotSheetPage() {
  const [params, setParams] = useSearchParams();
  const agent = params.get("agent") ?? undefined;
  const { data, error, reload } = useHotSheet(agent);
  const [edit, setEdit] = useState(false);
  const sheet = data?.sheet;
  const areas = data?.areas ?? [];
  const place = areas.length === 1 ? shortArea(areas[0]!) : "your areas";

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-6" data-testid="hot-sheet-page">
      <PageHead title="Daily hot sheet" sub="Yesterday's MLS changes in the areas you work, and which of your buyers they fit." />
      {!data ? (error ? <LoadError error={error} onRetry={() => void reload()} what="your hot sheet" /> : <Skeleton label="Loading your hot sheet" rows={3} className="h-36" />) : (
        <>
          <AgentSelect agents={data.agents} value={agent ?? ""} onChange={e => { setEdit(false); setParams(e ? { agent: e } : {}); }} />
          {!data.agentName ? (
            <EmptyState icon={<Users className="size-8" />} title="No hot sheet for this account">{data.agents ? "Pick an agent above to see their hot sheet." : "This page is for agents on the team."}</EmptyState>
          ) : (
            <>
              {!data.connected && (
                <p className="rounded-xl bg-amber-50 p-3 text-[16px] leading-snug text-amber-950" data-testid="hot-not-connected">
                  The MLS feed isn't connected yet, so there are no homes to show. Pick your areas now and they'll be ready when it is.
                </p>
              )}
              {agent ? (
                <p className="text-[16px]"><b>Areas:</b> {areas.map(shortArea).join(", ") || "None picked yet. The agent picks them on this page."}</p>
              ) : edit || !areas.length ? (
                <AreaPicker areas={areas} zips onSave={a => marketMeApi.saveSettings({ areas: a }).then(() => setEdit(false))} />
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="min-w-0 flex-1 text-[16px]"><b>My areas:</b> {areas.map(shortArea).join(", ")}</p>
                  <button type="button" className={btnLight} onClick={() => setEdit(true)} data-testid="hot-change-areas">Change</button>
                </div>
              )}
              <Buyers data={data} />
              {areas.length > 0 && data.connected && (!sheet || sheet.stale) && (
                <p className="rounded-xl bg-amber-50 p-3 text-[16px] leading-snug text-amber-950" data-testid="hot-stale">
                  Today's hot sheet isn't in yet. It comes in after 6 AM Chicago time.{sheet ? ` Below is what changed on ${prettyDate(sheet.covers)}.` : ""}
                </p>
              )}
              {sheet && sheet.waitingFor.length > 0 && <p className="text-[16px]">{sheet.waitingFor.join(", ")}: the first homes come with the next morning update.</p>}
              {sheet && areas.length > 0 && SECTIONS.map(s => {
                const rows = sheet.rows.filter(r => r.kind === s.kind);
                const text = `${s.say(rows.length)} ${place} ${sheet.stale ? `on ${prettyDate(sheet.covers)}` : "yesterday"}. ${s.ask}`;
                return (
                  <Card key={s.kind} testid={`hot-${s.kind}`}>
                    <H2>{s.title} ({rows.length})</H2>
                    {rows.length === 0 ? <p className="text-[16px] text-stone-700">None {sheet.stale ? "that day" : "yesterday"}.</p> : (
                      <>
                        <p className="rounded-xl bg-[#F7F5F1] p-3 text-[16px] leading-snug">{text}</p>
                        <div className="mt-2"><CopyBtn text={text} label="Copy text" /></div>
                        <ul className="mt-2 divide-y divide-stone-100">{rows.map(r => <Home key={r.key} row={r} day={sheet.day} agent={agent} />)}</ul>
                      </>
                    )}
                  </Card>
                );
              })}
              {!sheet && data.connected && areas.length > 0 && <EmptyState icon={<Flame className="size-8" />} title="Your first hot sheet is on its way" />}
              <p className="text-[15px] text-stone-600">The Hub never texts your clients. Copy a message and send it yourself.</p>
            </>
          )}
        </>
      )}
    </div>
  );
}
