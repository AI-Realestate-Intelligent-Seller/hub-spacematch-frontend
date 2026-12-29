// Admin › Kohda › What Kohda may do: every action the Hub's skills list, with a switch each. New or wider skills are
// approved here too. API: /kohda-connect/actions.
import { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import LoadingState, { Spinner } from './common/LoadingState';
import { apiError, sendRequest } from '../services/api';

const VERB = { GET: 'See', POST: 'Add or run', PUT: 'Change', PATCH: 'Change', DELETE: 'Delete' };
const risky = (a) => a.blocked || a.method === 'DELETE';

export default function KohdaActions({ onSaved }) {
  const [data, setData] = useState(null);
  const [switches, setSwitches] = useState({});
  const [deletes, setDeletes] = useState(false);
  const [find, setFind] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const show = (next) => {
    setData(next); setDeletes(next.allowDeletes);
    setSwitches(Object.fromEntries(next.actions.map((a) => [a.key, a.on])));
  };
  const load = () => sendRequest({ url: '/kohda-connect/actions' }).then((next) => { show(next); setError(''); }, (e) => setError(apiError(e).message));
  useEffect(() => { void load(); }, []);

  const groups = useMemo(() => {
    const words = find.trim().toLowerCase();
    const out = new Map();
    for (const a of data?.actions ?? []) {
      if (words && !`${a.skill} ${VERB[a.method]} ${a.key}`.toLowerCase().includes(words)) continue;
      out.set(a.skill, [...(out.get(a.skill) ?? []), a]);
    }
    return [...out];
  }, [data, find]);

  if (!data) return error ? <p className="error" role="alert">{error} <button type="button" onClick={load}>Try again</button></p> : <LoadingState />;
  if (!data.id) return <p className="page-note warn">Kohda doesn’t have the Hub’s skills yet. Press Refresh skills.</p>;

  const changed = Object.fromEntries(data.actions.filter((a) => switches[a.key] !== a.on).map((a) => [a.key, switches[a.key]]));
  const dirty = Object.keys(changed).length > 0 || deletes !== data.allowDeletes;
  const allowDeletes = (on) => {
    setDeletes(on);
    // Deletes follow this switch; an action the Hub blocks is only ever switched on by hand.
    setSwitches((now) => ({ ...now, ...Object.fromEntries(data.actions.filter(risky).map((a) => [a.key, on && !a.blocked])) }));
  };
  const save = async (approve) => {
    setBusy(true); setError(''); setNote('');
    try {
      show(await sendRequest({ url: '/kohda-connect/actions', method: 'PUT', timeout: 60_000, data: { id: data.id, switches: changed, allowDeletes: deletes, approve } }));
      setNote(approve ? 'Approved. Kohda uses these from the next question.' : 'Saved.');
      onSaved?.();
    } catch (e) {
      const problem = apiError(e);
      if (problem.status === 409) await load(); // newer skills came in: show those
      setError(problem.message);
    }
    setBusy(false);
  };

  return (
    <section className="kohda-actions" aria-label="What Kohda may do">
      {!data.approved && (
        <div className="page-note warn kohda-review">
          <p>{data.first ? 'Look through what Kohda may do in the Hub, then approve it.' : 'The Hub’s skills now let Kohda do more. Until you approve this, Kohda works from the ones you approved before.'}</p>
          {data.changes.length > 0 && <ul>{data.changes.map((c) => <li key={c}>{c}</li>)}</ul>}
        </div>
      )}
      <div className="kohda-actions-bar">
        <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find an action" aria-label="Find an action" />
        <label className="check-label"><input type="checkbox" checked={deletes} disabled={busy} onChange={(e) => allowDeletes(e.target.checked)} /> Allow deletes</label>
      </div>
      <div className="kohda-groups">
        {groups.map(([skill, list]) => (
          <details key={skill} open={find.trim() ? true : undefined}>
            <summary>{skill}<span className="muted">{list.filter((a) => switches[a.key]).length} of {list.length} on</span></summary>
            <ul>
              {list.map((a) => (
                <li key={a.key}>
                  <label className="check-label">
                    <input type="checkbox" checked={!!switches[a.key]} disabled={busy || (risky(a) && !deletes)}
                      onChange={(e) => setSwitches((now) => ({ ...now, [a.key]: e.target.checked }))} />
                    <span>{VERB[a.method] ?? a.method} <code>{a.path}</code>
                      {(a.roles.length > 0 || a.blocked) && <span className="field-hint">{[a.roles.length > 0 && 'Only for ' + a.roles.join(', '), a.blocked && 'Blocked by the Hub'].filter(Boolean).join(' · ')}</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        ))}
        {!groups.length && <p className="muted">No action matches.</p>}
      </div>
      <div className="slack-actions">
        {!data.approved && <button type="button" className="primary" disabled={busy} onClick={() => save(true)}>{busy ? <Spinner /> : <Check size={15} aria-hidden="true" />} Approve and use</button>}
        <button type="button" className={data.approved ? 'primary' : undefined} disabled={busy || !dirty} onClick={() => save(false)}>{busy && data.approved && <Spinner />} Save switches</button>
      </div>
      {note && <p className="domain-message" role="status">{note}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
