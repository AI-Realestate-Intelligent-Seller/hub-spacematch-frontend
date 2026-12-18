import { formsApi } from "@/lib/formsApi";
import {
  ArrowRight,
  BookUser,
  Building2,
  ClipboardList,
  FileBarChart,
  FileText,
  Compass,
  Inbox,
  LayoutGrid,
  Plug,
  Loader2,
  Mic,
  Search,
  Square,
  Settings,
  ShieldCheck,
  User,
  Wrench,
} from "lucide-react";
import { useRealtimeTranscription } from "@/lib/viktor-speech/useRealtimeTranscription";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { DOCS, TEAM, TOOLS, toolHref } from "@/lib/hub";
import { ASSISTANT, canSeePlace, SEARCH_PLACES, type SearchPlace } from "@/lib/searchCatalog";
import { OPEN_ASSISTANT_EVENT } from "@/lib/assistantEvents";
import { useCurrentUser } from "@/auth/session";
import { PLAYBOOKS } from "@/lib/playbooks";
import { SCRIPTS, TEMPLATES } from "@/lib/templates";
import { useApiData } from "@/lib/apiData";
import { rentalsApi } from "@/lib/rentalsApi";
import { cmaApi } from "@/lib/cmaApi";
import { vendorsApi } from "@/lib/vendorsApi";
import { formatAddress } from "../../../convex/address";
import { FORMS } from "../../../convex/formDefs";

type Hit = {
  to?: string; // in-app destination: two hits for the same page show once
  kind: string;
  title: string;
  sub: string;
  go: () => void;
  score: number;
  icon: React.ComponentType<{ className?: string }>;
};

