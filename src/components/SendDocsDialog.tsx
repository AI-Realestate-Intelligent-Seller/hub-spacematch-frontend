import { Check, Copy, Loader2, Mail, MessageSquare, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/lib/apiData";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { docShareApi, type SendKind } from "@/lib/docShareApi";
import { mailLink, smsLink } from "@/lib/marketMe";

// "Send to client" from /presentations (ported from Viktor's Hub, 2026-12-01): pick one or more
// decks/guides, the Hub uploads the branded PDFs and makes one short link (/d/:token), then opens the
// agent's own Messages or mail app with the message and link filled in. Copy works everywhere.

export type { SendKind };
type Agent = { name: string; email: string; phone: string };

// Client-facing names (the internal "Appointment Deck" reads as "Listing Presentation").
export const CLIENT_TITLE: Record<SendKind, string> = {
  pre: "Pre-Listing Package",
  appt: "Listing Presentation",
  full: "Full Listing Presentation",
  buyer: "Home Buyer's Guide",
  seller: "Home Seller's Guide",
};
const ORDER: SendKind[] = ["pre", "appt", "full", "seller", "buyer"];
const INTRO: Record<SendKind, string> = {
  pre: "Before we meet, here's our pre-listing package: who we are and how we launch homes.",
  appt: "Thanks for meeting with me. Here's the presentation we went through, so you have it handy.",
  full: "Here's our full listing presentation: how we'd price, prepare and launch your home.",
  buyer: "Here's our Home Buyer's Guide. It walks through pre-approval, real costs, offers and closing.",
  seller: "Here's our Home Seller's Guide. It covers pricing, prep, our launch plan and what to expect through closing.",
};

const listJoin = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
export function introFor(kinds: SendKind[]) {
  if (kinds.length === 1) return INTRO[kinds[0]];
  return `Here are the documents I mentioned: ${listJoin(kinds.map(k => `the ${CLIENT_TITLE[k]}`))}.`;
}
const base = () => window.location.origin;

export function SendDocsDialog({
  open,
  onOpenChange,
  initialKind,
  agent,
  defaultName,
  build,
  onSent,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initialKind: SendKind;
  agent: Agent;
  defaultName: string;
  build: (k: SendKind) => Promise<{ pdf: Uint8Array; name: string }>;
  onSent?: () => void;
}) {
  const [kinds, setKinds] = useState<SendKind[]>([initialKind]);
  const [first, setFirst] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [intro, setIntro] = useState(INTRO[initialKind]);
  const [edited, setEdited] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [made, setMade] = useState<{ key: string; url: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setKinds([initialKind]);
    setFirst(defaultName.trim().split(/\s+/)[0] ?? "");
    setIntro(INTRO[initialKind]);
    setEdited(false);
    setMade(null);
  }, [open, initialKind, defaultName]);
  useEffect(() => {
    if (!edited && kinds.length) setIntro(introFor(ORDER.filter(k => kinds.includes(k))));
  }, [kinds, edited]);

  const agentFirst = agent.name.split(" ")[0];
  const ordered = ORDER.filter(k => kinds.includes(k));
  const key = `${agent.name}|${first}|${ordered.join(",")}`;
  const hi = `Hi ${first.trim() || "there"}`;
  const closing = `Any questions, call or text me at ${agent.phone}.`;
  const textBody = (url: string) => `${hi}, it's ${agentFirst} with SpaceMatch. ${intro.trim()}\n\n${url}\n\n${closing}`;
  const subject = ordered.length === 1 ? `${CLIENT_TITLE[ordered[0]]} from ${agent.name}, SpaceMatch` : `Your SpaceMatch documents from ${agent.name}`;
  const emailBody = (url: string) =>
    `${hi},\n\n${intro.trim()}\n\n${url}\n\n${closing}\n\n${agent.name}\nSpaceMatch Inc. · a team of Real Broker, LLC\n${agent.phone} · ${agent.email}`;

  const toggle = (k: SendKind) => setKinds(ks => (ks.includes(k) ? ks.filter(x => x !== k) : [...ks, k]));

  async function makeLink(channel: string): Promise<string> {
    if (made?.key === key) return made.url;
    const docs = [];
    for (const k of ordered) {
      const { pdf, name } = await build(k);
      docs.push({ kind: k, fileName: name, pdf });
    }
    const r = await docShareApi.send({ agent, clientName: first.trim(), channel: channel as "text" | "email" | "copy", docs });
    const url = `${base()}${r.path}`;
    onSent?.();
    setMade({ key, url });
    return url;
  }

  async function send(channel: "text" | "email" | "copy") {
    if (!ordered.length) { toast.error("Pick at least one document"); return; }
    setBusy(channel);
    try {
      const url = await makeLink(channel);
      if (channel === "text") window.location.href = smsLink(textBody(url), phone);
      else if (channel === "email") window.location.href = mailLink(subject, emailBody(url), encodeURIComponent(email.trim()));
      else {
        await navigator.clipboard.writeText(textBody(url)).catch(() => {});
        toast.success("Message and link copied. Paste it into a text or email.");
      }
    } catch (e) {
      toast.error(`Couldn't make the link: ${apiErrorMessage(e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function shareFile() {
    if (ordered.length !== 1) { toast.error("Pick one document to share as a file"); return; }
    setBusy("file");
    try {
      const { pdf, name } = await build(ordered[0]);
      const file = new File([pdf as BlobPart], name, { type: "application/pdf" });
      await navigator.share({ files: [file], title: name });
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const ready = made?.key === key ? made.url : null;
  const canShareFiles = typeof navigator !== "undefined" && "canShare" in navigator && ordered.length === 1;
  const inputCls = "w-full rounded-xl border border-stone-300 bg-white px-3.5 py-3 text-[16px] outline-none focus:border-[#9C7434] focus:ring-2 focus:ring-[#9C7434]/20";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg" data-testid="send-dialog">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Send to client</DialogTitle>
          <DialogDescription className="text-[15px] text-stone-600">
            They get one link with your branded PDFs. Text and Email open your own phone or mail app with the message ready.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <div className="mb-1.5 text-[15px] font-semibold text-stone-800">What to send</div>
            <div className="grid gap-1.5">
              {ORDER.map(k => (
                <button key={k} type="button" onClick={() => toggle(k)} data-testid={`send-pick-${k}`}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[15px] ring-1 ${kinds.includes(k) ? "bg-[#F7F5F1] font-semibold ring-[#9C7434]" : "bg-white ring-stone-200"}`}>
                  <span className={`grid size-5 shrink-0 place-items-center rounded-md ${kinds.includes(k) ? "bg-[#9C7434] text-white" : "ring-1 ring-stone-300"}`}>{kinds.includes(k) && <Check className="size-3.5" />}</span>
                  {CLIENT_TITLE[k]}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-[15px] font-semibold text-stone-800">Client's first name</span>
            <input className={`${inputCls} mt-1`} value={first} onChange={e => setFirst(e.target.value)} placeholder="e.g. Jane" maxLength={40} data-testid="send-first" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[15px] font-semibold text-stone-800">Mobile <span className="font-normal text-stone-500">(for Text)</span></span>
              <input className={`${inputCls} mt-1`} value={phone} onChange={e => setPhone(e.target.value)} type="tel" placeholder="(312) 555-0100" data-testid="send-phone" />
            </label>
            <label className="block">
              <span className="text-[15px] font-semibold text-stone-800">Email <span className="font-normal text-stone-500">(for Email)</span></span>
              <input className={`${inputCls} mt-1`} value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder="jane@email.com" data-testid="send-email" />
            </label>
          </div>
          <label className="block">
            <span className="text-[15px] font-semibold text-stone-800">Message</span>
            <textarea className={`${inputCls} mt-1 min-h-[88px]`} value={intro} onChange={e => { setIntro(e.target.value); setEdited(true); }} data-testid="send-intro" />
            <span className="mt-1 block text-[14px] text-stone-500">“{hi}, it's {agentFirst} with SpaceMatch.” goes in front. The link and your number go at the end.</span>
          </label>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <button type="button" disabled={!!busy} onClick={() => send("text")} data-testid="send-text" className="col-span-2 flex items-center justify-center gap-2 rounded-xl bg-[#9C7434] py-3.5 text-[17px] font-semibold text-white disabled:opacity-60 sm:col-span-1">
              {busy === "text" ? <Loader2 className="size-5 animate-spin" /> : <MessageSquare className="size-5" />} Text
            </button>
            <button type="button" disabled={!!busy} onClick={() => send("email")} data-testid="send-mail" className="flex items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] py-3.5 text-[17px] font-semibold text-white disabled:opacity-60">
              {busy === "email" ? <Loader2 className="size-5 animate-spin" /> : <Mail className="size-5" />} Email
            </button>
            <button type="button" disabled={!!busy} onClick={() => send("copy")} data-testid="send-copy" className="flex items-center justify-center gap-2 rounded-xl bg-stone-100 py-3.5 text-[17px] font-semibold disabled:opacity-60">
              {busy === "copy" ? <Loader2 className="size-5 animate-spin" /> : <Copy className="size-5" />} Copy
            </button>
          </div>
          {busy && busy !== "file" && !ready && <p className="text-[14px] text-stone-500">Building your branded PDFs and the link… a few seconds.</p>}

          {ready && (
            <div ref={el => el?.scrollIntoView({ behavior: "smooth", block: "nearest" })} className="rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-200" data-testid="send-ready">
              <div className="text-[15px] font-semibold text-emerald-900">Link ready</div>
              <a href={ready} target="_blank" rel="noreferrer" className="block break-all text-[15px] text-emerald-800 underline" data-testid="send-link">{ready}</a>
              <p className="mt-1 text-[14px] text-emerald-900">Didn't open your app? Tap again:{" "}
                <a href={smsLink(textBody(ready), phone)} className="font-semibold underline">Text</a> ·{" "}
                <a href={mailLink(subject, emailBody(ready), encodeURIComponent(email.trim()))} className="font-semibold underline">Email</a>
              </p>
            </div>
          )}
          {canShareFiles && (
            <button type="button" disabled={!!busy} onClick={shareFile} className="flex items-center gap-1.5 text-[14px] font-semibold text-stone-600 underline">
              {busy === "file" ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />} Or share the PDF file itself (AirDrop, WhatsApp…)
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
