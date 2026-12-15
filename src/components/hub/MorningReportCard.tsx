import { AlertTriangle, ArrowRight, Sunrise } from "lucide-react";
import { Link } from "react-router";
import { COUNT_CHIPS, type ReportCounts, dayLabel, isQuiet, useLatestMorningReport } from "@/lib/morningReportApi";

export function CountChips({ counts }: { counts: ReportCounts }) {
  return (
    <div className="flex flex-wrap gap-2">
      {COUNT_CHIPS.filter(c => counts[c.key] > 0).map(c => {
        const n = counts[c.key];
        const warn = c.key === "needsAttention";
        return (
          <span
            key={c.key}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${warn ? "bg-red-50 text-red-700" : "bg-stone-100 text-stone-700"}`}
          >
            {warn && <AlertTriangle className="h-3 w-3" />}
            {n} {n === 1 ? c.one : c.many}
          </span>
        );
      })}
    </div>
  );
}

// Home (admin + ops): today's Morning report at a glance, with links to the full report and past days.
export function MorningReportCard() {
  const { data: report, error } = useLatestMorningReport(true);
  if (error || report === undefined) return null;
  return (
    <section data-testid="morning-report-card" className="rounded-2xl border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-['Playfair_Display'] text-xl font-semibold text-[#0A0A0A]">
          <Sunrise className="h-5 w-5 text-amber-500" />
          Morning report{report ? ` · ${dayLabel(report.date)}` : ""}
        </h2>
        {report && (
          <Link to={`/morning-reports/${report.date}`} className="rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-sm font-medium text-white hover:bg-stone-800">
            View report
          </Link>
        )}
      </div>
      <div className="mt-3">
        {!report ? (
          <p className="text-sm text-stone-600">Your first morning report arrives tomorrow at 7:30am.</p>
        ) : isQuiet(report.counts) ? (
          <p className="text-sm text-stone-600">Quiet night: nothing new.</p>
        ) : (
          <CountChips counts={report.counts} />
        )}
      </div>
      <div className="mt-3 text-right">
        <Link to="/morning-reports" className="inline-flex items-center gap-1 text-sm text-stone-600 hover:text-stone-900">
          All reports <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}