// Keyword shortcuts — the "ask box" works without AI. `weight` overrides the usual 120 (catch-alls rank lower).
const INTENTS: { re: RegExp; title: string; sub: string; to: string; weight?: number }[] = [
  {
    re: /\b(all tools|every tool|tools? list|list of tools|what tools|all (the )?pages|menu|everything)\b/i,
    title: "All tools",
    sub: "Every Hub tool, grouped by what it's for",
    to: "/tools",
  },
  {
    re: /\b(market (myself|me)|brand myself|get my name out|farm(ing)?|self.?promo)/i,
    title: "Market myself",
    sub: "Seller lists, postcards, Reels, your pitch link, in order",
    to: "/do/market",
  },
  {
    re: /\b(listing appointment|listing appt|listing presentation|appointment prep)/i,
    title: "Listing appointment",
    sub: "CMA, intake, pre-listing package, net sheet, deck, in order",
    to: "/do/appointment",
  },
  {
    re: /\b(signature|sig ?line|sign.?off|email (footer|handle|sig)|gmail sig)/i,
    title: "Email signature",
    sub: "Make your own SpaceMatch and Real signature with your photo, cell and social links",
    to: "/signature",
  },
  {
    re: /\b(muse|meta ai|ai coach|coach|chatgpt|ai assistant|ask ai|role.?play|practice)/i,
    title: "Muse coach",
    sub: "Our playbooks inside Meta's Muse: ask it anything on the go",
    to: "/muse",
  },
  {
    re: /\b(guide|help me|where (do|is|can)|which tool|what (do|should) i use|how does (the )?hub|tour|new here|start here|lost)/i,
    title: "Hub Guide",
    sub: "Which tool to use for every situation",
    to: "/guide",
    weight: 90,
  },
  {
    re: /\b(cma|comps?|value|worth|pric)/i,
    title: "Request a CMA",
    sub: "Type the address, get a branded PDF",
    to: "/new",
  },
  {
    re: /\b(lease|rent(al)? (analysis|cma)|rent comps)/i,
    title: "Request a lease CMA",
    sub: "Rental price analysis",
    to: "/lease",
  },
  {
    re: /(100 ?%|\b(rental build|apartment build|apartments?\b|renter|locator|full month|pays? (a |one )?month|(doesn.?t|don.?t|not|never|won.?t) pay|no commission))/i,
    title: "100% commission rentals",
    sub: "Chicago buildings that pay a full month's rent or more, and the ones that don't pay",
    to: "/commission-rentals",
  },
  {
    re: /\b(lender|loan|mortgage|pre.?approv)/i,
    title: "Find a lender",
    sub: "Vendors › Lenders",
    to: "/resources?cat=Lenders",
  },
  {
    re: /\b(attorney|lawyer|closing attorney)/i,
    title: "Find an attorney",
    sub: "Vendors › Attorneys",
    to: "/resources?cat=Attorneys",
  },
  {
    re: /\b(inspect)/i,
    title: "Find an inspector",
    sub: "Vendors › Inspectors",
    to: "/resources?cat=Inspectors",
  },
  {
    re: /\b(contractor|plumb|electric|roof|handyman|repair|paint)/i,
    title: "Find a contractor",
    sub: "Vendors › Contractors & maintenance",
    to: "/resources?cat=Contractors",
  },
  {
    re: /\b(photo|video|stag|media|giraffe)/i,
    title: "Listing prep & media",
    sub: "Vendors › Listing prep & media",
    to: "/resources?cat=Listing%20prep%20%26%20media",
  },
  {
    re: /\b(sign(?!ature|.?off)|rider|flyer|business card|mailer|reel|post)/i,
    title: "Marketing request",
    sub: "Signs, flyers, posts — goes to Cris",
    to: "/forms?open=marketing-request",
  },
  {
    re: /\b(tc|contract to close|under contract|deadline)/i,
    title: "TC request",
    sub: "Open a contract-to-close file",
    to: "/forms?open=tc-request",
  },
  {
    re: /\b(open house)/i,
    title: "Open house sign-in (QR)",
    sub: "Print or show the QR code",
    to: "/forms?open=open-house-signin",
  },
  {
    re: /\b(commission|deal sheet|split)/i,
    title: "Deal / commission sheet",
    sub: "Submit a firm deal",
    to: "/forms?open=deal-sheet",
  },
  {
    re: /\b(buyer.?s? guide|seller.?s? guide|client guide|guide for (my )?(buyer|seller)|buyer packet|seller packet)/i,
    title: "Buyer & Seller guides",
    sub: "17-page guides branded with your name & photo",
    to: "/presentations?guide=buyer",
  },
  {
    re: /\b(my videos?|upload (a |my )?videos?|film(ing)?|record(ing)? (a )?video|vidchops?|editor|raw clips?|video upload)/i,
    title: "My videos",
    sub: "Upload raw clips for our editor · tutorial & ideas",
    to: "/my-videos",
  },
  {
    re: /\b(reel studio|reels?|edit (my )?video|video edit(ing)?|tiktok|shorts|captions?)/i,
    title: "Reel Studio",
    sub: "Order an edited Reel from your clips · from $12",
    to: "/reels",
  },
  {
    re: /\b(email|e-?mail template|newsletter|drip|smart plan|rent vs|rent or (buy|own)|renters?|move.?up|past clients?|sphere|nurture)/i,
    title: "Emails",
    sub: "Ready-made emails per client group · rent vs own · move-up",
    to: "/emails",
  },
  {
    re: /\b(net ?sheet|walk.?away|seller net|proceeds|closing costs?|transfer tax)/i,
    title: "Seller net sheet",
    sub: "What the seller walks away with",
    to: "/net-sheet",
  },
  {
    re: /\b(seller lists?|owner lists?|farm list|mailing list|likely sellers?|zip ?codes?|homeowner list|list of (home)?owners|mail (a|the|my) (building|neighborhood|area)|whole building|condo building)/i,
    title: "Seller lists",
    sub: "Owners most likely to sell, by ZIP or by building · no listing needed",
    to: "/seller-lists",
  },
  {
    re: /\b(mailer|mailing|postcard|direct mail|farm|farming|atn|qr code)/i,
    title: "Seller mailers",
    sub: "Branded jumbo postcards with tracked QR codes",
    to: "/mailers",
  },
  {
    re: /\b(presentation|deck|pitch|pre.?listing|listing appointment)/i,
    title: "Listing presentation",
    sub: "Download your branded deck",
    to: "/presentations",
  },
  {
    re: /\b(listing|seller|launch|portal|showing|feedback|zillow)/i,
    title: "Seller Launch Portal",
    sub: "Your listings and sellers' live pages",
    to: "/listings",
  },
  {
    re: /\b(playbook|how (do|to)|training|academy|certif|quiz|learn)/i,
    title: "SpaceMatch Academy",
    sub: "7 tracks, drills, certification checks and your progress",
    to: "/training",
  },
  {
    re: /\b(script|text|email template|follow.?up message)/i,
    title: "Scripts & emails",
    sub: "Copy-ready texts and emails",
    to: "/templates?tab=scripts",
  },
  {
    re: /\b(bug|broken|fix|idea|suggest|feature|add.?on|improve|not working)/i,
    title: "Suggest a fix or add-on",
    sub: "Tell Michael what to fix or add to the Hub",
    to: "/feedback",
  },
  {
    re: /\b(lead|new client)/i,
    title: "My inbox",
    sub: "Leads and form answers",
    to: "/inbox",
  },
];

