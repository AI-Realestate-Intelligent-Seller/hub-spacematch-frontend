import { BookOpen, Download, Eye, Loader2, Presentation, Send, Share2 } from "lucide-react";
import { SendDocsDialog, type SendKind } from "@/components/SendDocsDialog";
import { docShareApi } from "@/lib/docShareApi";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { AGENTS, agentByEmail } from "@/lib/agents";
import { useSession } from "@/auth/session";
import type { HubUser } from "@/lib/authApi";
import { TEAM_LINE } from "@/lib/hub";
import { useApiData } from "@/lib/apiData";
import { listingsApi } from "@/lib/listingsApi";
import { LoadError, Skeleton } from "@/components/hub/FormState";
import { DECKS, REAL_START, buildDeck, chicagoToday, deckFileName, defaultEdition, hasAgentPage, prettyDate, realOnly, type DeckKind, type Edition } from "@/lib/deckBuilder";
import { GUIDES, buildGuide, guideFileName, type GuideKind } from "@/lib/guideBuilder";
import { can } from "@/lib/permissions";

const inputCls = "w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-[15px]";

export function PresentationsPage() {
  const { user } = useSession();
  const [params] = useSearchParams();
  const listingId = params.get("listing");
  const listing = useApiData(listingId ? `presentations:listing:${listingId}` : null, () => listingsApi.deck(listingId!));
  if (!user || (listingId && !listing.data)) {
    return listing.error
      ? <LoadError error={listing.error} onRetry={() => void listing.reload()} what="the listing for this deck" />
      : <Skeleton label="Loading deck details" rows={2} />;
  }
  return <PresentationEditor key={`${user.id}:${listingId ?? ""}`} user={user} listing={listing.data} focusGuide={params.get("guide")} />;
}

