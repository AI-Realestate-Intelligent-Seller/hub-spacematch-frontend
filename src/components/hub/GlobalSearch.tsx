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
import { allIn, INTENTS, intentScore, intentText, score, type Term, terms } from "@/lib/searchMatch";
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

const PLACE_ICONS: Record<SearchPlace["kind"], Hit["icon"]> = { Page: LayoutGrid, Settings, Connect: Plug, Guide: Compass, Admin: ShieldCheck };
/** A Hub place: every word in its name beats a keyword match; only the curated shortcuts (120) rank above. */
function placeScore(ts: Term[], p: SearchPlace) {
  const s = score(ts, p.title, p.sub, p.keys, p.kind);
  if (!s) return 0;
  const inTitle = allIn(ts, p.title);
  return s + (inTitle ? 112 : 4) + (p.kind === "Admin" ? -2 : 0);
}

// Spoken text → search box: "Find me a lender." → "Find me a lender"
const spoken = (s: string) => s.replace(/[.,!?;:"“”]+/g, " ").replace(/\s+/g, " ").trim();
// Hub words the speech model should expect.
const SPEECH_TERMS = [
  "SpaceMatch", "CMA", "lease CMA", "MLS", "Lofty", "Kohda", "lender", "attorney", "inspector", "contractor",
  "net sheet", "seller lists", "mailers", "postcard", "Reel Studio", "open house", "TC request", "deal sheet",
  "commission rentals", "listing presentation", "Giraffe360", "Stagifi", "Muse", "signature",
  "Evanston", "Wilmette", "Skokie", "River North", "Lincoln Park", "Lakeview", "West Loop",
];

export function GlobalSearch({ big = false }: { big?: boolean }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const voice = useRealtimeTranscription({
    keyterms: SPEECH_TERMS,
    vadSilenceSeconds: 1.2,
    // One phrase is a search: stop the mic after the first final phrase.
    onFinal: text => {
      const said = spoken(text);
      if (!said) return;
      setQ(said);
      setOpen(true);
      void voice.stop();
    },
  });
  const { transcript, isListening, stop } = voice;
  const micLabel = isListening ? "Stop listening" : voice.state === "stopping" ? "Finishing transcription"
    : voice.isActive ? "Cancel voice search" : "Search by voice";

  // Feed partials and the final correction through the same ranking as typed text.
  useEffect(() => {
    const query = spoken(transcript);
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
    const ts = terms(q);
    const iq = intentText(q, ts);
    for (const it of INTENTS) {
      const s = intentScore(it, q, iq);
      if (s)
        out.push({
          to: it.to,
          kind: "Do it",
          title: it.title,
          sub: it.sub,
          go: () => nav(it.to),
          score: s,
          icon: ArrowRight,
        });
    }
    for (const p of SEARCH_PLACES) {
      if (!canSeePlace(p, user)) continue;
      const s = placeScore(ts, p);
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
      const s = score(ts, f.title, f.blurb, f.group);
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
        ts,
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
      const s = score(ts, b.name, b.address, b.neighborhood, b.manager);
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
      const s = score(ts, t.name, t.note, t.tags);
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
      const s = score(ts, d.name, d.note, d.tags);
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
      const s = score(ts, p.title, p.summary, p.tags);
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
      const s = score(ts, t.title, t.note, t.section);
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
      const s = score(ts, x.title, x.use, x.group);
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
      const s = score(ts, p.name, p.role, p.does);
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
      const s = score(ts, `${r.street} ${r.city}`, r.clientName, r.agentName);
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
        ts,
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