const norm = (s: string) => s.toLowerCase();

// Words that say nothing about the destination: "where is my profile" searches "profile".
const FILLER = new Set("a an and the my me i to of for in on is are do does how where what can find open go page show".split(" "));
/** The search words: filler dropped, plurals cut ("apps" finds "App connections"). */
function queryWords(q: string) {
  const words = norm(q).split(/[\s,.?!/]+/).filter(Boolean);
  const kept = words.filter(w => !FILLER.has(w));
  return (kept.length ? kept : words).map(w => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));
}

function score(q: string, ...fields: (string | undefined)[]) {
  const words = queryWords(q);
  const hay = norm(fields.filter(Boolean).join(" "));
  let s = 0;
  for (const w of words) {
    if (!hay.includes(w)) return 0;
    s += norm(fields[0] ?? "").includes(w) ? 3 : 1;
  }
  return s;
}

const PLACE_ICONS: Record<SearchPlace["kind"], Hit["icon"]> = { Page: LayoutGrid, Settings, Connect: Plug, Guide: Compass, Admin: ShieldCheck };
/** A Hub place: every word in its name beats a keyword match; only the curated shortcuts (120) rank above. */
function placeScore(q: string, p: SearchPlace) {
  const s = score(q, p.title, p.sub, p.keys, p.kind);
  if (!s) return 0;
  const inTitle = queryWords(q).every(w => norm(p.title).includes(w));
  return s + (inTitle ? 112 : 4) + (p.kind === "Admin" ? -2 : 0);
}

