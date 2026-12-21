// Co-listing agents: a picker (New listing form, team editor) and the "Listing team" card on a listing.
// Everyone on the team sees the listing in their Hub and gets the same tools; only the listing agent
// or the office (admins/ops) changes the team, and only the office changes the listing agent.
import { Users, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { apiErrorMessage, type Listing, listingsApi, type TeamChoice, useListingsData } from "@/lib/listingsApi";

export const CO_AGENT_MAX = 6;
const selectCls = "w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-[16px] outline-none focus:border-[#9C7434] focus:ring-2 focus:ring-[#9C7434]/20 disabled:bg-stone-50";

/** Everyone who can be put on a listing team (active Hub agents, brokers and staff). */
export function useTeamChoices(enabled = true) {
  return useListingsData(enabled ? "listings:team-choices" : null, () => listingsApi.teamChoices());
}

export function CoAgentPicker({ value, onChange, exclude, disabled, choices }: {
  value: string[];
  onChange: (v: string[]) => void;
  /** The listing agent's email (can't also be a co-agent). */
  exclude?: string;
  disabled?: boolean;
  choices: TeamChoice[] | undefined;
}) {
  const nameOf = (e: string) => choices?.find(a => a.email === e)?.name ?? e;
  const options = (choices ?? []).filter(a => a.email !== exclude?.toLowerCase() && !value.includes(a.email));
  return (
    <div className="space-y-2" data-testid="co-agents">
      <div className="flex flex-wrap gap-2">
        {value.length === 0 && <span className="text-sm font-normal text-stone-500">No co-listing agents yet.</span>}
        {value.map(e => (
          <span key={e} className="flex items-center gap-1.5 rounded-full bg-[#0A0A0A] py-1.5 pl-3 pr-2 text-sm text-white">
            {nameOf(e)}
            {!disabled && (
              <button type="button" aria-label={`Remove ${nameOf(e)}`} title="Take off the listing team" onClick={() => onChange(value.filter(x => x !== e))} className="rounded-full p-0.5 hover:bg-white/20">
                <X className="size-4" />
              </button>
            )}
          </span>
        ))}
      </div>
      {!disabled && value.length < CO_AGENT_MAX && (
        <select aria-label="Add a co-listing agent" className={selectCls} value="" disabled={!choices} onChange={e => e.target.value && onChange([...value, e.target.value])}>
          <option value="">{choices ? "+ Add a co-listing agent" : "Loading agents…"}</option>
          {options.map(a => <option key={a.email} value={a.email}>{a.name}</option>)}
        </select>
      )}
    </div>
  );
}

/** "Agent · co-agent, co-agent" for headers and cards. */
export const teamLine = (agentName: string, coAgentNames?: string[]) =>
  coAgentNames?.length ? `${agentName} + ${coAgentNames.join(", ")}` : agentName;

export function ListingTeam({ l, me }: { l: Listing; me: { email: string; staff: boolean } }) {
  const canEdit = me.staff || l.agentEmail === me.email.toLowerCase();
  const choices = useTeamChoices();
  const savedCo = (l.coAgents ?? []).map(c => c.email);
  const [primaryId, setPrimaryId] = useState(l.agentUserId ?? "");
  const [co, setCo] = useState<string[]>(savedCo);
  const [busy, setBusy] = useState(false);
  const primaryEmail = choices.data?.items.find(a => a._id === primaryId)?.email ?? l.agentEmail;
  const dirty = (primaryId || "") !== (l.agentUserId ?? "") || co.join() !== savedCo.join();
  const save = async () => {
    setBusy(true);
    try {
      await listingsApi.setTeam(l._id, { agentUserId: primaryId || null, coAgentEmails: co.filter(e => e !== primaryEmail) });
      toast.success("Listing team saved");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5" data-testid="listing-team">
      <h3 className="flex items-center gap-2 font-semibold"><Users className="size-4 text-[#9C7434]" /> Listing team</h3>
      <label className="block text-sm font-medium">Listing agent
        {me.staff ? (
          <select className={selectCls} value={primaryId} disabled={!choices.data} onChange={e => {
            const id = e.target.value;
            setPrimaryId(id);
            const email = choices.data?.items.find(a => a._id === id)?.email;
            if (email) setCo(c => c.filter(x => x !== email));
          }}>
            {!choices.data?.items.some(a => a._id === l.agentUserId) && <option value={l.agentUserId ?? ""}>{l.agentName}</option>}
            {choices.data?.items.map(a => <option key={a._id} value={a._id}>{a.name}</option>)}
          </select>
        ) : (
          <div className="mt-1 rounded-xl bg-stone-50 px-3.5 py-2.5 text-[15px] font-normal">{l.agentName}</div>
        )}
      </label>
      <div className="text-sm font-medium">
        <div className="mb-1">Co-listing agents</div>
        <CoAgentPicker value={co} onChange={setCo} exclude={primaryEmail} disabled={!canEdit} choices={choices.data?.items} />
      </div>
      <p className="text-xs text-stone-500">
        Everyone on the team sees this listing in their Hub, gets feedback alerts and works on its CMA. New team members get an email.
        {!canEdit && " Only the listing agent or the office can change the team."}
      </p>
      {canEdit && dirty && (
        <div className="flex gap-2">
          <button type="button" onClick={save} disabled={busy} className="rounded-xl bg-[#0A0A0A] px-5 py-2.5 font-semibold text-white disabled:opacity-60">{busy ? "Saving…" : "Save team"}</button>
          <button type="button" onClick={() => { setPrimaryId(l.agentUserId ?? ""); setCo(savedCo); }} className="rounded-xl px-4 py-2.5 text-sm text-stone-600 ring-1 ring-black/10">Undo</button>
        </div>
      )}
    </section>
  );
}
