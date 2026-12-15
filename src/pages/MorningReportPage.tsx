import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { CountChips } from "@/components/hub/MorningReportCard";
import { ApiError } from "@/lib/api";
import { apiErrorMessage } from "@/lib/apiData";
import { FIELD_LABEL, dayLabel, isQuiet, useMorningReport } from "@/lib/morningReportApi";

const time = (t: number) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(t));

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (!count) return null;
  return (
    <section className="rounded-2xl border border-stone-200 bg-white">
      <h2 className="border-b border-stone-200 px-4 py-2.5 font-['Playfair_Display'] text-lg font-semibold text-[#0A0A0A]">
        {title} <span className="text-sm font-normal text-stone-500">({count})</span>
      </h2>
      <ul className="divide-y divide-stone-100">{children}</ul>
    </section>
  );
}

function Row({ to, dot, main, sub, when }: { to: string; dot?: boolean; main: ReactNode; sub?: ReactNode; when?: number }) {
  return (
    <li>
      <Link to={to} className="flex items-start gap-3 px-4 py-2.5 hover:bg-stone-50">
        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot ? "bg-red-500" : "bg-transparent"}`} />
        <div className="min-w-0 flex-1">
          <div className="text-sm text-[#0A0A0A]">{main}</div>
          {sub && <div className="text-xs text-stone-500">{sub}</div>}
        </div>
        {when !== undefined && <div className="shrink-0 text-xs text-stone-400">{time(when)}</div>}
      </Link>
    </li>
  );
}

// Admin + ops: one day's Morning report. Empty sections are hidden.
export function MorningReportPage() {
  const { date = "" } = useParams();
  const { data: r, error } = useMorningReport(date);

  const back = (
    <Link to="/morning-reports" className="inline-flex items-center gap-1 text-sm text-stone-600 hover:text-stone-900">
      <ChevronLeft className="h-4 w-4" /> All reports
    </Link>
  );
  if (error instanceof ApiError && error.status === 403) return <div className="py-16 text-center text-stone-600">Morning reports are for admins and ops.</div>;
  if (error instanceof ApiError && error.status === 404) return <div className="space-y-4 py-16 text-center text-stone-600"><p>No morning report for that day.</p>{back}</div>;
  if (error && !r) return <div className="py-16 text-center text-stone-600">{apiErrorMessage(error)}</div>;
  if (!r) return <div className="py-16 text-center text-stone-500">Loading…</div>;

  const leadLink = (origin: "lofty" | "desk") => (origin === "desk" ? "/desk" : "/new-leads");
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {back}
      <div>
        <h1 className="font-['Playfair_Display'] text-3xl font-semibold text-[#0A0A0A]">Morning report · {dayLabel(r.date)}</h1>
        <p className="text-sm text-stone-600">From {time(r.windowStart)} to {time(r.windowEnd)} (Chicago time)</p>
      </div>
      {isQuiet(r.counts) ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-stone-600">Quiet night: nothing new.</div>
      ) : (
        <CountChips counts={r.counts} />
      )}

      <Section title="Needs attention" count={r.needsAttention.length}>
        {r.needsAttention.map(n => (
          <Row
            key={`${n.kind}-${n._id}`}
            to={n.kind === "listing" ? `/listings/${n._id}` : r.newLeads.find(l => l._id === n._id)?.origin === "desk" ? "/desk" : "/new-leads"}
            dot
            main={n.label}
            sub={n.reason}
          />
        ))}
      </Section>
      <Section title="New leads" count={r.newLeads.length}>
        {r.newLeads.map(l => (
          <Row
            key={`${l.origin}-${l._id}`}
            to={leadLink(l.origin)}
            dot={l.urgent}
            main={l.name}
            sub={[l.origin === "desk" ? "Lead Desk" : "Lofty", l.source, l.agentName, l.status].filter(Boolean).join(" · ")}
            when={l.at}
          />
        ))}
      </Section>
      <Section title="New listings" count={r.newListings.length}>
        {r.newListings.map(l => (
          <Row key={l._id} to={`/listings/${l._id}`} main={l.address} sub={[l.agentName, l.price, l.status].filter(Boolean).join(" · ")} when={l.at} />
        ))}
      </Section>
      <Section title="Listing changes" count={r.listingChanges.length}>
        {r.listingChanges.map((c, i) => (
          <Row
            key={`${c.listingId}-${c.at}-${i}`}
            to={`/listings/${c.listingId}`}
            main={
              <>
                {c.address}: <span className="font-medium">{FIELD_LABEL[c.field] ?? c.field}</span> {c.from ?? "—"} → {c.to ?? "—"}
              </>
            }
            sub={[c.agentName, c.source === "zillow" ? "from Zillow" : null].filter(Boolean).join(" · ")}
            when={c.at}
          />
        ))}
      </Section>
      <Section title="Showings & feedback" count={r.activity.length}>
        {r.activity.map((a, i) => (
          <Row key={`${a.listingId}-${a.at}-${i}`} to={`/listings/${a.listingId}`} main={a.title} sub={a.address} when={a.at} />
        ))}
      </Section>
    </div>
  );
}
