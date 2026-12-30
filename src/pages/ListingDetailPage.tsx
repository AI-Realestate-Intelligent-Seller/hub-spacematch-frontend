import { ArrowLeft, Check, ChevronDown, ClipboardPaste, Clapperboard, Copy, ExternalLink, Eye, EyeOff, FileBarChart, Loader2, Mail, MailPlus, MessageSquare, PlugZap, Presentation, RefreshCw, Send, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { LAUNCH_STEPS, LISTING_STATUSES } from "../../convex/launchSteps";
import { parseShowingTime } from "../../convex/showingtimeParse";
import { FieldError, StatusChip, ago, errMsg, fieldCls, inputCls } from "./ListingsPage";
import { centsToPrice, check, detailsSchema, digitsOnly, eventSchema, orNull, priceToCents, rules, suggestionSchema, typeName, typePhone, typePrice } from "@/lib/listingForms";
import { fieldErrors, type Listing, type ListingEvent, type ListingMetric, listingsApi, type SocialPlatform, type SocialStat, socialApi, useListingsData, type ZillowFacts } from "@/lib/listingsApi";
import { formatFreeAddress, formatPrice } from "../../convex/address";
import { AgentAdCampaigns } from "../components/hub/AdCampaigns";
import { ListingAdOrder } from "../components/hub/AdOrder";
import { PlanBuilder } from "./ListingPlanPage";
import { listingPlanApi, planBuilding } from "@/lib/listingPlanApi";
import { CmaListingButton } from "@/components/cma/CmaListingButton";
import { LaunchPanel } from "@/components/hub/LaunchPanel";
import { ListingTeam, teamLine } from "@/components/hub/ListingTeam";
import { EmptyState, LoadError, Skeleton } from "@/components/hub/FormState";
import { Skeleton as Placeholder } from "@/components/ui/skeleton";
import { api as backendApi } from "@/lib/api";
import { notifyDataChanged, useApiData } from "@/lib/apiData";

type Tab = "launch" | "steps" | "numbers" | "next" | "ads" | "activity" | "details";
const TABS: [Tab, string][] = [["launch", "Launch tools"], ["steps", "Launch steps"], ["numbers", "Weekly numbers"], ["next", "Next steps"], ["ads", "Ads & web"], ["activity", "Activity"], ["details", "Details"]];
const wkLabel = (w: string) => new Date(`${w}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const shiftWeek = (w: string, n: number) => new Date(new Date(`${w}T12:00:00Z`).getTime() + n * 7 * 864e5).toISOString().slice(0, 10);

function SellerLink({ l }: { l: Listing }) {
  const url = `${window.location.origin}/s/${l.token}`;
  const [params, setParams] = useSearchParams();
  const [emailOpen, setEmailOpen] = useState(false);
  const { data: google, error: googleError } = useApiData("google-mail:account", () => backendApi<{ configured: boolean; email: string | null }>("/google-mail"));
  const googleUrl = `/api/v1/google-mail/seller/${encodeURIComponent(l._id)}`;
  const googleResult = params.get("googleMail");
  useEffect(() => {
    if (!googleResult) return;
    if (googleResult === "cancelled") toast.info("Google account connection cancelled.");
    else if (googleResult === "missing-seller") toast.info("Google account connected. Add the seller’s email to continue.");
    else toast.error("Could not connect your Google account. Try again.");
    setParams(previous => {
      const next = new URLSearchParams(previous);
      next.delete("googleMail");
      return next;
    }, { replace: true });
  }, [googleResult, setParams]);
  const first = l.sellerName.split(/\s+/)[0];
  const msg = `Hi ${first}! Here's your private SpaceMatch page for ${l.address.split(",")[0]}. It updates live as we launch and market your home: ${url}`;
  return (
    <section className="rounded-2xl bg-[#0A0A0A] p-4 text-white">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] uppercase tracking-[0.25em] text-[#D9BC8C]">Seller's live page</div>
        <div className="text-xs text-white/60">{l.sellerLastSeenAt ? `Seller opened ${ago(l.sellerLastSeenAt)}` : "Seller hasn't opened it yet"}</div>
      </div>
      <div className="mt-2 truncate rounded-lg bg-white/10 px-3 py-2 font-mono text-xs text-white/80">{url}</div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <button onClick={() => navigator.clipboard.writeText(url).then(() => toast.success("Link copied"))} className="flex items-center justify-center gap-1.5 rounded-xl bg-[#9C7434] py-2.5 font-semibold"><Copy className="size-4" /> Copy</button>
        <a href={`sms:${(l.sellerPhone ?? "").replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(msg)}`} className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5"><MessageSquare className="size-4" /> Text seller</a>
        <button type="button" onClick={() => setEmailOpen(open => !open)} aria-expanded={emailOpen} disabled={!l.sellerEmail} title={l.sellerEmail ? undefined : "Add the seller’s email in Details"} className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 disabled:opacity-50"><Mail className="size-4" /> Email seller</button>
        <a href={url} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5"><ExternalLink className="size-4" /> Seller view</a>
      </div>
      {emailOpen && l.sellerEmail && (
        <div className="mt-2 flex flex-wrap gap-3 text-sm text-white/80">
          {!google && !googleError && <span role="status">Loading Gmail options…</span>}
          {google?.configured && <a href={googleUrl} target="_blank" rel="noreferrer" className="underline">Open in Gmail</a>}
          <a href={`mailto:${l.sellerEmail}?subject=${encodeURIComponent(`Your listing page · ${l.address.split(",")[0]}`)}&body=${encodeURIComponent(msg)}`} className="underline">Open in email app</a>
          {google?.configured && google.email && <a href={`${googleUrl}?switch=1`} target="_blank" rel="noreferrer" className="underline">Switch Gmail account</a>}
        </div>
      )}
      {google?.configured && google.email && <div className="mt-2 flex items-center gap-1 text-xs text-white/60" data-testid="gmail-connected"><Check className="size-3 text-emerald-400" /> Gmail connected: {google.email}</div>}
      <button onClick={() => confirm("Make a new link? The old one stops working.") && listingsApi.rotateLink(l._id).then(() => toast.success("New link made")).catch(err => toast.error(errMsg(err)))} className="mt-2 flex items-center gap-1 text-xs text-white/50 hover:text-white"><RefreshCw className="size-3" /> Reset link</button>
    </section>
  );
}

const homesDay = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const zStatus: Record<string, string> = { FOR_SALE: "For sale", PENDING: "Pending", SOLD: "Sold", RECENTLY_SOLD: "Sold", COMING_SOON: "Coming soon", OFF_MARKET: "Off market" };

// One listing = one record: jump into other tools with this listing filled in,
// and see what's synced (Lofty contact, Zillow price/status).
function Connected({ l }: { l: Listing }) {
  const linkLofty = ({ id }: { id: string }) => listingsApi.linkLofty(id);
  const hasContact = !!(l.sellerEmail || l.sellerPhone);
  const go = (to: string, icon: React.ReactNode, label: string) => (
    <Link to={`${to}?listing=${l._id}`} className="flex items-center justify-center gap-1.5 rounded-xl bg-white py-2.5 text-sm font-semibold ring-1 ring-black/10 hover:ring-[#9C7434]">{icon}{label}</Link>
  );
  return (
    <section className="rounded-2xl bg-[#F7F5F1] p-4 ring-1 ring-[#D9BC8C]/50" data-testid="listing-connected">
      <div className="text-[11px] uppercase tracking-[0.25em] text-[#9C7434]">Use this listing</div>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <CmaListingButton listingId={l._id} />
        {go("/reels", <Clapperboard className="size-4 text-[#9C7434]" />, "Order a Reel")}
        {go("/seller-lists", <MailPlus className="size-4 text-[#9C7434]" />, "Mail the neighbors")}
      </div>
      <p className="mt-2 text-xs text-stone-500">
        Commercial, lease or investor analysis? <Link to={`/new?listing=${l._id}`} className="font-semibold text-[#9C7434] hover:underline">Use the full request form</Link>
        <FileBarChart className="ml-1 inline size-3.5 text-[#9C7434]" aria-hidden />
      </p>
      <div className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1" data-testid="lofty-sync">
          <span className="font-semibold">Lofty:</span>
          {l.loftyLeadId ? (
            <span className="text-emerald-700"><Check className="mr-0.5 inline size-3.5" />Seller found in Lofty (lead #{l.loftyLeadId})</span>
          ) : l.loftyError ? (
            <><span className="text-red-700">{l.loftyError}</span><button type="button" onClick={() => linkLofty({ id: l._id }).then(() => toast.success("Looked up in Lofty")).catch(err => toast.error(errMsg(err)))} className="font-semibold text-[#9C7434]">Try again</button></>
          ) : !hasContact ? (
            <span className="text-stone-500">Add the seller's email or phone (Details) to find them in Lofty.</span>
          ) : l.loftyAt === undefined ? (
            <><span className="text-stone-500">Looking up…</span><button type="button" onClick={() => linkLofty({ id: l._id }).then(() => toast.success("Looked up in Lofty")).catch(err => toast.error(errMsg(err)))} className="font-semibold text-[#9C7434]">Look up now</button></>
          ) : <span className="text-stone-500">Not linked</span>}
        </div>
        <div className="flex flex-wrap items-center gap-x-2" data-testid="zillow-sync">
          <span className="font-semibold">Zillow:</span>
          {/* Zillow's numbers are in the Weekly numbers tab ("From Zillow"). */}
          <ZillowConnect l={l} />
        </div>
        <div className="flex flex-wrap items-center gap-x-2 sm:col-span-2" data-testid="homes-sync">
          <span className="font-semibold">Homes.com:</span>
          {l.links?.homes && <a href={l.links.homes} target="_blank" rel="noreferrer" className="font-semibold text-[#9C7434] hover:underline">Open listing</a>}
          {l.homesPage?.hotAt ? <span className="text-stone-600">Hot Property since {homesDay(l.homesPage.hotAt)}</span>
            : l.homesPage?.popularAt ? <span className="text-stone-600">Popular Property since {homesDay(l.homesPage.popularAt)}</span>
            : l.homesPage?.liveAt ? <span className="text-stone-600">Live since {homesDay(l.homesPage.liveAt)}</span> : null}
          <span className="text-stone-500">{l.links?.homes ? "Type its views and favorites in Weekly numbers." : "The link fills in when Homes.com emails team@ about this listing. Or paste it in Details."}</span>
        </div>
      </div>
      {/* "Paste from Zillow" is hidden for now (Connect to Zillow replaces it). To bring it back: <ZillowPaste l={l} /> */}
    </section>
  );
}

const ZILLOW_CONNECTING = ["queued", "running"];

// "Connect to Zillow": the worker fetches this listing's Zillow page through Firecrawl (or, without a Firecrawl
// key, a proxy with a disguised browser), retrying if Zillow shows a bot check. The page polls while it runs.
function ZillowConnect({ l }: { l: Listing }) {
  const [busy, setBusy] = useState(false);
  const c = l.zillowPage?.connect;
  const running = !!c && ZILLOW_CONNECTING.includes(c.state);
  const start = async () => {
    setBusy(true);
    try {
      const r = await listingsApi.connectZillow(l._id);
      (r.queued ? toast.success : toast.info)(r.message);
      notifyDataChanged();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  const tone = !c ? "" : c.state === "ok" ? "text-emerald-700" : running ? "text-stone-600" : c.state === "blocked" || c.state === "error" ? "text-amber-700" : "text-stone-500";
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="zillow-connect">
      <button type="button" onClick={() => void start()} disabled={busy || running} className="inline-flex items-center gap-1.5 font-semibold text-[#9C7434] disabled:opacity-60" data-testid="zillow-connect-start">
        {busy || running ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <PlugZap className="size-4" aria-hidden />}
        {running ? "Connecting to Zillow…" : c ? "Connect to Zillow" : "Connect to Zillow"}
      </button>
      {c && (
        <span className={tone} data-testid="zillow-connect-status" aria-live="polite">
          {/* The numbers themselves are in the Weekly numbers tab ("From Zillow"). */}
          {c.state === "ok" ? <><Check className="mr-0.5 inline size-3.5" aria-hidden />Connected</> : <>{c.message}{!running && ` · ${ago(Date.parse(c.at))}`}</>}
        </span>
      )}
    </div>
  );
}

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

// "Paste from Zillow": the agent copies their own Zillow listing page; we read views, saves, days and price.
// Nothing automated touches Zillow (it blocks automated browsers). Hidden for now; see Connected above.
export function ZillowPaste({ l }: { l: Listing }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [url, setUrl] = useState(l.links?.zillow ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true); setError(null);
    try {
      const r = await listingsApi.zillowPaste(l._id, { text, url: url.trim() || undefined });
      toast.success(`Saved from Zillow: ${r.views.toLocaleString()} views · ${r.saves.toLocaleString()} saves${r.price ? ` · ${formatPrice(String(r.price))}` : ""}`);
      setText(""); setOpen(false);
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#9C7434]" data-testid="zillow-paste-open">
        <ClipboardPaste className="size-4" aria-hidden /> Paste from Zillow
      </button>
    );
  }
  return (
    <div className="mt-3 rounded-xl bg-white p-3 ring-1 ring-black/10" data-testid="zillow-paste">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-700">
        <li>Open this listing on Zillow{l.links?.zillow ? <> (<a href={l.links.zillow} target="_blank" rel="noreferrer" className="font-semibold text-[#9C7434] hover:underline">open it</a>)</> : null}.</li>
        <li>Press <b>Ctrl+A</b> then <b>Ctrl+C</b> (on a Mac, <b>⌘A</b> then <b>⌘C</b>).</li>
        <li>Paste below and tap <b>Save</b>. We read the views, saves, days on Zillow and price.</li>
      </ol>
      <textarea value={text} onChange={e => setText(e.target.value)} rows={4} maxLength={300_000} placeholder="Paste the whole Zillow page here" className={`${inputCls} mt-2 w-full font-mono text-xs`} aria-label="Zillow page text" />
      <input value={url} onChange={e => setUrl(e.target.value)} type="url" maxLength={600} placeholder="Zillow link (optional) https://www.zillow.com/homedetails/…" className={`${inputCls} mt-2 w-full`} aria-label="Zillow link" />
      {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={save} disabled={busy || text.trim().length < 20} className="rounded-xl bg-[#0A0A0A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>
        <button type="button" onClick={() => { setOpen(false); setError(null); }} className="rounded-xl px-4 py-2 text-sm font-semibold text-stone-600">Cancel</button>
      </div>
    </div>
  );
}

// Neighborhood & marketing plan (Michael 2026-11-08): builds by itself for new listings.
function PlanCard({ listingId }: { listingId: string }) {
  // Refresh every 4 s while the plan builds, so the step line moves.
  const { data: d, error } = useApiData(`listing-plan:${listingId}`, () => listingPlanApi.get(listingId), { pollMs: 4_000, pollWhen: x => planBuilding(x?.plan) });
  if (d === undefined && error) return <p className="rounded-2xl bg-white p-4 text-sm text-stone-600">The marketing plan is unavailable for this listing.</p>;
  if (d === undefined) return <Skeleton label="Loading marketing plan" rows={1} />;
  const p = d.plan;
  // A saved plan stays openable while a rebuild runs or after a rebuild fails; only a successful rebuild replaces it.
  const ready = !!p?.plan;
  return (
    <section className="rounded-2xl bg-[#F7F5F1] p-4 ring-1 ring-[#D9BC8C]/50" data-testid="listing-plan-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] uppercase tracking-[0.25em] text-[#9C7434]">Neighborhood & marketing plan</div>
          <p className="mt-1 text-sm text-stone-600">{ready ? (p?.plan as { headline?: string }).headline :"Highlights, census data, ideal buyers, schools, objection handlers, a max-offers marketing plan and a farming plan for this listing."}</p>
        </div>
        {ready && <Link to={`/listings/${listingId}/plan`} className="shrink-0 rounded-xl bg-[#0A0A0A] px-4 py-2 text-sm font-semibold text-white" data-testid="plan-open">Open plan</Link>}
      </div>
      <div className="mt-3"><PlanBuilder listingId={listingId} plan={p} buildsLeft={d.buildsLeft} compact /></div>
    </section>
  );
}

function Steps({ l }: { l: Listing }) {
  const toggle = ({ id, key, done }: { id: string; key: string; done: boolean }) => listingsApi.toggleStep(id, key, done);
  return (
    <ul className="divide-y divide-stone-100 rounded-2xl bg-white ring-1 ring-black/5">
      {LAUNCH_STEPS.map(def => {
        const s = l.steps.find(x => x.key === def.key);
        return (
          <li key={def.key} className="flex items-center gap-3 p-3.5">
            <button
              aria-label={`Mark ${def.label} ${s?.done ? "not done" : "done"}`}
              onClick={() => toggle({ id: l._id, key: def.key, done: !s?.done }).catch(e => toast.error(errMsg(e)))}
              className={`grid size-8 shrink-0 place-items-center rounded-full ring-2 transition ${s?.done ? "bg-[#9C7434] text-white ring-[#9C7434]" : "text-transparent ring-stone-200 hover:ring-[#9C7434]"}`}
            >
              <Check className="size-4" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{def.label}</div>
              <div className="text-xs text-stone-500">{s?.done && s.doneAt ? `Done ${new Date(s.doneAt).toLocaleDateString()}` : def.seller}</div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const FIELDS = [
  ["zillowViews", "Zillow views"],
  ["zillowSaves", "Zillow saves"],
  ["mlsSaved", "MLS: favorite"],
  ["mlsMaybe", "MLS: maybe"],
  ["mlsNotInterested", "MLS: not interested"],
] as const;
// Totals so far, typed from the Homes.com member dashboard.
const HOMES = [
  ["homesViews", "Homes.com views"],
  ["homesFavorites", "Homes.com favorites"],
] as const;
type Metric = ListingMetric;
const AUTO_KIND: Record<string, string> = { reelViews: "reel", youtubeViews: "youtube", tiktokViews: "tiktok", fbViews: "facebook" };
const autoKind = (k: string) => (k.startsWith("zillow") ? "zillow" : AUTO_KIND[k] ?? "");
// The listing's videos: lifetime views. Filled by "Fetch views" (social card); typing is a fallback.
const SOCIAL = [
  ["reelViews", "Instagram views"],
  ["youtubeViews", "YouTube views"],
  ["tiktokViews", "TikTok views"],
  ["fbViews", "Facebook views"],
] as const;

// ---------- Social video views (SpaceMatch Reels service) ----------

const PLATFORMS: { key: SocialPlatform; label: string; ph: string; host: RegExp; path: RegExp; msg: string }[] = [
  { key: "instagram", label: "Instagram Reel", ph: "https://www.instagram.com/reel/…", host: /(^|\.)instagram\.com$/i, path: /^\/(?:[\w.]+\/)?reels?\/[\w-]+/i, msg: "Use an Instagram Reel link, e.g. https://www.instagram.com/reel/ABC123/" },
  { key: "youtube", label: "YouTube", ph: "https://youtube.com/shorts/…", host: /(^|\.)(youtube\.com|youtu\.be)$/i, path: /^\/(shorts\/[\w-]+|watch|[\w-]{6,})/i, msg: "Use a YouTube video or Shorts link, e.g. https://youtube.com/shorts/ABC123" },
  { key: "tiktok", label: "TikTok", ph: "https://www.tiktok.com/@name/video/…", host: /(^|\.)tiktok\.com$/i, path: /^\/(@[\w.-]+\/video\/\d+|[\w-]+\/?$)/i, msg: "Use a TikTok video link, e.g. https://www.tiktok.com/@name/video/123" },
  { key: "facebook", label: "Facebook", ph: "https://www.facebook.com/reel/…", host: /(^|\.)(facebook\.com|fb\.watch)$/i, path: /^\/(reel\/|share\/(r|v)\/|watch|[\w.-]+\/videos\/|[\w-]+\/?$)/i, msg: "Use a Facebook Reel or video link, e.g. https://www.facebook.com/reel/123" },
];
const checkSocialLink = (p: (typeof PLATFORMS)[number], v: string) => {
  if (!v) return "";
  try {
    const u = new URL(v);
    if (u.protocol !== "https:") return "Use a full link starting with https://";
    return p.host.test(u.hostname) && p.path.test(u.pathname + (u.search ? "?" : "")) ? "" : p.msg;
  } catch {
    return p.msg;
  }
};
const compact = (n?: number) => (n == null ? "N/A" : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}K` : n.toLocaleString());

/** Identifies one read of one link: changes when the link is read again (or replaced). */
const readSig = (s?: SocialStat) => `${s?.url ?? ""}|${s?.checkedAt ?? ""}`;
const LIVE_POLL_MS = 2500;

function SocialStats({ l }: { l: Listing }) {
  const { data, error, reload } = useListingsData(`listings:social:${l._id}`, () => socialApi.get(l._id));
  const [links, setLinks] = useState<Record<SocialPlatform, string> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // While Fetch runs: each platform's read as it was when Fetch was tapped. A platform whose read differs
  // from this has been read again and shows its new number straight away; the rest show "Reading…".
  const [before, setBefore] = useState<Partial<Record<SocialPlatform, string>> | null>(null);
  const lastSeen = useRef("");
  useEffect(() => {
    if (!busy) return;
    let stop = false;
    const tick = async () => {
      try {
        const fresh = await socialApi.get(l._id, true);
        const sig = fresh.stats.map(s => `${readSig(s)}|${s.views ?? ""}`).join(",");
        if (!stop && sig !== lastSeen.current) {
          lastSeen.current = sig;
          notifyDataChanged(); // this card and the weekly numbers below pick up the new views
        }
      } catch {
        /* the next tick tries again; Fetch itself reports errors */
      }
    };
    const timer = window.setInterval(() => void tick(), LIVE_POLL_MS);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [busy, l._id]);
  // Start from the saved links (the Instagram one is the Reel link from Details).
  useEffect(() => {
    if (data && links === null) setLinks({ instagram: data.links.instagram ?? "", youtube: data.links.youtube ?? "", tiktok: data.links.tiktok ?? "", facebook: data.links.facebook ?? "" });
  }, [data, links]);
  // The Reel link changed in Details: update only the Instagram box (keep what's typed in the others).
  useEffect(() => { setLinks(cur => (cur ? { ...cur, instagram: l.links?.reel ?? "" } : cur)); }, [l.links?.reel]);
  if (data === undefined) return error ? <LoadError error={error} onRetry={() => void reload()} what="social views" /> : <Skeleton label="Loading social views" rows={1} />;
  const v = links ?? { instagram: data.links.instagram ?? "", youtube: data.links.youtube ?? "", tiktok: data.links.tiktok ?? "", facebook: data.links.facebook ?? "" };
  const setLink = (k: SocialPlatform, value: string) => {
    setLinks({ ...v, [k]: value.trim() });
    if (errors[k]) setErrors(e => ({ ...e, [k]: "" }));
  };
  /** Leaving a box saves that link (if it's valid and changed), so it stays until the agent changes it. */
  const saveLink = (p: (typeof PLATFORMS)[number]) => {
    const value = v[p.key];
    const err = checkSocialLink(p, value);
    setErrors(x => ({ ...x, [p.key]: err }));
    if (err || value === (data.links[p.key] ?? "")) return;
    socialApi
      .saveLinks(l._id, { [p.key]: value || null })
      .then(() => toast.success(value ? `${p.label} link saved` : `${p.label} link removed`))
      .catch(e => {
        setErrors(x => ({ ...x, ...fieldErrors(e) }));
        toast.error(errMsg(e));
      });
  };
  const fetchNow = async () => {
    const errs = Object.fromEntries(PLATFORMS.map(p => [p.key, checkSocialLink(p, v[p.key])]).filter(([, m]) => m));
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (!PLATFORMS.some(p => v[p.key]) && !PLATFORMS.some(p => data.links[p.key])) return toast.error("Add at least one video link first.");
    setBefore(Object.fromEntries(data.stats.map(s => [s.platform, readSig(s)])));
    lastSeen.current = data.stats.map(s => `${readSig(s)}|${s.views ?? ""}`).join(",");
    setBusy(true);
    setNotice(null);
    try {
      const r = await socialApi.fetch(l._id, { instagram: v.instagram || null, youtube: v.youtube || null, tiktok: v.tiktok || null, facebook: v.facebook || null });
      setNotice(r.notice ?? null);
      const failed = r.stats.filter(s => s.url && s.status !== "ok");
      toast.success(failed.length ? `Views updated. ${failed.length} link${failed.length > 1 ? "s" : ""} couldn't be read.` : "Views updated. Your seller sees them now.");
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
      setBefore(null);
    }
  };
  const stat = (k: SocialPlatform) => data.stats.find(s => s.platform === k);
  /** True while Fetch runs and this platform's link hasn't been read in this Fetch yet. */
  const reading = (k: SocialPlatform) => busy && !!v[k] && (!stat(k)?.checkedAt || readSig(stat(k)) === before?.[k]);
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-black/5" data-testid="social-stats">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">Social video views</h3>
          <p className="text-[15px] text-stone-600">Paste the listing's video links and tap <b>Fetch views</b>. The views go into this week's numbers and your seller's page.</p>
        </div>
        {data.lastSyncedAt && <span className="text-xs text-stone-500">Last fetched {ago(data.lastSyncedAt)}</span>}
      </div>
      {!data.connected && (
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">Fetching views isn't switched on yet: an admin needs to add the Reels service key. Links you add are still saved (each one saves when you leave its box), and you can type the views below.</p>
      )}
      <div className="mt-3 space-y-3">
        {PLATFORMS.map(p => {
          const st = stat(p.key);
          const wait = reading(p.key);
          return (
            <div key={p.key} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_150px] sm:items-start">
              <label className="block text-sm font-medium text-stone-700">{p.label}{p.key === "instagram" && <span className="font-normal text-stone-400"> · same as Instagram Reel in Details</span>}
                <input type="url" inputMode="url" maxLength={600} aria-invalid={!!errors[p.key]} className={fieldCls(errors[p.key])} placeholder={p.ph} value={v[p.key]} onChange={e => setLink(p.key, e.target.value)} onBlur={() => saveLink(p)} />
                <FieldError msg={errors[p.key]} />
              </label>
              <div className="rounded-xl bg-stone-50 px-3 py-2 sm:mt-5" aria-live="polite">
                <div className={`font-display text-xl leading-none ${wait ? "text-stone-400" : "text-[#0A0A0A]"}`}>{st?.url && (!wait || st.views != null) ? compact(st.views) : "–"}</div>
                <div className="mt-1 text-[11px] text-stone-500">
                  {wait ? <span className="inline-flex items-center gap-1 text-[#7A5A25]"><RefreshCw className="size-3 animate-spin" /> Reading…</span> : !st?.url ? "views" : st.status === "invalid" ? <span className="text-red-600">Link no longer available</span> : st.status === "stale" ? <span className="text-amber-700" title={st.error}>Couldn't update · showing last</span> : st.okAt ? `views · as of ${ago(st.okAt)}` : "Fetching…"}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {notice && <p className="mt-3 text-sm text-stone-600">{notice}</p>}
      <button type="button" onClick={fetchNow} disabled={busy || !data.connected} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#9C7434] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
        {busy ? <><RefreshCw className="size-4 animate-spin" /> Fetching… each number shows as soon as it's read</> : <><RefreshCw className="size-4" /> Fetch views</>}
      </button>
    </section>
  );
}

function CopyChip({ text }: { text: string }) {
  return (
    <button type="button" onClick={() => { void navigator.clipboard.writeText(text); toast.success("Copied"); }} className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[14px] text-stone-800 ring-1 ring-stone-200">
      {text} <Copy className="size-3.5" aria-hidden />
    </button>
  );
}

// One-time Gmail setup so Zillow (and ShowingTime) emails reach team@ by themselves.
function ForwardHelp({ myEmail, forwardTo }: { myEmail: string; forwardTo: string }) {
  const [email, setEmail] = useState(myEmail);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const lookup = async () => {
    setBusy(true); setCode(null);
    try {
      const { result: r } = await listingsApi.zillowForwardingCode(email);
      if (r) setCode(r.code);
      else toast.message("No code yet. Gmail can take a minute, so try again shortly.");
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <ol className="mt-3 list-decimal space-y-3 pl-5 text-[15px] text-stone-700" data-testid="forward-help">
      <li>Open Gmail on a computer, in the inbox that gets Zillow's emails. Go to <b>Settings → See all settings → Forwarding and POP/IMAP → Add a forwarding address</b> and enter <CopyChip text={forwardTo} />.</li>
      <li>Gmail asks for a confirmation code. Get it here:
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input className={`${inputCls} max-w-xs`} value={email} onChange={e => setEmail(e.target.value)} aria-label="Your Gmail address" placeholder="you@gmail.com" />
          <button type="button" onClick={lookup} disabled={busy} className="rounded-xl bg-[#0A0A0A] px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? "Checking…" : "Get my code"}</button>
          {code && <span className="rounded-lg bg-emerald-50 px-3 py-1.5 font-mono text-lg font-bold tracking-wider text-emerald-800" data-testid="forward-code">{code}</span>}
        </div>
      </li>
      <li>In Gmail's search bar, open <b>Show search options</b>, put <CopyChip text="my-listing@mail.zillow.com" /> in <b>From</b>, tap <b>Create filter</b>, tick <b>Forward it to {forwardTo}</b>, then <b>Create filter</b>. That's it.</li>
      <li className="text-stone-500">Do it once. Every listing after that fills in by itself. A second filter for ShowingTime emails makes showings and feedback automatic too.</li>
    </ol>
  );
}

function AutoSources({ l, myEmail }: { l: Listing; myEmail: string }) {
  const { data: z, error: zError } = useApiData(`listing:${l._id}:zillow-reports`, () => listingsApi.zillowReports(l._id));
  const [open, setOpen] = useState(false);
  if (zError && !z) return <p className="rounded-2xl bg-white p-4 text-sm text-stone-600">Automatic source details are unavailable. You can still enter the weekly numbers above.</p>;
  if (z === undefined) return <Skeleton label="Loading automatic sources" rows={1} />;
  const forwardTo = z.forwardTo ?? "team@spacematchinc.com";
  const lastDay = z.days[0];
  const street = l.address.split(",")[0];
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-black/5" data-testid="auto-sources">
      <div className="font-semibold">Filled in automatically</div>
      <div className="mt-3 space-y-4">
        <div className="flex gap-3">
          <span className={`mt-1 size-2.5 shrink-0 rounded-full ${lastDay || z.page ? "bg-emerald-500" : "bg-stone-300"}`} aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="font-medium">Zillow views and saves</div>
            {z.page ? (
              <p className="text-[15px] text-stone-600" data-testid="zillow-page-status">The Zillow page showed {z.page.views.toLocaleString()} views and {z.page.saves.toLocaleString()} saves in total{z.page.checkedAt ? ` (checked ${new Date(z.page.checkedAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })})` : ""}.</p>
            ) : null}
            {lastDay ? (
              <p className="text-[15px] text-stone-600" data-testid="zillow-status">On. Latest Zillow report: {new Date(`${lastDay.day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} had {lastDay.views} views and {lastDay.saves} saves. Weekly totals update twice a day.</p>
            ) : (
              <p className="text-[15px] text-stone-500" data-testid="zillow-status">Optional, for day-by-day numbers: if a Zillow account gets the “Daily Listing Report” email for {street}, forward it to {forwardTo}.</p>
            )}
            <button type="button" onClick={() => setOpen(!open)} className="mt-1 inline-flex items-center gap-1 text-[15px] font-semibold text-[#7A5A25]">
              How to forward Zillow emails (optional, 2 minutes, once) <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {open && <ForwardHelp myEmail={myEmail} forwardTo={forwardTo} />}
          </div>
        </div>
        <div className="flex gap-3">
          <span className={`mt-1 size-2.5 shrink-0 rounded-full ${z.reel ? "bg-emerald-500" : "bg-stone-300"}`} aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="font-medium">Instagram Reel views</div>
            {z.reel ? (
              <p className="text-[15px] text-stone-600" data-testid="reel-status">On. <a href={z.reel.permalink} target="_blank" rel="noreferrer" className="font-semibold text-[#7A5A25] underline">The Reel</a> has {z.reel.views.toLocaleString()} views{z.reel.matchedBy === "caption" ? " (found by the address in its caption)" : ""}. Updates twice a day.</p>
            ) : (
              <p className="text-[15px] text-stone-600" data-testid="reel-status">Not yet. Once the Reel is on @spacematchchicago with “{street.replace(/\s+(st|ave|rd|blvd|dr|ct|pl|ln|pkwy|ter|way)\.?$/i, "")}” in the caption, its views show up here. You can also paste the Reel link under Details.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Set by the backend when a week's Zillow numbers were estimated from lifetime totals (first fetch of an older listing).
const ZILLOW_ESTIMATE = "zillow-estimate";
const ESTIMATE_HINT = "Estimated from Zillow's lifetime totals (first check of this listing). Exact growth from next week's check.";

/** Price cuts since the latest "Listed for sale" (history is newest first): how many, and the total drop. */
function priceCuts(history: ZillowFacts["priceHistory"], current?: number) {
  const h = history ?? [];
  const listedAt = h.findIndex(e => /listed for sale/i.test(e.event));
  const since = listedAt === -1 ? h : h.slice(0, listedAt + 1);
  let cuts = 0;
  for (let i = 0; i < since.length - 1; i++) {
    const a = since[i]!.price, b = since[i + 1]!.price;
    if (/price change/i.test(since[i]!.event) && a && b && a < b) cuts++;
  }
  const listed = listedAt === -1 ? undefined : h[listedAt]!.price;
  const now = current ?? h[0]?.price;
  const last = h.find(e => /price change/i.test(e.event) && e.price);
  return { cuts, listed, drop: listed && now && listed > now ? listed - now : 0, last };
}

// "From Zillow": the headline numbers the last Zillow read found (Connect to Zillow, the Mon/Thu check or a paste).
function ZillowStats({ l, week }: { l: Listing; week?: Metric }) {
  const zp = l.zillowPage;
  if (zp?.views == null) {
    return (
      <section className="rounded-2xl bg-white p-4 ring-1 ring-black/5" data-testid="zillow-stats">
        <div className="font-semibold">From Zillow</div>
        <p className="text-[15px] text-stone-500">No Zillow numbers yet. Press <b>Connect to Zillow</b> at the top of this page to fill these in.</p>
      </section>
    );
  }
  const est = !!week?.auto?.includes(ZILLOW_ESTIMATE);
  const weekNote = (n?: number) => (n == null ? "this week: next check" : `+${n.toLocaleString()} this week${est ? " (est.)" : ""}`);
  const pc = priceCuts(zp.facts?.priceHistory, zp.price);
  const box = (label: string, value: React.ReactNode, sub?: React.ReactNode, testId?: string) => (
    <div className="rounded-xl bg-stone-50 p-3" data-testid={testId}>
      <div className="text-xs font-medium text-stone-500">{label}</div>
      <div className="mt-0.5 text-xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-stone-500">{sub}</div>}
    </div>
  );
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-black/5" data-testid="zillow-stats">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="font-semibold">From Zillow</div>
        <div className="text-xs text-stone-500">
          Checked {ago(Date.parse(zp.checkedAt ?? ""))}
          {zp.url && <> · <a href={zp.url} target="_blank" rel="noreferrer" className="font-semibold text-[#9C7434] hover:underline">Open on Zillow</a></>}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {box("Views (total)", zp.views.toLocaleString(), weekNote(week?.zillowViews ?? undefined), "zillow-stat-views")}
        {box("Saves (total)", (zp.saves ?? 0).toLocaleString(), weekNote(week?.zillowSaves ?? undefined), "zillow-stat-saves")}
        {box("Days on Zillow", zp.daysOnZillow ?? "–", undefined, "zillow-stat-days")}
        {box("List price", zp.price ? usd(zp.price) : "–", pc.last ? `last change ${pc.last.date}` : undefined, "zillow-stat-price")}
        {box("Status", zp.homeStatus ? zStatus[zp.homeStatus] ?? zp.homeStatus : "–", undefined, "zillow-stat-status")}
        {box("Price cuts", zp.facts?.priceHistory ? pc.cuts : "–", pc.drop && pc.listed ? `−${usd(pc.drop)} from ${usd(pc.listed)}` : undefined, "zillow-stat-cuts")}
      </div>
    </section>
  );
}

function Numbers({ l, metrics, thisWeek, myEmail }: { l: Listing; metrics: Metric[]; thisWeek: string; myEmail: string }) {
  const [wk, setWk] = useState(thisWeek);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const cur = metrics.find(m => m.weekOf === wk);
  const isAuto = (k: string) => !!cur?.auto?.includes(autoKind(k));
  const isEstimate = (k: string) => k.startsWith("zillow") && !!cur?.auto?.includes(ZILLOW_ESTIMATE);
  const [vals, setVals] = useState<Record<string, string>>({});
  useEffect(() => {
    setVals(Object.fromEntries([...FIELDS, ...HOMES, ...SOCIAL].map(([k]) => [k, cur?.[k] != null ? String(cur[k]) : ""])));
  }, [wk, cur?._id, cur?.updatedAt]);
  const validate = (v: Record<string, string>) => {
    const errs: Record<string, string> = {};
    for (const [k] of [...FIELDS, ...HOMES, ...SOCIAL]) {
      const r = rules.count.safeParse(v[k] ?? "");
      if (!r.success) errs[k] = r.error.issues[0]?.message ?? "Use a whole number.";
    }
    return errs;
  };
  const setVal = (k: string, value: string) => {
    const next = { ...vals, [k]: value };
    setVals(next);
    if (errors[k]) setErrors(e => ({ ...e, [k]: validate(next)[k] ?? "" }));
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate(vals);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const n: Record<string, number | null> = {};
    for (const [k] of [...FIELDS, ...HOMES, ...SOCIAL]) n[k] = vals[k] === "" || vals[k] == null ? null : Number(vals[k]);
    setBusy(true);
    try {
      await listingsApi.saveMetrics(l._id, wk, n);
      toast.success("Saved. Your seller sees it now.");
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <ZillowStats l={l} week={metrics.find(m => m.weekOf === thisWeek)} />
      <SocialStats l={l} />
      <form onSubmit={submit} noValidate className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => { setWk(shiftWeek(wk, -1)); setErrors({}); }} className="rounded-full px-3 py-1 text-sm ring-1 ring-stone-200">‹</button>
          <div className="text-center"><div className="text-xs text-stone-500">Week of</div><div className="font-semibold">{wkLabel(wk)}{wk === thisWeek && " (this week)"}</div></div>
          <button type="button" disabled={wk >= thisWeek} onClick={() => { setWk(shiftWeek(wk, 1)); setErrors({}); }} className="rounded-full px-3 py-1 text-sm ring-1 ring-stone-200 disabled:opacity-30">›</button>
        </div>
        <p className="mt-3 text-[15px] text-stone-600">Type the connectMLS numbers (favorite / maybe / not interested). Video views fill in from <b>Fetch views</b> above. About 30 seconds.</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FIELDS.map(([k, label]) => (
            <label key={k} className="block text-xs font-medium text-stone-600">{label}{isEstimate(k) ? <span className="ml-1 font-semibold text-amber-700" title={ESTIMATE_HINT}>· est.</span> : isAuto(k) && <span className="ml-1 font-semibold text-emerald-700">· auto</span>}
              <input className={fieldCls(errors[k], isAuto(k) ? "bg-stone-50 text-stone-500" : "")} inputMode="numeric" maxLength={8} readOnly={isAuto(k)} title={isEstimate(k) ? ESTIMATE_HINT : isAuto(k) ? "Filled in automatically" : undefined} value={vals[k] ?? ""} onChange={e => setVal(k, digitsOnly(e.target.value, 8))} aria-invalid={!!errors[k]} />
              <FieldError msg={errors[k]} />
            </label>
          ))}
        </div>
        <div className="mt-4 border-t border-stone-100 pt-3" data-testid="homes-fields">
          <div className="font-medium">Homes.com (optional)</div>
          <p className="text-[15px] text-stone-600">Totals so far. In Homes.com, open <a href="https://www.homes.com/customer/dashboard/listings/" target="_blank" rel="noreferrer" className="font-semibold text-[#9C7434] hover:underline">My listings</a> and copy the views and favorites. Your seller sees them next to Zillow.</p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {HOMES.map(([k, label]) => (
              <label key={k} className="block text-xs font-medium text-stone-600">{label}
                <input aria-label={label} className={fieldCls(errors[k])} inputMode="numeric" maxLength={8} value={vals[k] ?? ""} onChange={e => setVal(k, digitsOnly(e.target.value, 8))} aria-invalid={!!errors[k]} />
                <FieldError msg={errors[k]} />
              </label>
            ))}
          </div>
        </div>
        <div className="mt-4 border-t border-stone-100 pt-3" data-testid="social-fields">
          <div className="font-medium">Video views (lifetime)</div>
          <p className="text-[15px] text-stone-600">Filled in by <b>Fetch views</b> and locked as “auto”. If a platform has no link, you can type its views from the app.</p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SOCIAL.map(([k, label]) => (
              <label key={k} className="block text-xs font-medium text-stone-600">{label}{isAuto(k) && <span className="ml-1 font-semibold text-emerald-700">· auto</span>}
                <input aria-label={label} className={fieldCls(errors[k], isAuto(k) ? "bg-stone-50 text-stone-500" : "")} inputMode="numeric" maxLength={8} readOnly={isAuto(k)} title={isAuto(k) ? "Filled in by Fetch views" : undefined} value={vals[k] ?? ""} onChange={e => setVal(k, digitsOnly(e.target.value, 8))} aria-invalid={!!errors[k]} />
                <FieldError msg={errors[k]} />
              </label>
            ))}
          </div>
        </div>
        <button disabled={busy} className="mt-4 w-full rounded-xl bg-[#0A0A0A] py-2.5 font-semibold text-white disabled:opacity-60 sm:w-auto sm:px-6">{busy ? "Saving…" : "Save week"}</button>
      </form>
      <AutoSources l={l} myEmail={myEmail} />
      {metrics.length === 0 ? (
        <EmptyState icon={<FileBarChart className="size-8" />} title="No weekly numbers yet">
          Save the first week to start tracking this listing’s performance.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-black/5">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-stone-500"><th className="p-3">Week</th>{FIELDS.slice(0, 5).map(([, lb]) => <th key={lb} className="p-3">{lb}</th>)}</tr></thead>
            <tbody>
              {[...metrics].reverse().map(m => (
                <tr key={m._id} className="border-t border-stone-100"><td className="p-3 font-medium">{wkLabel(m.weekOf)}</td>{FIELDS.slice(0, 5).map(([k]) => <td key={k} className="p-3">{m[k] ?? "–"}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function NextStepsEditor({ l }: { l: Listing }) {
  const { data, error, reload } = useListingsData(`listings:suggestions:${l._id}`, () => listingsApi.suggestions(l._id));
  const edit = ({ suggestionId, ...t }: { suggestionId: string; title: string; why: string; action: string }) => listingsApi.updateSuggestion(suggestionId, t);
  const setStatus = ({ suggestionId, status }: { suggestionId: string; status: "draft" | "published" | "dismissed" }) => listingsApi.updateSuggestion(suggestionId, { status });
  const [drafts, setDrafts] = useState<Record<string, { title: string; why: string; action: string }>>({});
  const [nw, setNw] = useState({ title: "", why: "", action: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { void listingsApi.refreshSuggestions(l._id).catch(() => {}); }, [l._id, l.updatedAt]);
  if (data === undefined) return error
    ? <LoadError error={error} onRetry={() => void reload()} what="suggestions" />
    : <Skeleton label="Loading suggestions" rows={2} />;
  const rows = data.items;
  const val = (r: (typeof rows)[number]) => drafts[r._id] ?? { title: r.title, why: r.why, action: r.action };
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast.success(ok); return true; } catch (e) { toast.error(errMsg(e)); return false; } };
  /** Checks one suggestion's text; errors are keyed "<id>.title" etc. */
  const valid = (id: string, t: { title: string; why: string; action: string }) => {
    const errs = check(suggestionSchema, t);
    setErrors(e => ({ ...e, [`${id}.title`]: errs.title ?? "", [`${id}.why`]: errs.why ?? "", [`${id}.action`]: errs.action ?? "" }));
    return !Object.keys(errs).length;
  };
  const draftRows = rows.filter(r => r.status === "draft");
  const pub = rows.filter(r => r.status === "published");
  return (
    <div className="space-y-4" data-testid="suggestions-editor">
      <section className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <h3 className="font-semibold">What we'd do next</h3>
        <p className="text-[15px] text-stone-600">Suggestions come from this listing's numbers (Zillow views vs showings, saves, days on market, open house, feedback words). Nothing reaches your seller until you tap Publish. Your seller can then tap Approve plan, and you get an email.</p>
      </section>
      {draftRows.length === 0 && pub.length === 0 && <p className="px-1 text-[15px] text-stone-500">No suggestions right now. They appear here as numbers come in, or add your own below.</p>}
      {[...draftRows, ...pub].map(r => {
        const d = val(r);
        const dirty = !!drafts[r._id];
        return (
          <section key={r._id} className={`rounded-2xl p-4 ring-1 ${r.status === "draft" ? "bg-[#9C7434]/10 ring-[#9C7434]/30" : "bg-white ring-black/5"}`} data-testid="suggestion">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
              <span className={`rounded-full px-2 py-0.5 font-semibold ${r.status === "draft" ? "bg-white text-[#7A5A25]" : "bg-emerald-50 text-emerald-700"}`}>{r.status === "draft" ? "Draft" : r.approvedAt ? `Published · seller approved ${ago(r.approvedAt)}` : "Published"}</span>
              {r.ruleKey === "custom" ? <span className="text-stone-500">Your own</span> : !r.stillTrue && <span className="text-stone-500">Numbers have moved since; check it still applies</span>}
            </div>
            <input aria-label="Suggestion title" maxLength={120} className={fieldCls(errors[`${r._id}.title`], "font-semibold")} value={d.title} onChange={e => setDrafts({ ...drafts, [r._id]: { ...d, title: e.target.value } })} />
            <FieldError msg={errors[`${r._id}.title`]} />
            <label className="mt-2 block text-sm text-stone-600">Why
              <textarea aria-label="Why" rows={2} maxLength={300} className={fieldCls(errors[`${r._id}.why`])} value={d.why} onChange={e => setDrafts({ ...drafts, [r._id]: { ...d, why: e.target.value } })} />
              <FieldError msg={errors[`${r._id}.why`]} />
            </label>
            <label className="mt-2 block text-sm text-stone-600">What we'll do
              <textarea aria-label="What we'll do" rows={2} maxLength={300} className={fieldCls(errors[`${r._id}.action`])} value={d.action} onChange={e => setDrafts({ ...drafts, [r._id]: { ...d, action: e.target.value } })} />
              <FieldError msg={errors[`${r._id}.action`]} />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              {r.status === "draft" ? (
                <button type="button" className="rounded-xl bg-[#0A0A0A] px-4 py-2 font-semibold text-white" onClick={() => valid(r._id, d) && act(async () => { if (dirty) await edit({ suggestionId: r._id, ...d }); await setStatus({ suggestionId: r._id, status: "published" }); setDrafts(({ [r._id]: _, ...rest }) => rest); }, "Published to your seller's page")}>Publish</button>
              ) : (
                <button type="button" className="rounded-xl px-4 py-2 font-semibold ring-1 ring-stone-300" onClick={() => act(() => setStatus({ suggestionId: r._id, status: "draft" }), "Hidden from your seller")}>Unpublish</button>
              )}
              {dirty && <button type="button" className="rounded-xl px-4 py-2 font-semibold ring-1 ring-stone-300" onClick={() => valid(r._id, d) && act(async () => { await edit({ suggestionId: r._id, ...d }); setDrafts(({ [r._id]: _, ...rest }) => rest); }, "Saved")}>Save text</button>}
              <button type="button" className="rounded-xl px-4 py-2 text-stone-600" onClick={() => act(() => setStatus({ suggestionId: r._id, status: "dismissed" }), "Dismissed")}>Dismiss</button>
            </div>
          </section>
        );
      })}
      <form noValidate className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-black/5" onSubmit={e => { e.preventDefault(); if (!valid("new", nw)) return; void act(async () => { await listingsApi.addSuggestion(l._id, nw); setNw({ title: "", why: "", action: "" }); }, "Added as a draft"); }}>
        <div className="font-semibold">Add your own</div>
        <input aria-label="New suggestion title" maxLength={120} placeholder="e.g. Stage the second bedroom" className={fieldCls(errors["new.title"])} value={nw.title} onChange={e => setNw({ ...nw, title: e.target.value })} />
        <FieldError msg={errors["new.title"]} />
        <input aria-label="New suggestion why" maxLength={300} placeholder="Why (one line)" className={fieldCls(errors["new.why"])} value={nw.why} onChange={e => setNw({ ...nw, why: e.target.value })} />
        <FieldError msg={errors["new.why"]} />
        <input aria-label="New suggestion action" maxLength={300} placeholder="What we'll do" className={fieldCls(errors["new.action"])} value={nw.action} onChange={e => setNw({ ...nw, action: e.target.value })} />
        <FieldError msg={errors["new.action"]} />
        <button className="rounded-xl bg-[#0A0A0A] px-4 py-2 font-semibold text-white">Add draft</button>
      </form>
    </div>
  );
}

function Activity({ l, events, openHouse }: { l: Listing; events: ListingEvent[]; openHouse: { _id: string; name: string; at: number }[] }) {
  const setStatus = ({ eventId, status, body }: { eventId: string; status: ListingEvent["status"]; body?: string }) =>
    listingsApi.setEventStatus(eventId, status, body === undefined ? undefined : orNull(body)).catch(err => { toast.error(errMsg(err)); throw err; });
  const remove = ({ eventId }: { eventId: string }) => listingsApi.removeEvent(eventId).catch(err => toast.error(errMsg(err)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<"update" | "offer" | "showing">("update");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [paste, setPaste] = useState("");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const pending = events.filter(e => e.status === "pending");
  const rest = events.filter(e => e.status !== "pending");

  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = check(eventSchema, { title, body });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await listingsApi.addEvent(l._id, { kind, title: title.trim(), body: orNull(body) });
      setTitle(""); setBody("");
      toast.success("Posted to your seller's page");
    } catch (err) { setErrors(fieldErrors(err)); toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const doPaste = async () => {
    const firstLine = paste.split("\n").find(x => /FEEDBACK RECEIVED|SHOWING (CONFIRMED|CANCELL?ED)/i.test(x)) ?? "";
    const subj = firstLine.match(/(FEEDBACK RECEIVED|SHOWING (CONFIRMED|CANCELL?ED))[^\n]*/i)?.[0] ?? (/feedback/i.test(paste) ? "FEEDBACK RECEIVED | " : "");
    const p = parseShowingTime(subj.toUpperCase().startsWith("FEEDBACK") || subj.toUpperCase().startsWith("SHOWING") ? subj : `FEEDBACK RECEIVED | ${l.address}`, paste);
    if (!p) return toast.error("Couldn't read that. Paste the whole ShowingTime email.");
    try {
      await listingsApi.addParsedShowing(l._id, p);
      setPaste("");
      toast.success(p.kind === "feedback" ? "Feedback added. Review it below." : "Showing added");
    } catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <div className="space-y-4">
      {pending.length > 0 && (
        <section className="rounded-2xl bg-[#9C7434]/10 p-4 ring-1 ring-[#9C7434]/30">
          <h3 className="font-semibold">Review before your seller sees it ({pending.length})</h3>
          <ul className="mt-3 space-y-3">
            {pending.map(e => (
              <li key={e._id} className="rounded-xl bg-white p-3">
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <span className="text-stone-500">{e.when}</span>
                  {e.interest && <span className="rounded-full bg-stone-100 px-2">{e.interest}</span>}
                  {e.priceOpinion && <span className="rounded-full bg-stone-100 px-2">Price: {e.priceOpinion}</span>}
                  {e.rating && <span className="rounded-full bg-stone-100 px-2">★ {e.rating}/5</span>}
                </div>
                {e.agentOnly && <p className="mt-1 whitespace-pre-line text-xs text-stone-500">{e.agentOnly.split("\n")[0]} <span className="italic">(only you see this)</span></p>}
                <textarea maxLength={2000} className={`${inputCls} mt-2 min-h-[70px] text-sm`} value={edits[e._id] ?? e.body ?? ""} onChange={x => setEdits({ ...edits, [e._id]: x.target.value })} placeholder="Comment shown to the seller (edit or leave blank)" />
                <div className="mt-2 flex gap-2">
                  <button onClick={() => setStatus({ eventId: e._id, status: "published", body: edits[e._id] ?? e.body ?? "" }).then(() => toast.success("Published"), () => {})} className="flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-sm font-semibold text-white"><Send className="size-3.5" /> Publish</button>
                  <button onClick={() => setStatus({ eventId: e._id, status: "hidden" }).catch(() => {})} className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm ring-1 ring-stone-200"><EyeOff className="size-3.5" /> Keep private</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form onSubmit={post} noValidate className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <h3 className="font-semibold">Post an update to the seller</h3>
        <div className="mt-2 flex gap-1.5 text-sm">
          {(["update", "offer", "showing"] as const).map(k => (
            <button type="button" key={k} onClick={() => { setKind(k); setErrors({}); }} className={`rounded-full px-3 py-1 capitalize ${kind === k ? "bg-[#0A0A0A] text-white" : "ring-1 ring-stone-200"}`}>{k}</button>
          ))}
        </div>
        <input className={fieldCls(errors.title, "mt-3")} maxLength={140} aria-invalid={!!errors.title} value={title} onChange={e => { setTitle(e.target.value); if (errors.title) setErrors({}); }} placeholder={kind === "offer" ? "Offer received: $540,000, 30-day close" : kind === "showing" ? "Private showing Saturday 2pm" : "Broker open went great, 14 agents"} />
        <FieldError msg={errors.title} />
        <textarea className={fieldCls(errors.body, "mt-2 min-h-[70px]")} maxLength={2000} value={body} onChange={e => setBody(e.target.value)} placeholder="Details / next steps (optional)" />
        <FieldError msg={errors.body} />
        <button disabled={busy} className="mt-3 rounded-xl bg-[#9C7434] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Posting…" : "Post"}</button>
      </form>

      <details className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <summary className="flex cursor-pointer items-center gap-2 font-semibold"><ClipboardPaste className="size-4 text-[#9C7434]" /> Paste a ShowingTime email</summary>
        <p className="mt-2 text-xs text-stone-500">Showings and feedback arrive automatically once your ShowingTime emails forward to team@. Use this if one is missing: copy the whole email and paste it here.</p>
        <textarea maxLength={20000} className={`${inputCls} mt-2 min-h-[110px] text-sm`} value={paste} onChange={e => setPaste(e.target.value)} placeholder="FEEDBACK RECEIVED | 123 N Main St…" />
        <button type="button" disabled={!paste.trim()} onClick={doPaste} className="mt-2 rounded-xl bg-[#0A0A0A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Add it</button>
      </details>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <h3 className="font-semibold">Open house sign-ins ({openHouse.length})</h3>
        <p className="text-xs text-stone-500">From the Open House QR form with this address. Sellers see the count only.</p>
        {openHouse.length === 0 ? <p className="mt-2 text-sm text-stone-500">No sign-ins yet.</p> : <ul className="mt-2 text-sm">{openHouse.map(o => <li key={o._id} className="flex justify-between border-t border-stone-100 py-1.5"><span>{o.name}</span><span className="text-stone-500">{ago(o.at)}</span></li>)}</ul>}
        <Link to="/open-houses" className="mt-2 inline-block text-sm font-semibold text-[#9C7434]">Open houses: schedule one and get its sign-in QR →</Link>
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <h3 className="font-semibold">Everything on the seller's page</h3>
        {rest.length === 0 ? <p className="mt-1 text-sm text-stone-500">Nothing yet.</p> : (
          <ul className="mt-2 divide-y divide-stone-100">
            {rest.map(e => (
              <li key={e._id} className="flex items-start gap-3 py-2.5 text-sm">
                <span className={`mt-0.5 rounded-full px-2 py-0.5 text-[11px] capitalize ${e.status === "hidden" ? "bg-stone-100 text-stone-400" : "bg-[#D9BC8C]/30"}`}>{e.status === "hidden" ? "private" : e.kind}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{e.title}{e.when && <span className="font-normal text-stone-500"> · {e.when}</span>}</div>
                  {e.body && <div className="text-stone-600">{e.body}</div>}
                  <div className="text-xs text-stone-400">{ago(e.createdAt)}{e.source === "showingtime" && " · ShowingTime"}{e.source === "zillow" && " · from Zillow"}{e.source === "homes" && " · from Homes.com"}</div>
                </div>
                {e.status === "hidden"
                  ? <button aria-label="Show to seller" onClick={() => setStatus({ eventId: e._id, status: "published" }).catch(() => {})}><Eye className="size-4 text-stone-400" /></button>
                  : <button aria-label="Hide from seller" onClick={() => setStatus({ eventId: e._id, status: "hidden" }).catch(() => {})}><EyeOff className="size-4 text-stone-400" /></button>}
                <button aria-label="Delete" onClick={() => confirm("Delete this item?") && remove({ eventId: e._id })}><Trash2 className="size-4 text-stone-400" /></button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Details({ l }: { l: Listing }) {
  const nav = useNavigate();
  const initial = (l: Listing) => ({
    address: l.address, mlsNumber: l.mlsNumber ?? "", price: centsToPrice(l.priceCents), photoUrl: l.photoUrl ?? "", liveDate: l.liveDate ?? "",
    sellerName: l.sellerName, sellerEmail: l.sellerEmail ?? "", sellerPhone: l.sellerPhone ?? "",
    zillow: l.links?.zillow ?? "", homes: l.links?.homes ?? "", website: l.links?.website ?? "", reel: l.links?.reel ?? "", tour: l.links?.tour ?? "",
  });
  const [f, setF] = useState(() => initial(l));
  // An email can fill the Homes.com link while this form is open: only send it when it was changed here.
  const [homesWas, setHomesWas] = useState(f.homes);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [weekly, setWeekly] = useState<boolean | null>(null); // value being saved
  type Key = keyof typeof f;
  const filters: Partial<Record<Key, (v: string) => string>> = {
    mlsNumber: v => digitsOnly(v, 10),
    price: typePrice,
    sellerName: typeName,
    sellerPhone: typePhone,
    sellerEmail: v => v.replace(/\s/g, ""),
    photoUrl: v => v.trim(), zillow: v => v.trim(), homes: v => v.trim(), website: v => v.trim(), reel: v => v.trim(), tour: v => v.trim(),
  };
  const set = (k: Key) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = { ...f, [k]: (filters[k] ?? (v => v))(e.target.value) };
    setF(next);
    if (errors[k]) setErrors(err => ({ ...err, [k]: check(detailsSchema, next)[k] ?? "" }));
  };
  // Only check on leaving a field that was changed (see NewListing for why).
  const blur = (k: Key) => () => {
    if (f[k] !== initial(l)[k]) setErrors(err => ({ ...err, [k]: check(detailsSchema, f)[k] ?? "" }));
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = check(detailsSchema, f);
    setErrors(errs);
    if (Object.keys(errs).length) return toast.error("Fix the highlighted fields first.");
    const { zillow, homes, website, reel, tour } = f;
    setBusy(true);
    try {
      const saved = await listingsApi.update(l._id, {
        address: f.address.trim(),
        mlsNumber: orNull(f.mlsNumber),
        priceCents: priceToCents(f.price),
        photoUrl: orNull(f.photoUrl),
        liveDate: orNull(f.liveDate),
        sellerName: f.sellerName.trim(),
        sellerEmail: orNull(f.sellerEmail),
        sellerPhone: orNull(f.sellerPhone),
        links: { zillow: orNull(zillow), ...(homes !== homesWas ? { homes: orNull(homes) } : {}), website: orNull(website), reel: orNull(reel), tour: orNull(tour) },
      });
      setHomesWas(saved.links?.homes ?? "");
      setF(initial(saved)); // show the saved (normalised) values, e.g. formatted address
      toast.success("Saved");
    } catch (err) {
      const fe = fieldErrors(err);
      const mapped: Record<string, string> = {};
      for (const [k, m] of Object.entries(fe)) mapped[k === "priceCents" ? "price" : k.replace(/^links\./, "")] = m;
      setErrors(mapped);
      toast.error(errMsg(err));
    } finally { setBusy(false); }
  };
  const field = (k: Key, label: string, ph = "", type = "text", extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-sm font-medium">{label}
      <input className={fieldCls(errors[k])} type={type} value={f[k]} onChange={set(k)} onBlur={blur(k)} placeholder={ph} aria-invalid={!!errors[k]} {...extra} />
      <FieldError msg={errors[k]} />
    </label>
  );
  const maxDate = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5">
        {field("address", "Address *", "1234 N Main St, Chicago, IL 60614", "text", { maxLength: 200, autoComplete: "street-address" })}
        <div className="grid grid-cols-2 gap-3">{field("mlsNumber", "MLS #", "Matches ShowingTime emails", "text", { inputMode: "numeric" })}{field("price", "List price", "$549,000", "text", { inputMode: "numeric" })}</div>
        <div className="grid grid-cols-2 gap-3">{field("liveDate", "Date live on MLS", "", "date", { min: "2000-01-01", max: maxDate })}{field("photoUrl", "Hero photo link", "https://…", "url", { maxLength: 600 })}</div>
      </section>
      <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <h3 className="font-semibold">Seller</h3>
        {field("sellerName", "Name *", "", "text", { maxLength: 120, autoComplete: "off" })}
        <div className="grid grid-cols-2 gap-3">{field("sellerPhone", "Mobile", "(312) 555-0100", "tel", { inputMode: "tel" })}{field("sellerEmail", "Email", "", "email", { maxLength: 200 })}</div>
        <label className="flex items-center justify-between gap-3 rounded-xl bg-stone-50 p-3 text-sm">
          <span><b>Monday email summary</b><br /><span className="text-stone-500">Seller gets a short weekly report with a link to this page.</span></span>
          <input
            type="checkbox"
            className="size-5 accent-[#9C7434]"
            checked={weekly ?? l.weeklyEmail}
            disabled={weekly !== null}
            onChange={e => {
              const on = e.target.checked;
              const emailErr = check(detailsSchema.pick({ sellerEmail: true }), { sellerEmail: f.sellerEmail }).sellerEmail;
              if (on && (!f.sellerEmail.trim() || emailErr)) {
                setErrors(err => ({ ...err, sellerEmail: emailErr ?? "Add the seller's email first." }));
                return;
              }
              setWeekly(on);
              listingsApi
                .update(l._id, on ? { weeklyEmail: true, sellerEmail: orNull(f.sellerEmail) } : { weeklyEmail: false })
                .then(() => toast.success(on ? "Monday email on" : "Monday email off"))
                .catch(err => toast.error(errMsg(err)))
                .finally(() => setWeekly(null));
            }}
          />
        </label>
      </section>
      <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <h3 className="font-semibold">Links on the seller's page</h3>
        {field("zillow", "Zillow listing", "https://www.zillow.com/…", "url", { maxLength: 600 })}
        {field("homes", "Homes.com listing", "https://www.homes.com/property/…", "url", { maxLength: 600 })}
        {field("website", "Property website", "https://…", "url", { maxLength: 600 })}
        {field("reel", "Instagram Reel", "https://www.instagram.com/reel/…", "url", { maxLength: 600 })}
        {field("tour", "3D tour", "https://…", "url", { maxLength: 600 })}
      </section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button disabled={busy} className="rounded-xl bg-[#0A0A0A] px-6 py-2.5 font-semibold text-white disabled:opacity-60">{busy ? "Saving…" : "Save details"}</button>
          <button type="button" onClick={() => { setF(initial(l)); setErrors({}); }} className="text-sm text-stone-500 hover:text-stone-800">Undo changes</button>
        </div>
        <button type="button" onClick={() => confirm("Delete this listing and its seller page?") && listingsApi.remove(l._id).then(() => { toast.success("Listing deleted"); nav("/listings"); }).catch(err => toast.error(errMsg(err)))} className="flex items-center gap-1 text-sm text-red-600"><Trash2 className="size-4" /> Delete listing</button>
      </div>
    </form>
  );
}

/** The one thing to do next on this listing. */
function NextAction({ l, pending, onOpen }: { l: Listing; pending: number; onOpen: (tab: Tab) => void }) {
  const done = l.steps.filter(s => s.done).length;
  const prelaunch = l.status === "Preparing" || l.status === "Coming soon";
  const nextStep = LAUNCH_STEPS.find(d => !l.steps.find(s => s.key === d.key)?.done);
  const next: { note: string; button: string; tab: Tab } = pending
    ? { note: `${pending} ${pending === 1 ? "item needs" : "items need"} your review before the seller can see ${pending === 1 ? "it" : "them"}.`, button: "Review activity", tab: "activity" }
    : prelaunch && nextStep
      ? { note: nextStep.label, button: "Open launch tools", tab: "launch" }
      : l.status === "Active"
        ? { note: "Check this week's numbers before you talk with your seller.", button: "Review weekly numbers", tab: "numbers" }
        : { note: "See the latest notes and feedback on this listing.", button: "View activity", tab: "activity" };
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-black/5" data-testid="listing-next-action">
      <div className="min-w-0">
        <h2 className="text-[11px] uppercase tracking-[0.25em] text-[#9C7434]">Next action</h2>
        <p className="mt-1 font-semibold">{next.note}</p>
        <p className="mt-0.5 text-sm text-stone-600">{done} of {LAUNCH_STEPS.length} launch steps done</p>
      </div>
      <button type="button" onClick={() => onOpen(next.tab)} className="rounded-xl bg-[#0A0A0A] px-5 py-2.5 text-sm font-semibold text-white">{next.button}</button>
    </section>
  );
}

export function ListingDetailPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => TABS.find(([k]) => k === params.get("tab"))?.[0] ?? "launch");
  const tabContent = useRef<HTMLFieldSetElement>(null);
  const openTab = (t: Tab) => {
    setTab(t);
    setTimeout(() => { tabContent.current?.scrollIntoView({ behavior: "smooth", block: "start" }); tabContent.current?.focus({ preventScroll: true }); }, 60);
  };
  const section = tab === "numbers" || tab === "activity" ? tab : null;
  const summary = useListingsData(id ? `listings:summary:${id}` : null, () => listingsApi.get(id!, "summary"), {
    pollMs: section ? undefined : 30_000,
  });
  const panel = useListingsData(id && section ? `listings:${section}:${id}` : null, () => listingsApi.get(id!, section!), { pollMs: 30_000 });
  const { data, error, notFound, reload } = summary;
  const connectState = summary.data?.listing.zillowPage?.connect?.state;
  const connecting = !!connectState && ZILLOW_CONNECTING.includes(connectState);
  useEffect(() => {
    if (!connecting) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void reload();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [connecting, reload]);
  // The status picked while it saves (so the dropdown doesn't jump back for a few seconds).
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);
  if (notFound) return (
    <div className="space-y-3">
      <Link to="/listings" className="inline-flex items-center gap-1 text-sm text-stone-500"><ArrowLeft className="size-4" /> Listings</Link>
      <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-black/5"><h1 className="font-display text-xl">Listing not found</h1><p className="mt-1 text-sm text-stone-500">It may have been deleted, or it belongs to another agent.</p></div>
    </div>
  );
  if (data === undefined && error) return (
    <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200">Couldn't load this listing. {errMsg(error)} <button type="button" onClick={() => void reload()} className="ml-1 font-semibold underline">Try again</button></div>
  );
  if (data === undefined) return (
    <div className="space-y-4" role="status" aria-busy="true" aria-label="Loading listing details">
      <Placeholder className="h-4 w-20 bg-stone-200" />
      <Placeholder className="h-8 w-64 max-w-full bg-stone-200" />
      <Placeholder className="h-4 w-44 bg-stone-200" />
      <Placeholder className="h-36 rounded-2xl bg-stone-200" />
      <Placeholder className="h-24 rounded-2xl bg-stone-200" />
      <div className="flex gap-2 overflow-hidden">
        {TABS.map(([key]) => <Placeholder key={key} className="h-9 w-24 shrink-0 rounded-full bg-stone-200" />)}
      </div>
      <Placeholder className="h-40 rounded-2xl bg-stone-200" />
    </div>
  );
  const l = panel.data?.listing ?? data.listing;
  const pending = panel.data?.pending ?? data.pending ?? 0;
  // The agent's broker: sees everything, changes nothing (the API refuses changes too).
  const viewOnly = !!(data as { viewOnly?: boolean }).viewOnly;
  const tabs = viewOnly ? TABS.filter(([k]) => k !== "launch" && k !== "next" && k !== "ads") : TABS;
  const shown: Tab = tabs.some(([k]) => k === tab) ? tab : "steps";
  const stepsDone = l.steps.filter(s => s.done).length;
  return (
    <div className="space-y-4">
      <Link to={viewOnly ? "/broker?tab=listings" : "/listings"} className="inline-flex items-center gap-1 text-sm text-stone-500"><ArrowLeft className="size-4" /> {viewOnly ? "Team listings" : "Listings"}</Link>
      {viewOnly && (
        <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900 ring-1 ring-amber-200" data-testid="listing-view-only">
          View only: this is {l.agentName}'s listing. As their broker you can see it, but only {l.agentName.split(" ")[0]} can change it.
        </p>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl">{formatFreeAddress(l.address).split(",")[0]}</h1>
          <p className="text-sm text-stone-500">{l.sellerName} · {teamLine(l.agentName, l.coAgents?.map(c => c.name))}{l.mlsNumber && ` · MLS ${l.mlsNumber}`}{l.price && ` · ${l.price}`}</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusChip s={pendingStatus ?? l.status} />
          {!viewOnly && <select
            aria-label="Status"
            className="rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm"
            value={pendingStatus ?? l.status}
            disabled={pendingStatus !== null}
            onChange={e => {
              const status = e.target.value;
              setPendingStatus(status);
              listingsApi
                .update(l._id, { status })
                .then(() => toast.success(`Status: ${status}`))
                .catch(err => toast.error(errMsg(err)))
                .finally(() => setPendingStatus(null));
            }}
          >
            {LISTING_STATUSES.map(s => <option key={s}>{s}</option>)}
          </select>}
        </div>
      </div>
      {!viewOnly && <NextAction l={l} pending={pending} onOpen={openTab} />}
      <fieldset disabled={viewOnly} className="min-w-0 space-y-4">
        <SellerLink l={l} />
        <Connected l={l} />
      </fieldset>
      {!viewOnly && <PlanCard listingId={l._id} />}
      {!viewOnly && <Link to={`/presentations?listing=${encodeURIComponent(l._id)}`} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold ring-1 ring-black/10"><Presentation className="size-4 text-[#9C7434]" /> Listing decks</Link>}
      <div className="flex gap-1 overflow-x-auto rounded-full bg-stone-100 p-1 text-sm [scrollbar-width:none]">
        {tabs.map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`shrink-0 rounded-full px-4 py-1.5 ${shown === k ? "bg-white font-semibold shadow-sm" : "text-stone-600"}`}>{k === "activity" && pending ? `${label} (${pending})` : k === "steps" ? `${label} ${stepsDone}/${LAUNCH_STEPS.length}` : label}</button>
        ))}
      </div>
      <fieldset disabled={viewOnly} ref={tabContent} tabIndex={-1} aria-label={tabs.find(([k]) => k === shown)?.[1]} className="min-w-0 scroll-mt-24 space-y-4 outline-none">
      {shown === "launch" && <LaunchPanel l={l} onOpenTab={openTab} />}
      {shown === "steps" && <Steps l={l} />}
      {section && !panel.data && (panel.error
        ? <LoadError error={panel.error} onRetry={() => void panel.reload()} what={tab === "numbers" ? "weekly numbers" : "activity"} />
        : <Skeleton label={tab === "numbers" ? "Loading weekly numbers" : "Loading activity"} rows={2} />)}
      {tab === "numbers" && panel.data && <Numbers l={l} metrics={panel.data.metrics} thisWeek={panel.data.thisWeek} myEmail={data.me.email} />}
      {tab === "next" && <NextStepsEditor l={l} />}
      {tab === "ads" && <div className="space-y-4"><ListingAdOrder listingId={l._id} /><AgentAdCampaigns listingId={l._id} /></div>}
      {tab === "activity" && panel.data && <Activity l={l} events={panel.data.events} openHouse={panel.data.openHouse} />}
      {tab === "details" && <ListingTeam key={`team:${l._id}:${l.agentEmail}:${(l.coAgents ?? []).map(c => c.email).join()}`} l={l} me={data.me} />}
      {tab === "details" && <Details key={l._id} l={l} />}
      </fieldset>
    </div>
  );
}
