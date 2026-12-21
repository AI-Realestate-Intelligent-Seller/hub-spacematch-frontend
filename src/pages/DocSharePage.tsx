import { BookOpen, Mail, MessageSquare, Phone, Presentation } from "lucide-react";
import { useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router";
import { agentSlug } from "@/lib/agents";
import { useApiData } from "@/lib/apiData";
import { docShareApi } from "@/lib/docShareApi";
import { TEAM_LINE } from "@/lib/hub";
import { profileFor } from "@/lib/rosterProfiles";

// /d/:token: decks and client guides an agent texted or emailed from /presentations (no login;
// ported from Viktor's Hub). Opens are counted so the agent sees them; ?preview=1 (the agent's own
// look from the Sent list) isn't counted.
const BLURB: Record<string, string> = {
  pre: "Who we are and how we launch homes.",
  appt: "Pricing, the launch plan, your net sheet and next steps.",
  full: "Our full listing presentation: who we are, pricing, the launch plan and next steps.",
  buyer: "Pre-approval, real costs, offers, attorney review and closing, step by step.",
  seller: "Pricing, prep, our 11-step launch, offers, costs and disclosures.",
};

export function DocSharePage() {
  const { token = "" } = useParams();
  const [params] = useSearchParams();
  const preview = params.get("preview") === "1";
  const { data: r, error, notFound } = useApiData(`public:docs:${token}`, () => docShareApi.publicView(token));
  const opened = useRef(false);
  useEffect(() => {
    if (!r) return;
    document.title = `${r.docs.length > 1 ? "Your documents" : r.docs[0]?.title ?? "Documents"} · SpaceMatch`;
    if (!preview && !opened.current) {
      opened.current = true;
      docShareApi.opened(token).catch(() => {});
    }
  }, [r, token, preview]);

  if (notFound || (error && !r))
    return (
      <div className="grid min-h-svh place-items-center bg-[#F7F5F1] p-6 text-center text-[18px] text-stone-700" data-testid="doc-missing">
        {notFound ? `This link isn't active. Please call or text SpaceMatch at ${TEAM_LINE}.` : "We couldn't load your documents. Please try again in a moment."}
      </div>
    );
  if (!r) return <div className="min-h-svh bg-[#F7F5F1]" role="status" aria-busy="true" aria-label="Loading your documents" />;
  const agentFirst = r.agentName.split(" ")[0];
  const photo = profileFor(agentSlug(r.agentName))?.photo;
  const tel = (r.agentPhone || TEAM_LINE).replace(/[^\d+]/g, "");
  const heading = r.docs.length > 1 ? "Your documents from SpaceMatch" : r.docs[0].title;

  return (
    <div className="min-h-svh bg-[#F7F5F1]" data-testid="doc-share">
      <div className="bg-[#0A0A0A] px-5 py-4">
        <img src="/logo-white.png" alt="SpaceMatch" className="h-6" />
      </div>
      <main className="mx-auto max-w-md space-y-5 px-5 py-6">
        {preview && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">Your preview. Opens from this tab aren't counted.</p>}
        <div className="flex items-center gap-4">
          {photo ? (
            <img src={photo} alt={r.agentName} className="size-20 rounded-full object-cover ring-4 ring-[#D9BC8C]" />
          ) : (
            <div className="grid size-20 shrink-0 place-items-center rounded-full bg-[#0A0A0A] font-display text-2xl text-[#D9BC8C]">{agentFirst[0]}</div>
          )}
          <div>
            <div className="text-[17px] text-stone-700">{r.clientFirst ? `Hi ${r.clientFirst},` : "Hi,"}</div>
            <h1 className="font-display text-[26px] font-semibold leading-tight text-[#0A0A0A]">{heading}</h1>
            <div className="text-[16px] text-stone-700">from {r.agentName}</div>
          </div>
        </div>

        <div className="space-y-3">
          {r.docs.map(d => {
            const Icon = d.kind === "buyer" || d.kind === "seller" ? BookOpen : Presentation;
            return (
              <section key={d.kind} className="rounded-2xl bg-white p-4 ring-1 ring-[#ebe5da]">
                <div className="flex items-start gap-3">
                  <Icon className="mt-0.5 size-6 shrink-0 text-[#9C7434]" />
                  <div>
                    <div className="text-[19px] font-bold text-[#0A0A0A]">{d.title}</div>
                    <p className="text-[16px] leading-relaxed text-stone-700">{BLURB[d.kind]}</p>
                  </div>
                </div>
                <a
                  href={d.url}
                  target="_blank"
                  rel="noreferrer"
                  data-testid={`doc-open-${d.kind}`}
                  className="mt-3 flex min-h-[56px] items-center justify-center rounded-2xl bg-[#9C7434] px-5 text-[18px] font-bold text-white"
                >
                  Open (PDF)
                </a>
              </section>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <a href={`tel:${tel}`} className="flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl bg-[#0A0A0A] text-[16px] font-bold text-white"><Phone className="size-5" /> Call</a>
          <a href={`sms:${tel}`} className="flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl bg-white text-[16px] font-bold text-[#0A0A0A] ring-2 ring-[#0A0A0A]"><MessageSquare className="size-5" /> Text</a>
          <a href={`mailto:${r.agentEmail}`} className="flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl bg-white text-[16px] font-bold text-[#0A0A0A] ring-2 ring-[#0A0A0A]"><Mail className="size-5" /> Email</a>
        </div>
        <p className="text-[16px] leading-relaxed text-stone-700">Questions? Reach {agentFirst} anytime{r.agentPhone ? ` at ${r.agentPhone}` : ""}.</p>
        <p className="text-center text-[15px] text-stone-700">SpaceMatch Inc. · a team of Real Broker, LLC · <span className="whitespace-nowrap">{TEAM_LINE}</span></p>
      </main>
    </div>
  );
}
