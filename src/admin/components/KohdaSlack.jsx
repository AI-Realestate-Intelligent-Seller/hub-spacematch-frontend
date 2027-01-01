// Admin › Kohda, Slack: adds Kohda's bot to a Slack workspace, where it answers the Hub's people as themselves.
// API: /kohda-connect/slack (backend modules/kohda-connect).
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Plus, Send, Unplug } from 'lucide-react';
import LoadingState, { Spinner } from './common/LoadingState';
import { apiError, sendRequest } from '../services/api';

const WHO = { off: 'It answers nobody while the new chat is off.', admins: 'It answers admins only, like the new chat.', everyone: 'It answers everyone on the team.' };

const RESULT = {
  connected: (p) => `Connected to ${p.get('team') || 'the workspace'}. ${Number(p.get('welcomed') || 0) === 1 ? '1 person' : `${p.get('welcomed') || 0} people`} with a Hub account got a welcome message.`,
  cancelled: () => 'Slack wasn’t connected: Allow was not pressed.',
  expired: () => 'That took too long or was started by someone else. Press Add to Slack again.',
  error: () => 'Slack couldn’t be connected. Try again; if it keeps failing, check the Slack app’s settings.',
};
const when = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '');

function Workspace({ w, onChanged }) {
  const [busy, setBusy] = useState(null);
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState('');
  const act = async (kind) => {
    setBusy(kind); setNote('');
    try {
      if (kind === 'welcome') {
        const r = await sendRequest({ url: `/kohda-connect/slack/${w.teamId}/welcome`, method: 'POST', timeout: 120_000 });
        setNote(r.matched == null ? `Sent to ${r.sent} ${r.sent === 1 ? 'person' : 'people'}.` : `Sent to ${r.sent} of ${r.matched} people with a Hub account.`);
      } else {
        await sendRequest({ url: `/kohda-connect/slack/${w.teamId}`, method: 'DELETE' });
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

export default function KohdaSlack({ approved, audience }) {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [result] = useState(() => {
    const kind = params.get('slack');
    return Object.hasOwn(RESULT, kind ?? '') ? { ok: kind === 'connected', text: RESULT[kind](params) } : null;
  });

  const load = useCallback(() => {
    sendRequest({ url: '/kohda-connect/slack' }).then((next) => { setData(next); setError(''); }, (e) => setError(apiError(e).message));
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    // Shown once: a reload doesn't repeat it.
    if (params.get('slack')) setParams((p) => { for (const k of ['slack', 'team', 'welcomed']) p.delete(k); return p; }, { replace: true });
  }, [params, setParams]);

  const add = async () => {
    setAdding(true); setError('');
    try {
      const { url } = await sendRequest({ url: '/kohda-connect/slack', method: 'POST' });
      window.location.assign(url);
    } catch (e) {
      setError(apiError(e).message);
      setAdding(false);
    }
  };

  return (
    <div id="slack" className="kohda-slack">
      <h3>Kohda in Slack</h3>
      <p className="muted">People message Kohda in Slack and get the same help as in the Hub, with their own access. Their Slack email must match their Hub account. {WHO[audience]} The morning report comes from this bot too, and admins can ask it for changes to the Hub.</p>
      {result && <p className={result.ok ? 'page-note' : 'page-note warn'} role="status">{result.text}</p>}
      {!data && !error && <LoadingState label="Loading Slack workspaces…" />}
      {data?.workspaces.length > 0 && (
        <ul className="slack-workspaces" aria-label="Slack workspaces with Kohda">
          {data.workspaces.map((w) => <Workspace key={w.teamId} w={w} onChanged={load} />)}
        </ul>
      )}
      {data && (data.canConnect && data.ready ? (
        <div className="page-actions">
          <button type="button" className="primary" onClick={add} disabled={adding}>
            {adding ? <Spinner /> : <Plus size={16} aria-hidden="true" />} Add to Slack
          </button>
          <span className="muted">Slack asks you to pick the workspace and press Allow.</span>
        </div>
      ) : (
        <p className="page-note warn">{!data.canConnect ? 'Slack isn’t ready yet. Ask the person who runs the Hub’s server.'
          : approved ? 'Kohda needs the Hub’s newest skills first. Press Refresh skills above.'
          : 'Approve what Kohda may do first. Then you can add it to Slack.'}</p>
      ))}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