function PresentationEditor({ user, listing, focusGuide }: {
  user: HubUser;
  listing?: Awaited<ReturnType<typeof listingsApi.deck>>;
  focusGuide: string | null;
}) {
  const canPick = can(user, "agents.act_for");
  const defaultAgent = listing?.agent ?? {
    email: user.email, name: user.name, phone: user.phone || agentByEmail(user.email)?.phone || TEAM_LINE,
    title: user.title ?? "",
  };
  const [agentEmail, setAgentEmail] = useState(defaultAgent.email);
  const [seller, setSeller] = useState(listing?.sellerName ?? "");
  const [address, setAddress] = useState(listing?.address ?? "");
  const [date, setDate] = useState(chicagoToday());
  const [edition, setEdition] = useState<Edition>(defaultEdition());
  const [busy, setBusy] = useState<string | null>(null);
  const [client, setClient] = useState("");
  const guidesRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focusGuide) guidesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focusGuide]);

  const agent = (canPick && agentEmail !== defaultAgent.email ? agentByEmail(agentEmail) : defaultAgent) ?? defaultAgent;
  const canShare = typeof navigator !== "undefined" && "canShare" in navigator;

  // Send to client: one /d/<token> link with the branded PDFs; the list below shows when they open it.
  const [sendKind, setSendKind] = useState<SendKind | null>(null);
  const [sendOpen, setSendOpen] = useState(false);
  const sent = useApiData(agent ? `doc-shares:mine:${agent.email}` : null, () => docShareApi.mine(canPick ? agent?.email : undefined), { pollMs: 60_000 });

  async function build(kind: DeckKind | GuideKind): Promise<{ pdf: Uint8Array; name: string }> {
    if (kind === "buyer" || kind === "seller") {
      const gi = { kind, edition, agent, client };
      return { pdf: await buildGuide(gi), name: guideFileName(gi) };
    }
    const input = { kind, edition, agent, seller, address, date };
    return { pdf: await buildDeck(input), name: deckFileName(input) };
  }

  async function run(kind: DeckKind | GuideKind, mode: "download" | "preview" | "share") {
    if (!agent) { toast.error("Pick the agent first"); return; }
    setBusy(`${kind}:${mode}`);
    const preview = mode === "preview" ? window.open("", "_blank") : null;
    try {
      const { pdf, name } = await build(kind);
      const blob = new Blob([pdf as BlobPart], { type: "application/pdf" });
      if (mode === "share") {
        const file = new File([blob], name, { type: "application/pdf" });
        if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
        mode = "download";
      }
      const url = URL.createObjectURL(blob);
      if (preview) preview.location.href = url;
      else {
        const a = document.createElement("a");
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        toast.success(`${name} downloaded`);
      }
      setTimeout(() => URL.revokeObjectURL(url), 120_000);
    } catch (e) {
      preview?.close();
      if ((e as Error).name !== "AbortError") toast.error(`Couldn't build the PDF: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  }

  const Buttons = ({ k }: { k: DeckKind | GuideKind }) => (
    <div className="mt-4 flex gap-2">
      <button type="button" disabled={!!busy || !agent} onClick={() => run(k, "download")} data-testid={`dl-${k}`} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
        {busy === `${k}:download` ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Download
      </button>
      <button type="button" disabled={!!busy || !agent} onClick={() => run(k, "preview")} aria-label="Preview" className="rounded-xl bg-[#F7F5F1] px-3 py-2.5 disabled:opacity-50">
        {busy === `${k}:preview` ? <Loader2 className="size-4 animate-spin" /> : <Eye className="size-4" />}
      </button>
      <button type="button" disabled={!!busy || !agent} onClick={() => { setSendKind(k); setSendOpen(true); }} data-testid={`send-${k}`} title="Send to client: one link by text or email, and you see when they open it" className="inline-flex items-center gap-1.5 rounded-xl bg-[#86622A] px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
        <Send className="size-4" /> Send
      </button>
      {canShare && (
        <button type="button" disabled={!!busy || !agent} onClick={() => run(k, "share")} aria-label="Share" className="rounded-xl bg-[#F7F5F1] px-3 py-2.5 disabled:opacity-50">
          {busy === `${k}:share` ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />}
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-['Playfair_Display'] text-3xl">Decks &amp; client guides</h1>
        <p className="text-sm text-stone-500">
          Every deck and guide downloads branded for {agent ? <b className="text-stone-700">{agent.name}</b> : "you"}: name, photo, bio, phone and email on the cover, the “Your agent” page and the back page. Nothing to edit.
        </p>
      </div>

      <section className="rounded-2xl bg-white p-4 md:p-5 ring-1 ring-[#ebe5da] space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="block text-sm">
            <span className="mb-1 block font-semibold">Branded for</span>
            {canPick ? (
              <select aria-label="Branded for" value={agentEmail} onChange={e => setAgentEmail(e.target.value)} className={inputCls}>
                {!agentByEmail(defaultAgent.email) && <option value={defaultAgent.email}>{defaultAgent.name}</option>}
                {AGENTS.map(a => <option key={a.email} value={a.email}>{a.name}</option>)}
              </select>
            ) : (
              <div className={`${inputCls} bg-[#F7F5F1]`}>{agent?.name} · {agent?.phone}</div>
            )}
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Date on the cover</span>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className={inputCls} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Seller name <span className="font-normal text-stone-400">(optional)</span></span>
            <input value={seller} onChange={e => setSeller(e.target.value)} placeholder="e.g. Jane & Tom Smith" className={inputCls} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Property address <span className="font-normal text-stone-400">(optional)</span></span>
            <input value={address} onChange={e => setAddress(e.target.value)} placeholder="e.g. 1641 Alexis Ct, Glenview" className={inputCls} />
          </label>
        </div>
        <p className="text-xs text-stone-500">Leave seller and address empty to get blank lines you can fill in by hand.</p>
        {!realOnly() && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">Brokerage:</span>
            {(["cb", "real"] as Edition[]).map(e => (
              <button key={e} type="button" onClick={() => setEdition(e)} className={`rounded-full px-3.5 py-1.5 ${edition === e ? "bg-[#9C7434] text-white" : "bg-white ring-1 ring-[#ebe5da] text-stone-700"}`}>
                {e === "cb" ? "Coldwell Banker (through Nov 9)" : "Real Broker (from Nov 10)"}
              </button>
            ))}
            <span className="text-xs text-stone-500">Presenting on or after {prettyDate(REAL_START)}? Use Real Broker. After that date this switches automatically.</span>
          </div>
        )}
        {agent && !hasAgentPage(agent.name) && (
          <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">No photo/bio slide on file for {agent.name} yet, so the deck uses a simple contact slide. Send Cris a headshot and a short bio to get the full slide.</p>
        )}
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        {DECKS.map(d => (
          <div key={d.kind} className="flex flex-col rounded-2xl bg-white p-5 ring-1 ring-[#ebe5da]">
            <Presentation className="size-7 text-[#9C7434]" />
            <div className="mt-3 font-semibold text-[17px]">{d.title}</div>
            <div className="text-xs font-semibold text-[#9C7434]">{d.pages} slides · {d.when}</div>
            <p className="mt-2 flex-1 text-[13px] text-stone-500">{d.note}</p>
            <Buttons k={d.kind} />
          </div>
        ))}
      </section>
      <p className="text-xs text-stone-500">How to use them: email the Pre-Listing Package 24–48 hours before you meet, present the Appointment Deck in person, and use the Full Master Deck when the seller didn't get the package first. <b className="text-stone-700">Send</b> texts or emails your client one link to the branded PDFs (pick more than one to send them together), and you'll see below when they open it.</p>

      <section ref={guidesRef} id="guides" className="space-y-3 scroll-mt-20" data-testid="guides">
        <div>
          <h2 className="font-['Playfair_Display'] text-2xl">Buyer &amp; Seller guides</h2>
          <p className="text-sm text-stone-500">17-page client guides with your photo, bio and contact info built in. Add the client's name for the cover, or leave it blank to get a line you can fill in by hand.</p>
        </div>
        <label className="block max-w-md text-sm">
          <span className="mb-1 block font-semibold">Client name on the cover <span className="font-normal text-stone-400">(optional)</span></span>
          <input value={client} onChange={e => setClient(e.target.value)} placeholder="e.g. Jane & Tom Smith" className={inputCls} data-testid="guide-client" />
        </label>
        <div className="grid gap-3 md:grid-cols-2">
          {GUIDES.map(g => (
            <div key={g.kind} className={`flex flex-col rounded-2xl bg-white p-5 ring-1 ${focusGuide === g.kind ? "ring-2 ring-[#9C7434]" : "ring-[#ebe5da]"}`}>
              <BookOpen className="size-7 text-[#9C7434]" />
              <div className="mt-3 font-semibold text-[17px]">{g.title}</div>
              <div className="text-xs font-semibold text-[#9C7434]">{g.pages} pages · {g.when}</div>
              <p className="mt-2 flex-1 text-[13px] text-stone-500">{g.note}</p>
              <Buttons k={g.kind} />
            </div>
          ))}
        </div>
      </section>

      {!!sent.data?.items.length && (
        <section className="rounded-2xl bg-white p-4 ring-1 ring-[#ebe5da] md:p-5" data-testid="sent-list">
          <h2 className="font-display text-xl">Sent to clients</h2>
          <ul className="mt-2 divide-y divide-stone-100">
            {sent.data.items.map(s => (
              <li key={s.token} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-[15px]">
                <div className="min-w-0">
                  <b>{s.clientName || "Client"}</b> <span className="text-stone-600">· {s.titles.join(", ")}</span>
                  <div className="text-[13px] text-stone-500">{s.channel === "text" ? "Texted" : s.channel === "email" ? "Emailed" : "Copied"} {ago(s.createdAt)} · <a href={`${s.path}?preview=1`} target="_blank" rel="noreferrer" className="underline underline-offset-2">open link</a></div>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${s.opens ? "bg-emerald-50 text-emerald-800" : "bg-stone-100 text-stone-600"}`}>
                  {s.opens ? `Opened ${s.opens}× · ${ago(s.lastOpenedAt ?? s.createdAt)}` : "Not opened yet"}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-stone-500">Visits within 10 minutes count once. Your own look with “open link” isn’t counted.</p>
        </section>
      )}
      {agent && sendKind && (
        <SendDocsDialog
          open={sendOpen}
          onOpenChange={setSendOpen}
          initialKind={sendKind}
          agent={{ name: agent.name, email: agent.email, phone: agent.phone || TEAM_LINE }}
          defaultName={sendKind === "buyer" || sendKind === "seller" ? client || seller : seller}
          build={build}
          onSent={() => void sent.reload()}
        />
      )}
    </div>
  );
}

function ago(iso: string) {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d}d ago` : new Date(iso).toLocaleDateString();
}
