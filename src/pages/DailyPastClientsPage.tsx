import { Check, ExternalLink, Heart, Loader2, Undo2 } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { AgentSelect, LoftyNote } from "@/components/hub/DailyTools";
import { EmptyState, LoadError, Skeleton } from "@/components/hub/FormState";
import { btnDark, btnLight, Card, CopyBtn, H2, LinkBtn, PageHead } from "@/components/hub/mm";
import { apiErrorMessage } from "@/lib/apiData";
import { dailyToolsApi, leadUrl, usePastClientsDay } from "@/lib/dailyToolsApi";

// /past-clients/today — up to 3 past clients from Lofty each morning: birthdays, closing anniversaries, then
// whoever has waited longest. The agent copies the text and sends it themselves.
export function DailyPastClientsPage() {
  const [params, setParams] = useSearchParams();
  const agent = params.get("agent") ?? undefined;
  const { data, error, reload } = usePastClientsDay(agent);
  const [busy, setBusy] = useState<string | null>(null);

  const mark = (leadId: string, done: boolean) => {
    setBusy(leadId);
    dailyToolsApi.markDone(leadId, done, agent).catch(e => toast.error(apiErrorMessage(e))).finally(() => setBusy(null));
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-6" data-testid="past-today-page">
      <PageHead title="Past clients of the day" sub="Up to 3 people to check in with. Birthdays first, then closing anniversaries, then whoever you spoke to longest ago." />
      {!data ? (error ? <LoadError error={error} onRetry={() => void reload()} what="your past clients" /> : <Skeleton label="Loading past clients" rows={3} className="h-36" />) : (
        <>
          <AgentSelect agents={data.agents} value={agent ?? ""} onChange={e => setParams(e ? { agent: e } : {})} />
          {!data.agentName ? (
            <EmptyState icon={<Heart className="size-8" />} title="No list for this account">{data.agents ? "Pick an agent above to see their past clients." : "This page is for agents on the team."}</EmptyState>
          ) : (
            <>
              <LoftyNote day={data.day} stale={data.stale} error={data.error} />
              {data.stats && !data.past.length && (
                <EmptyState icon={<Heart className="size-8" />} title="No past clients in Lofty yet">
                  Move a client to the Closed stage in Lofty, or add their closed transaction. They show up here the next morning.
                </EmptyState>
              )}
              {data.past.map(p => (
                <Card key={p.leadId} testid="past-today" className={p.done ? "opacity-70" : ""}>
                  <H2>{p.name}{p.done ? " · Done" : ""}</H2>
                  <p className="text-[16px] font-semibold text-[#7a5a26]">{p.why}</p>
                  <p className="mt-2 rounded-xl bg-[#F7F5F1] p-3 text-[16px] leading-snug">{p.text}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <CopyBtn text={p.text} label="Copy text" />
                    <a href={leadUrl(p.leadId)} target="_blank" rel="noreferrer" className={btnLight}><ExternalLink className="size-[18px]" /> Open in Lofty</a>
                    <button type="button" className={p.done ? btnLight : btnDark} disabled={data.stale || !!busy} onClick={() => mark(p.leadId, !p.done)} data-testid="past-today-done">
                      {busy === p.leadId ? <Loader2 className="size-[18px] animate-spin" /> : p.done ? <Undo2 className="size-[18px]" /> : <Check className="size-[18px]" />} {p.done ? "Undo" : "Done"}
                    </button>
                  </div>
                </Card>
              ))}
              <p className="text-[15px] text-stone-600">The Hub never texts these clients for you. Done is saved in the Hub only.</p>
            </>
          )}
          <LinkBtn to="/past-clients" light icon={Heart}>Clients I added myself</LinkBtn>
        </>
      )}
    </div>
  );
}
