// Admin Settings › MRED MLS: an admin pastes the MLS Grid access token for the office's MRED data feed (never in a chat).
// It's checked with MLS Grid, saved locked, and shown only as its last 4 characters. Kohda then answers closed-sales
// counts and MLS-number lookups. API: /mred/admin, /mred/connect, /mred/test (backend modules/mred).
import { useCallback, useEffect, useState } from 'react';
import { Database, RefreshCw, Trash2 } from 'lucide-react';
import LoadingState, { Spinner } from './common/LoadingState';
import { apiError, sendRequest } from '../services/api';

const when = (ms) => (ms ? new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

export default function MredSettings() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [token, setToken] = useState('');
  const [replacing, setReplacing] = useState(false);
  const [busy, setBusy] = useState('');
  const [sure, setSure] = useState(false);

  const load = useCallback(() => {
    sendRequest({ url: '/mred/admin' }).then(setData, (e) => setError(apiError(e).message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (kind, request, done) => {
    setBusy(kind); setError(''); setMessage('');
    try {
      done(await sendRequest(request));
    } catch (e) {
      setError(apiError(e).message);
    } finally {
      setBusy(''); setSure(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    run('save', { url: '/mred/connect', method: 'POST', data: { token: token.trim() } }, (info) => {
      setData(info); setToken(''); setReplacing(false);
      setMessage('MRED is connected. The Hub is now loading MRED’s closed sales in the background.');
    });
  };
  const test = () => run('test', { url: '/mred/test', method: 'POST' }, (r) => {
    setData(r.info);
    if (r.ok) setMessage('MLS Grid accepted the access key.');
    else setError(r.problem);
  });
  const remove = () => run('remove', { url: '/mred/connect', method: 'DELETE' }, (info) => {
    setData(info);
    setMessage('The access key was removed. MRED lookups say MRED isn’t connected until a new key is saved.');
  });

  const showForm = data && (!data.connected || replacing);
  return (
    <section className="panel settings-panel" id="mred-mls" aria-labelledby="mred-mls-heading">
      <div className="settings-heading">
        <div className="icon-tile"><Database size={22} aria-hidden="true" /></div>
        <div>
          <h2 id="mred-mls-heading">MRED MLS</h2>
          <p className="muted">Connect the office’s MRED (connectMLS) data feed from MLS Grid. Agents can then ask Kohda how many homes they’ve sold and pull a listing’s details by MLS number. Only paste the access key here, never in a chat.</p>
        </div>
      </div>
      {!data && !error && <LoadingState label="Loading the MRED connection…" />}
      {data && !data.connected && <p className="page-note warn">MRED isn’t connected yet. Until an access key is saved, Kohda tells agents MRED isn’t connected.</p>}
      {data?.connected && (
        <>
          <div className="slack-workspace">
            <div>
              <strong>Access key {data.keyHint}</strong>
              <span className="domain-message">
                {data.source === 'env' ? 'From the server settings' : 'Saved' + (data.savedBy ? ' by ' + data.savedBy : '') + (data.savedAt ? ' on ' + when(data.savedAt) : '')}
              </span>
            </div>
            <div className="slack-actions">
              <button type="button" onClick={test} disabled={!!busy}>{busy === 'test' ? <Spinner /> : <RefreshCw size={15} aria-hidden="true" />} Test</button>
              <button type="button" onClick={() => { setReplacing(true); setMessage(''); setError(''); }} disabled={!!busy || replacing}>Replace</button>
              {sure ? (
                <button type="button" className="danger" onClick={remove} disabled={!!busy}>{busy === 'remove' ? <Spinner /> : <Trash2 size={15} aria-hidden="true" />} Yes, remove</button>
              ) : (
                <button type="button" onClick={() => setSure(true)} disabled={!!busy}><Trash2 size={15} aria-hidden="true" /> Remove</button>
              )}
            </div>
          </div>
          {data.problem && <p className="page-note warn" role="alert">{data.problem}</p>}
          <p className="muted">
            Closed sales copied: {data.sync.sales.toLocaleString('en-US')}
            {data.sync.caughtUp ? ' · up to date, refreshed every night' : ' · still loading MRED’s past sales, so counts may be low for now'}
            {data.sync.lastRunAt ? ' · last run ' + when(data.sync.lastRunAt) : ''}
          </p>
          {data.sync.lastError && <p className="page-note warn" role="alert">Last copy failed: {data.sync.lastError}</p>}
        </>
      )}
      {data && (
        <p className="muted">
          {data.agents.withId} of {data.agents.withId + data.agents.withoutId} team members have an MRED agent ID. Add the rest in Team roster › Edit profile, so their sales can be counted.
        </p>
      )}
      {showForm && (
        <form className="domain-form" onSubmit={save}>
          <label htmlFor="mred-token">{data.connected ? 'New access key' : 'MLS Grid access key'}</label>
          <p className="muted">From the MLS Grid account for the approved MRED data license. The Hub checks it with MLS Grid before saving it.</p>
          <input id="mred-token" type="password" autoComplete="off" spellCheck={false} maxLength={600} value={token} disabled={!!busy}
            onChange={(e) => { setToken(e.target.value); setError(''); }} />
          <div className="page-actions">
            <button className="primary" type="submit" disabled={!!busy || !token.trim()}>
              {busy === 'save' && <Spinner />}{busy === 'save' ? 'Checking…' : 'Save access key'}
            </button>
            {replacing && <button type="button" onClick={() => { setReplacing(false); setToken(''); }} disabled={!!busy}>Cancel</button>}
          </div>
        </form>
      )}
      {message && <p className="domain-message" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