export function GlobalSearch({ big = false }: { big?: boolean }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const voice = useRealtimeTranscription({
    keyterms: ["CMA", "Lofty", "SpaceMatch", "Kohda", "MLS"],
    vadSilenceSeconds: 1.2,
  });
  const { transcript, isListening, stop } = voice;
  const micLabel = isListening ? "Stop listening" : voice.state === "stopping" ? "Finishing transcription"
    : voice.isActive ? "Cancel voice search" : "Search by voice";

  // Feed partials and the final correction through the same ranking as typed text.
  useEffect(() => {
    const query = transcript.trim().replace(/[.!?]+$/, "");
    if (query) setQ(query);
  }, [transcript]);

  useEffect(() => {
    if (!isListening) return;
    const timer = window.setTimeout(() => void stop(), transcript ? 2500 : 10000);
    return () => window.clearTimeout(timer);
  }, [isListening, transcript, stop]);

  const nav = useNavigate();
  const user = useCurrentUser();
  const vendors = useApiData("vendors:list", () => vendorsApi.list()).data; // new backend
  const rentals = useApiData("rentals:list", () => rentalsApi.list()).data; // new backend
  const requests = useApiData("cma:list", () => cmaApi.list()).data; // new backend
  const inbox = useApiData("forms:search", () => formsApi.inbox(), { pollMs: 30_000 }).data;

  const hits = useMemo<Hit[]>(() => {
    if (q.trim().length < 2) return [];
    const out: Hit[] = [];
    for (const it of INTENTS)
      if (it.re.test(q))
        out.push({
          to: it.to,
          kind: "Do it",
          title: it.title,
          sub: it.sub,
          go: () => nav(it.to),
          score: it.weight ?? 120,
          icon: ArrowRight,
        });
    for (const p of SEARCH_PLACES) {
      if (!canSeePlace(p, user)) continue;
      const s = placeScore(q, p);
      if (s)
        out.push({
          to: p.to,
          kind: p.kind,
          title: p.title,
          sub: p.sub,
          go: () => (p.to === ASSISTANT ? window.dispatchEvent(new Event(OPEN_ASSISTANT_EVENT)) : nav(p.to)),
          score: s,
          icon: PLACE_ICONS[p.kind],
        });
    }
    for (const f of FORMS) {
      const s = score(q, f.title, f.blurb, f.group);
      if (s)
        out.push({
          kind: "Form",
          title: f.title,
          sub: `${f.group} · ${f.blurb}`,
          go: () => nav(`/forms?open=${f.id}`),
          score: s + 2,
          icon: ClipboardList,
        });
    }
    for (const v of vendors?.items ?? []) {
      const s = score(
        q,
        v.name,
        v.company,
        v.category,
        v.subcategory,
        v.description,
        v.areas,
        v.languages,
      );
      if (s)
        out.push({
          kind: "Vendor",
          title: v.company ? `${v.name} · ${v.company}` : v.name,
          sub: `${v.category}${v.phone ? ` · ${v.phone}` : ""}`,
          go: () => nav(`/resources?v=${v._id}`),
          score: s + (v.preferred ? 2 : 1),
          icon: BookUser,
        });
    }
    for (const b of rentals?.items ?? []) {
      const s = score(q, b.name, b.address, b.neighborhood, b.manager);
      if (s)
        out.push({
          kind: "100% rental",
          title: b.name,
          sub: b.status === "no_pay"
            ? `Doesn't pay: ${b.noPayReason === "under" ? `${b.commissionPct}% of a month's rent` : b.noPayReason === "unpaid" ? "didn't pay on a deal" : "no broker commission"} · ${b.address.split(",")[0]}${b.verified ? " · Confirmed" : ""}`
            : `${b.commissionPct}% of a month's rent · ${b.address.split(",")[0]}${b.verified ? " · Verified" : ""}`,
          go: () => nav(`/commission-rentals?b=${b._id}`),
          score: s + (b.verified ? 1 : 0),
          icon: Building2,
        });
    }
    for (const t of TOOLS) {
      const s = score(q, t.name, t.note, t.tags);
      if (s)
        out.push({
          kind: "Tool",
          title: t.name,
          sub: t.note,
          go: () => window.open(toolHref(t), "_blank"),
          score: s,
          icon: Wrench,
        });
    }
    for (const d of DOCS) {
      const s = score(q, d.name, d.note, d.tags);
      if (s)
        out.push({
          kind: "Doc",
          title: d.name,
          sub: d.note,
          go: () =>
            d.href.startsWith("/")
              ? nav(d.href)
              : window.open(d.href, "_blank"),
          score: s,
          icon: FileText,
        });
    }
    for (const p of PLAYBOOKS) {
      const s = score(q, p.title, p.summary, p.tags);
      if (s)
        out.push({
          kind: "Playbook",
          title: p.title,
          sub: p.summary,
          go: () => nav(`/playbooks/${p.id}`),
          score: s + 2,
          icon: FileText,
        });
    }
    for (const t of TEMPLATES) {
      const s = score(q, t.title, t.note, t.section);
      if (s)
        out.push({
          kind: "Template",
          title: t.title,
          sub: t.section,
          go: () => window.open(t.href, "_blank"),
          score: s,
          icon: FileText,
        });
    }
    for (const x of SCRIPTS) {
      const s = score(q, x.title, x.use, x.group);
      if (s)
        out.push({
          kind: "Script",
          title: x.title,
          sub: x.use,
          go: () =>
            nav(`/templates?tab=scripts&q=${encodeURIComponent(x.title)}`),
          score: s,
          icon: FileText,
        });
    }
    for (const p of TEAM) {
      const s = score(q, p.name, p.role, p.does);
      if (s)
        out.push({
          kind: "Team",
          title: p.name,
          sub: `${p.role} · ${p.does}`,
          go: () => nav("/home#team"),
          score: s,
          icon: User,
        });
    }
    for (const r of requests ?? []) {
      const s = score(q, `${r.street} ${r.city}`, r.clientName, r.agentName);
      if (s)
        out.push({
          kind: "CMA",
          title: formatAddress(r),
          sub: `${r.clientName} · ${r.status}`,
          go: () => nav("/requests"),
          score: s,
          icon: FileBarChart,
        });
    }
    for (const r of inbox?.rows ?? []) {
      const s = score(
        q,
        r.contactName,
        r.contactEmail ?? undefined,
        r.contactPhone ?? undefined,
        r.propertyAddress ?? undefined,
        r.formTitle,
      );
      if (s)
        out.push({
          kind: "Contact",
          title: r.contactName,
          sub: `${r.formTitle}${r.contactPhone ? ` · ${r.contactPhone}` : ""}`,
          go: () => nav(`/inbox?open=${r._id}`),
          score: s,
          icon: Inbox,
        });
    }
    const seen = new Set<string>();
    return out
      .sort((a, b) => b.score - a.score)
      .filter(h => !h.to || h.to.includes("#") || (seen.has(h.to) ? false : (seen.add(h.to), true)))
      .slice(0, 9);
  }, [q, vendors, rentals, requests, inbox, nav, user]);

  return (
    <div
      className="relative"
      onBlur={event => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        setOpen(false);
        if (voice.isActive) void stop();
      }}
      onKeyDown={event => {
        if (event.key === "Escape") {
          setOpen(false);
          if (voice.isActive) void stop();
        }
      }}
    >
      <div
        className={`flex items-center gap-2 sm:gap-3 rounded-2xl bg-white shadow-[0_12px_30px_rgba(0,0,0,.12)] ring-1 ring-black/5 ${big ? "h-[68px] px-4 sm:h-[84px] sm:px-[22px]" : "px-4 py-3"}`}
      >
        <Search className="size-5 text-[#9C7434] shrink-0" />
        <input
          ref={input}
          value={q}
          readOnly={voice.isActive}
          onChange={e => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={e => {
            if (e.key === "Enter" && hits[0]) hits[0].go();
          }}
          placeholder="Search forms, vendors, docs, clients… or type “CMA”, “lender”, “signs”"
          className={`min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#756d63] text-[#0A0A0A] ${big ? "text-base sm:text-lg" : "text-base"}`}
          aria-label="Search the hub"
        />
        {voice.isSupported && (
          <button
            type="button"
            aria-label={micLabel}
            title={micLabel}
            disabled={voice.state === "stopping"}
            onClick={() => {
              input.current?.focus();
              setOpen(true);
              if (voice.isActive) {
                void stop();
              } else {
                voice.reset();
                void voice.start();
              }
            }}
            className={`flex ${big ? "size-11 sm:size-[52px]" : "size-10"} shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9C7434] ${isListening ? "bg-red-50 text-red-700" : "bg-[#0A0A0A] text-white hover:bg-stone-800"}`}
          >
            {isListening ? <Square className="size-4 fill-current" /> : voice.isActive
              ? <Loader2 className="size-5 animate-spin" /> : <Mic className="size-5" />}
          </button>
        )}
      </div>
      <div className="absolute inset-x-0 top-full z-30">
        <div role="status" className="text-sm text-stone-700">
          {voice.error ? (
            <div className="mt-2 rounded-xl bg-white px-4 py-2 text-red-700">{voice.error}</div>
          ) : voice.isActive && (
            <span className="block mt-2 rounded-xl bg-white px-4 py-2 shadow-lg">{isListening ? "Listening… Pause or tap stop to finish." : voice.state === "stopping" ? "Finishing transcription…" : "Connecting to microphone…"}</span>
          )}
        </div>
        {open && hits.length > 0 && (
          <div className="mt-2 overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-black/5">
            {hits.map((h, i) => (
              <button
                key={i}
                type="button"
                data-testid="search-hit"
                onMouseDown={h.go}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#F7F5F1] border-b last:border-0 border-stone-100"
              >
                <h.icon className="size-4 text-[#9C7434] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-[#0A0A0A]">
                    {h.title}
                  </div>
                  <div className="truncate text-xs text-stone-500">{h.sub}</div>
                </div>
                <span className="rounded-full bg-[#F7F5F1] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  {h.kind}
                </span>
              </button>
            ))}
          </div>
        )}
        {open && q.trim().length >= 2 && hits.length === 0 && (
          <div className="mt-2 rounded-2xl bg-white p-4 text-sm text-stone-500 shadow-xl">
            Nothing found for “{q}”. Try a page or setting (“profile”, “notifications”), a client
            name, a vendor type or a form name, or open{" "}
            <button type="button" onMouseDown={() => nav("/tools")} className="font-semibold text-[#9C7434] underline">All tools</button>.
          </div>
        )}
      </div>
    </div>
  );
}
