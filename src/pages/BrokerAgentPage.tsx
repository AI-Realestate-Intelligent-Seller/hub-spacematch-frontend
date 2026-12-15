import { ChevronLeft, ExternalLink, Mail, Phone } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router";
import { ApiError } from "@/lib/api";
import { apiErrorMessage } from "@/lib/apiData";
import { money, useBrokerAgent, useBrokerDashboard } from "@/lib/brokerApi";

const ago = (t?: number) => {
  if (!t) return "Never";
  const d = Math.floor((Date.now() - t) / 864e5);
  return d <= 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`;
};

// Brokerage dashboard › one agent: contact, 30-day numbers, their listings (View opens the listing page,
// view only for brokers) and their recent leads.
export function BrokerAgentPage() {
  const { id = "" } = useParams();
  const brokerId = useSearchParams()[0].get("broker") || undefined;
  const { data, error } = useBrokerAgent(id, brokerId);
  const { data: dash } = useBrokerDashboard({ brokerId, agentId: id, days: 30 });
  const back = `/broker${brokerId ? `?broker=${brokerId}&tab=agents` : "?tab=agents"}`;

  if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
    return <div className="py-16 text-center text-stone-600">{apiErrorMessage(error)} <Link to={back} className="underline">Back</Link></div>;
  }
  if (error && !data) return <div className="py-16 text-center text-stone-600">{apiErrorMessage(error)}</div>;
  if (!data) return <div className="py-16 text-center text-stone-500">Loading…</div>;
  const a = data.agent;
  const k = dash?.kpis;

  return (
    <div className="mx-auto max-w-5xl space-y-4" data-testid="broker-agent">
      <Link to={back} className="inline-flex items-center gap-1 text-sm text-stone-600 hover:text-stone-900">
        <ChevronLeft className="size-4" /> Agents
      </Link>
      <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-stone-200 bg-white p-4">
        <div className="flex size-14 items-center justify-center rounded-full bg-[#F4ECDE] text-xl font-semibold text-[#9C7434]">{a.name.charAt(0)}</div>
        <div className="min-w-0 flex-1">
          <h1 className="font-['Playfair_Display'] text-2xl font-semibold text-[#0A0A0A]">{a.name}</h1>
          <p className="text-sm text-stone-600">
            {[a.title, a.licenseNo ? `License ${a.licenseNo}` : null, `Signed in ${ago(a.lastLoginAt).toLowerCase()}`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex gap-2">
          <a href={`mailto:${a.email}`} className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-50"><Mail className="size-4" /> Email</a>
          {a.phone && <a href={`tel:${a.phone}`} className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-50"><Phone className="size-4" /> {a.phone}</a>}
        </div>
      </section>

      {k && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Live listings", k.activeListings],
            ["List volume", money(k.listVolumeCents)],
            ["Showings (30d)", k.showings],
            ["New leads (30d)", k.newLeads],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-stone-200 bg-white px-3 py-2.5">
              <div className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</div>
              <div className="mt-0.5 text-2xl font-semibold tabular-nums">{value}</div>
            </div>
          ))}
        </div>
      )}

      <section className="rounded-2xl border border-stone-200 bg-white p-4">
        <h2 className="mb-3 font-['Playfair_Display'] text-lg font-semibold">Listings ({data.listings.length})</h2>
        {data.listings.length ? (
          <ul className="divide-y divide-stone-100">
            {data.listings.map(l => (
              <li key={l._id} className="flex flex-wrap items-center gap-3 py-2.5">
                {l.photoUrl ? <img src={l.photoUrl} alt="" className="size-12 rounded-lg object-cover" /> : <div className="size-12 rounded-lg bg-stone-100" />}
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{l.address}</div>
                  <div className="text-xs text-stone-500">{l.sellerName} · {money(l.priceCents)}{l.liveDate ? ` · live ${l.liveDate}` : ""}</div>
                </div>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs">{l.status}</span>
                <Link to={`/listings/${l._id}`} className="inline-flex items-center gap-1 text-sm text-[#9C7434] hover:underline">View <ExternalLink className="size-3.5" /></Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-sm text-stone-500">No listings yet.</p>
        )}
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-4">
        <h2 className="mb-3 font-['Playfair_Display'] text-lg font-semibold">Recent leads ({data.leads.length})</h2>
        {data.leads.length ? (
          <ul className="divide-y divide-stone-100">
            {data.leads.map(l => (
              <li key={`${l.origin}-${l._id}`} className="flex items-center gap-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{l.name}</div>
                  <div className="text-xs text-stone-500">{l.origin === "form" ? "Form" : l.origin === "desk" ? "Lead Desk" : "Lofty"} · {l.source}</div>
                </div>
                <span className="text-xs text-stone-600">{l.status}</span>
                <span className="w-24 text-right text-xs text-stone-400">{new Date(l.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-sm text-stone-500">No leads in the last 30 days.</p>
        )}
      </section>
    </div>
  );
}
