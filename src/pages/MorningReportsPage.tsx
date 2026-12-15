import { ChevronRight, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useCurrentUser } from "@/auth/session";
import { CountChips } from "@/components/hub/MorningReportCard";
import { ApiError } from "@/lib/api";
import { apiErrorMessage } from "@/lib/apiData";
import { dayLabel, isQuiet, morningReportApi, useMorningReports } from "@/lib/morningReportApi";

// Admin + ops: every saved Morning report, newest first. Each day opens the full report.
export function MorningReportsPage() {
  const user = useCurrentUser();
  const { data: rows, error } = useMorningReports();
  const [busy, setBusy] = useState(false);

  if (error instanceof ApiError && error.status === 403) return <div className="py-16 text-center text-stone-600">Morning reports are for admins and ops.</div>;
  if (error && !rows) return <div className="py-16 text-center text-stone-600">{apiErrorMessage(error)}</div>;
  if (!rows) return <div className="py-16 text-center text-stone-500">Loading…</div>;

  const rebuild = async () => {
    setBusy(true);
    try {
      const { date } = await morningReportApi.rebuild();
      toast.success(`Rebuilt the report for ${dayLabel(date)}.`);
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-['Playfair_Display'] text-3xl font-semibold text-[#0A0A0A]">Morning reports</h1>
          <p className="text-sm text-stone-600">Built every morning at 7:30am: new leads, new listings, listing changes and activity from the last 24 hours.</p>
        </div>
        {user?.role === "admin" && (
          <button
            type="button"
            onClick={rebuild}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Rebuild today
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-stone-600">No reports yet. The first one arrives tomorrow at 7:30am.</div>
      ) : (
        <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white">
          {rows.map(r => (
            <li key={r.date}>
              <Link to={`/morning-reports/${r.date}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50">
                <div className="w-28 shrink-0 font-medium text-[#0A0A0A]">{dayLabel(r.date)}</div>
                <div className="min-w-0 flex-1">{isQuiet(r.counts) ? <span className="text-sm text-stone-500">Quiet night</span> : <CountChips counts={r.counts} />}</div>
                <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
