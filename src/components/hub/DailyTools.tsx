// Shared by the daily hot sheet, Past clients of the day and Home.
import { Flame, Heart } from "lucide-react";
import { Link } from "react-router";
import { label, input } from "@/components/hub/mm";
import { useHotSheet, usePastClientsDay } from "@/lib/dailyToolsApi";
import { prettyDate } from "@/lib/marketMe";

/** Staff only: open another agent's page. */
export function AgentSelect({ agents, value, onChange }: { agents?: { name: string; email: string }[]; value: string; onChange: (email: string) => void }) {
  if (!agents?.length) return null;
  return (
    <div>
      <label className={label} htmlFor="daily-agent">View agent</label>
      <select id="daily-agent" className={input} value={value} onChange={e => onChange(e.target.value)} data-testid="daily-agent">
        <option value="">Me</option>
        {agents.map(a => <option key={a.email} value={a.email}>{a.name}</option>)}
      </select>
    </div>
  );
}

/** How fresh the Lofty data is. Old data always says how old it is. */
export function LoftyNote({ day, stale, error }: { day?: string; stale: boolean; error?: string }) {
  if (!stale && !error) return <p className="text-[15px] text-stone-600">Read from Lofty this morning. Nothing you do here changes Lofty.</p>;
  return (
    <p className="rounded-xl bg-amber-50 p-3 text-[16px] leading-snug text-amber-950" data-testid="lofty-note">
      {error ?? "Today's update from Lofty isn't in yet. It comes in after 6 AM Chicago time."}
      {day ? ` Showing ${prettyDate(day)}.` : ""}
    </p>
  );
}

/** Home: one line for each daily tool that has something today. */
export function DailyToolsCard() {
  const past = usePastClientsDay().data;
  const hot = useHotSheet().data;
  const open = past && !past.stale ? past.past.filter(p => !p.done) : [];
  const sheet = hot?.sheet && !hot.sheet.stale && hot.areas.length ? hot.sheet : undefined;
  const matches = sheet && !hot?.buyers?.stale ? sheet.rows.filter(r => r.buyers.length).length : 0;
  if (!open.length && !sheet) return null;
  const row = "flex min-h-[56px] items-center gap-3 px-4 py-3 hover:bg-[#FBFAF7]";
  return (
    <section className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-[#ebe5da]" data-testid="home-daily-tools">
      {open.length > 0 && (
        <Link to="/past-clients/today" className={row}>
          <Heart className="size-5 shrink-0 text-[#9C7434]" />
          <span className="min-w-0">
            <span className="block font-semibold">Past clients to check in with: {open.length}</span>
            <span className="block truncate text-sm text-stone-600">{open.map(p => p.name).join(", ")}</span>
          </span>
        </Link>
      )}
      {sheet && (
        <Link to="/hot-sheet" className={row}>
          <Flame className="size-5 shrink-0 text-[#9C7434]" />
          <span className="min-w-0">
            <span className="block font-semibold">Hot sheet: {sheet.rows.length} {sheet.rows.length === 1 ? "change" : "changes"} in your areas</span>
            {matches > 0 && <span className="block text-sm text-stone-600">{matches} {matches === 1 ? "home fits" : "homes fit"} your buyers</span>}
          </span>
        </Link>
      )}
    </section>
  );
}
