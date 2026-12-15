import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { CountChips } from "@/components/hub/MorningReportCard";
import { ApiError } from "@/lib/api";
import { apiErrorMessage } from "@/lib/apiData";
import { type ReportBar, type ReportDetail, FIELD_LABEL, dayLabel, isQuiet, useMorningReport } from "@/lib/morningReportApi";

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

function Breakdown({ title, caption, rows, color }: { title: string; caption: string; rows: ReportBar[]; color: string }) {
  const max = rows[0]?.count || 1;
  return (
    <figure className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4">
      <figcaption className="font-semibold">{title}</figcaption>
      <p className="mb-4 text-xs text-stone-500">{caption}</p>
      {rows.map(({ label, count }) => (
        <div key={label} className="mt-3">
          <div className="flex justify-between gap-3 text-sm"><span className="break-words">{label}</span><strong>{count}</strong></div>
          <div className="mt-1 h-2 rounded-full bg-stone-100">
            <div className={`h-full rounded-full ${color}`} style={{ width: `${100 * count / max}%` }} />
          </div>
        </div>
      ))}
    </figure>
  );
}

const delivery = {
  sent: "Sent to your Slack", sending: "Sending to your Slack", failed: "Slack delivery failed",
  skipped: "Slack delivery skipped", unrecorded: "No Slack delivery recorded for you",
};

function ReportInsights({ report }: { report: ReportDetail }) {
  const { decisions, urgent, properties, sources, activity } = report.insights;
  return (
    <>
      {!!decisions.length && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 px-4 py-3">
          <h2 className="font-['Playfair_Display'] text-xl font-semibold">Decisions for {dayLabel(report.date)} ({decisions.length})</h2>
          <ol className="divide-y divide-amber-200/70">
            {decisions.map((d, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div className="min-w-0 flex-1 basis-64 break-words"><p className="font-semibold">{d.question}</p><p className="mt-1 text-stone-600">{d.detail}</p></div>
                <Link to={d.path} className="rounded-lg border border-amber-200 bg-white px-3 py-2 font-medium hover:bg-amber-100">{d.action} →</Link>
              </li>
            ))}
          </ol>
        </section>
      )}
      {!isQuiet(report.counts) && (
        <div className={`grid gap-4 ${sources.length && activity.length ? "sm:grid-cols-3" : sources.length || activity.length ? "sm:grid-cols-2" : ""}`}>
          <Breakdown title="Report overview" caption="Counts for this 24-hour window" color="bg-stone-800"
            rows={report.insights.overview} />
          {!!sources.length && <Breakdown title="Leads by source" caption={`${urgent} of ${report.counts.newLeads} need follow-up`} rows={sources} color="bg-teal-700" />}
          {!!activity.length && <Breakdown title="Listing activity" caption={`${properties} ${properties === 1 ? "property" : "properties"} with activity`} rows={activity} color="bg-amber-700" />}
        </div>
      )}
    </>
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

  const leadLink = (origin?: string) => (origin === "form" ? "/inbox" : origin === "desk" ? "/desk" : "/new-leads");
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {back}
      <div>
        <h1 className="font-['Playfair_Display'] text-3xl font-semibold text-[#0A0A0A]">Morning report · {dayLabel(r.date)}</h1>
        <p className="text-sm text-stone-600">From {time(r.windowStart)} to {time(r.windowEnd)} (Chicago time)</p>
        <p className="mt-1 text-xs text-stone-500">{delivery[r.slackState]}</p>
      </div>
      {isQuiet(r.counts) ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-stone-600">Quiet night: nothing new.</div>
      ) : (
        <CountChips counts={r.counts} />
      )}

      {r.insights && <ReportInsights report={r} />}
      <Section title="Needs attention" count={r.needsAttention.length}>
        {r.needsAttention.map(n => (
          <Row
            key={`${n.kind}-${n._id}`}
            to={n.kind === "listing" ? `/listings/${n._id}` : leadLink(r.newLeads.find(l => l._id === n._id)?.origin)}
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
            sub={[l.origin === "form" ? "Form" : l.origin === "desk" ? "Lead Desk" : "Lofty", l.source, l.agentName, l.status].filter(Boolean).join(" · ")}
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
      <Section title="Listing events" count={r.activity.length}>
        {r.activity.map((a, i) => (
          <Row key={`${a.listingId}-${a.at}-${i}`} to={`/listings/${a.listingId}`} main={a.title} sub={a.address} when={a.at} />
        ))}
      </Section>
    </div>
  );
}
