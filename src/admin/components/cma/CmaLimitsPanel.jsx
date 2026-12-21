// Admin › Listings › CMA limits: switch the monthly CMA limits on (over the limit waits for an admin's
// Approve / Decline) or off (unlimited), and set the numbers. Saved team-wide (app_settings "cma:limits").
import { useState } from 'react';
import { Gauge } from 'lucide-react';
import LoadingState, { Spinner } from '../common/LoadingState';
import RequestState from '../common/RequestState';
import { useGetCmaLimitsQuery, useGetCmaQuotaQuery, useUpdateCmaLimitsMutation } from '../../services/adminApi';

function LimitsForm({ saved, usage }) {
  const [draft, setDraft] = useState(saved);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [update, { isLoading }] = useUpdateCmaLimitsMutation();
  const changed = draft.enabled !== saved.enabled || draft.agentCap !== saved.agentCap || draft.teamCap !== saved.teamCap;
  const set = (patch) => { setDraft({ ...draft, ...patch }); setMessage(''); setError(''); };

  async function save(event) {
    event.preventDefault();
    if (draft.enabled && draft.teamCap < draft.agentCap) {
      setError("The team limit can't be lower than one agent's limit.");
      return;
    }
    const result = await update(draft);
    if (result.error) {
      setError(result.error.message || 'Couldn’t save the CMA limits.');
      return;
    }
    const released = result.data?.released || 0;
    setDraft({ enabled: result.data.enabled, agentCap: result.data.agentCap, teamCap: result.data.teamCap });
    setMessage(!result.data.enabled
      ? 'Limits are off: CMAs are unlimited.' + (released ? ' ' + released + ' waiting ' + (released === 1 ? 'CMA was' : 'CMAs were') + ' sent to the queue.' : '')
      : 'CMA limits saved.');
  }

  return (
    <form className="management-stack" onSubmit={save}>
      <label className="check-label">
        <input type="checkbox" role="switch" aria-checked={draft.enabled} checked={draft.enabled} disabled={isLoading}
          onChange={(event) => set({ enabled: event.target.checked })} data-testid="cma-limits-toggle" />
        {draft.enabled ? 'Monthly limits are on' : 'Unlimited (limits are off)'}
      </label>
      <p className="muted">
        {draft.enabled
          ? 'A CMA past these limits waits for an admin to Approve or Decline it (CMA requests page, the Hub’s My requests and Home). Admins’ own requests are never limited.'
          : 'Agents can request as many CMAs as they need. Nothing waits for approval, so Approve and Decline are hidden.'}
      </p>
      {draft.enabled && (
        <div className="management-filter-grid">
          <label>CMAs per agent each month<input type="number" min={1} max={500} required value={draft.agentCap} disabled={isLoading}
            onChange={(event) => set({ agentCap: Math.max(1, Math.round(Number(event.target.value) || 0)) })} /></label>
          <label>CMAs for the whole team each month<input type="number" min={1} max={5000} required value={draft.teamCap} disabled={isLoading}
            onChange={(event) => set({ teamCap: Math.max(1, Math.round(Number(event.target.value) || 0)) })} /></label>
        </div>
      )}
      {usage && (
        <p className="muted" data-testid="cma-limits-usage">
          This month: {usage.teamUsed} CMA{usage.teamUsed === 1 ? '' : 's'} counted{saved.enabled ? ' of ' + saved.teamCap : ''}
          {usage.pendingApproval ? ' · ' + usage.pendingApproval + ' waiting for approval' : ''}. Refreshes and revisions of a listing CMA don’t count; declined ones don’t either.
        </p>
      )}
      {saved.enabled && !draft.enabled && usage?.pendingApproval > 0 && (
        <p className="refresh-error" role="note">Saving sends the {usage.pendingApproval} waiting {usage.pendingApproval === 1 ? 'CMA' : 'CMAs'} into the queue.</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="page-actions">
        <button className="primary" type="submit" disabled={isLoading || !changed}>
          {isLoading && <Spinner />}{isLoading ? 'Saving…' : 'Save CMA limits'}
        </button>
        <span className="domain-message" role="status">{message}</span>
      </div>
    </form>
  );
}

export default function CmaLimitsPanel() {
  const { data, error, isFetching, refetch } = useGetCmaLimitsQuery();
  const usage = useGetCmaQuotaQuery().data;
  return (
    <section className="panel settings-panel" aria-labelledby="cma-limits-heading">
      <div className="settings-heading">
        <div className="icon-tile"><Gauge size={22} aria-hidden="true" /></div>
        <div>
          <h2 id="cma-limits-heading">CMA limits</h2>
          <p className="muted">Monthly CMAs per agent and for the team, or unlimited.</p>
        </div>
      </div>
      {data ? <LimitsForm key={JSON.stringify(data)} saved={data} usage={usage} /> : (
        error && !isFetching ? <RequestState error={error} onRetry={refetch} /> : <LoadingState label="Loading CMA limits…" />
      )}
    </section>
  );
}
