import { ArrowRight, Building2 } from "lucide-react";
import { Link } from "react-router";
import { useBrokerOverview } from "@/lib/brokerApi";

// Home (brokers): their brokerage at a glance, with the way into the Brokerage dashboard.
export function BrokerHomeCard() {
  const { data: o } = useBrokerOverview();
  if (!o) return null;
  const live = o.agents.reduce((n, a) => n + (a.liveListings ?? 0), 0);
  return (
    <section data-testid="broker-home-card" className="rounded-2xl border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-['Playfair_Display'] text-xl font-semibold text-[#0A0A0A]">
          <Building2 className="h-5 w-5 text-[#9C7434]" />
          {o.broker.brokerageName || "Your brokerage"}
        </h2>
        <Link to="/broker" className="rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-sm font-medium text-white hover:bg-stone-800">
          Open dashboard
        </Link>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-stone-100 px-2.5 py-1 font-medium text-stone-700">{o.agents.length} {o.agents.length === 1 ? "agent" : "agents"}</span>
        <span className="rounded-full bg-stone-100 px-2.5 py-1 font-medium text-stone-700">{live} live {live === 1 ? "listing" : "listings"}</span>
        {o.pending.length > 0 && (
          <Link to="/broker?tab=agents" className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 font-medium text-red-700 hover:bg-red-100">
            {o.pending.length} asked to join <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </div>
    </section>
  );
}
