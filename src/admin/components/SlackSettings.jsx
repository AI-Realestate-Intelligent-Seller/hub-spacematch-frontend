// Admin Settings › Slack: "Add to Slack" connects a workspace (Slack's own Allow page, no tokens to copy);
// connected workspaces can be welcomed again or disconnected. API: /slack-connect (backend slack.workspaces.ts).
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { MessageSquare, Plus, Send, Unplug } from 'lucide-react';
import LoadingState, { Spinner } from './common/LoadingState';
import { apiError, sendRequest } from '../services/api';

export const RESULT = {
  connected: (p) => `Connected to ${p.get('team') || 'the workspace'}. ${Number(p.get('welcomed') || 0) === 1 ? '1 person' : `${p.get('welcomed') || 0} people`} with a Hub account got a welcome message.`,
  cancelled: () => 'Slack wasn’t connected: Allow was not pressed.',
  expired: () => 'That took too long or was started by someone else. Press Add to Slack again.',
  error: () => 'Slack couldn’t be connected. Try again; if it keeps failing, check the Slack app’s settings.',
};
const when = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '');

/** `base`: where this list's welcome and disconnect go (KohdaSlack.jsx has its own). */
export function Workspace({ w, onChanged, base = '/slack-connect/workspaces' }) {
  const [busy, setBusy] = useState(null);
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState('');
  const act = async (kind) => {
    setBusy(kind); setNote('');
    try {
      if (kind === 'welcome') {
        const r = await sendRequest({ url: `${base}/${w.teamId}/welcome`, method: 'POST', timeout: 120_000 });
        setNote(r.matched == null ? `Sent to ${r.sent} ${r.sent === 1 ? 'person' : 'people'}.` : `Sent to ${r.sent} of ${r.matched} people with a Hub account.`);
      } else {
        await sendRequest({ url: `${base}/${w.teamId}`, method: 'DELETE' });
        onChanged();
      }
    } catch (error) {
      setNote(apiError(error).message);
    } finally {
      setBusy(null); setSure(false);
    }
  };
  return (
    <li className="slack-workspace">
      <div>
        <strong>{w.teamName}</strong>
        <span className="muted">
          {w.byHand ? 'Connected in the server settings (SLACK_BOT_TOKEN)'
            : `Added${w.installedBy ? ` by ${w.installedBy},` : ''} ${when(w.createdAt)}${w.welcomed ? ` · welcomed ${w.welcomed}` : ''}`}
        </span>
        {note && <span className="slack-note" role="status">{note}</span>}
      </div>
      {!w.byHand && (
        <div className="slack-actions">
          <button type="button" onClick={() => act('welcome')} disabled={Boolean(busy)}>
            {busy === 'welcome' ? <Spinner /> : <Send size={15} aria-hidden="true" />} Welcome again
          </button>
          {sure ? (
            <button type="button" className="danger" onClick={() => act('remove')} disabled={Boolean(busy)}>
              {busy === 'remove' ? <Spinner /> : <Unplug size={15} aria-hidden="true" />} Yes, disconnect
            </button>
          ) : (
            <button type="button" onClick={() => setSure(true)} disabled={Boolean(busy)}><Unplug size={15} aria-hidden="true" /> Disconnect</button>
          )}
        </div>
      )}
    </li>
  );
}

export default function SlackSettings() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [result] = useState(() => {
    const kind = params.get('slack');
    return RESULT[kind] ? { ok: kind === 'connected', text: RESULT[kind](params) } : null;
  });

  const load = useCallback(() => {
    sendRequest({ url: '/slack-connect/workspaces' }).then(setData, (e) => setError(apiError(e).message));
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    // The result is shown once; the address loses ?slack=… so a reload doesn't repeat it.
    if (params.get('slack')) setParams((p) => { for (const k of ['slack', 'team', 'welcomed']) p.delete(k); return p; }, { replace: true });
  }, [params, setParams]);

  const add = async () => {
    setAdding(true); setError('');
    try {
      const { url } = await sendRequest({ url: '/slack-connect/connect' });
      window.location.assign(url);
    } catch (e) {
      setError(apiError(e).message);
      setAdding(false);
    }
  };

  return (
    <section className="panel settings-panel" id="slack" aria-labelledby="slack-heading">
      <div className="settings-heading">
        <div className="icon-tile"><MessageSquare size={22} aria-hidden="true" /></div>
        <div>
          <h2 id="slack-heading">Slack</h2>
          <p className="muted">Connect a Slack workspace to the Hub bot. People whose Slack email matches their Hub account can ask it questions, and admins can ask it for changes to the Hub.</p>
        </div>
      </div>
      {result && <p className={result.ok ? 'page-note' : 'page-note warn'} role="status">{result.text}</p>}
      {!data && !error && <LoadingState label="Loading Slack workspaces…" />}
      {data && (
        <>
          {data.workspaces.length > 0
            ? <ul className="slack-workspaces" aria-label="Connected Slack workspaces">{data.workspaces.map((w) => <Workspace key={w.teamId} w={w} onChanged={load} />)}</ul>
            : <p className="muted">No Slack workspace is connected yet.</p>}
          {data.canConnect ? (
            <div className="page-actions">
              <button type="button" className="primary" onClick={add} disabled={adding}>
                {adding ? <Spinner /> : <Plus size={16} aria-hidden="true" />} Add to Slack
              </button>
              <span className="muted">Slack asks you to pick the workspace and press Allow. Only someone allowed to add apps there can do it.</span>
            </div>
          ) : (
            <p className="page-note warn">Add to Slack isn’t set up on the server yet: it needs the Slack app’s Client ID and Client Secret (SLACK_CLIENT_ID, SLACK_CLIENT_SECRET), and this redirect URL in the app: {data.redirectUri}</p>
          )}
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
