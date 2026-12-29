// Admin › Kohda, Slack: adds Kohda's bot to a Slack workspace, where it answers the Hub's people as themselves.
// API: /kohda-connect/slack (backend modules/kohda-connect).
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Plus } from 'lucide-react';
import LoadingState, { Spinner } from './common/LoadingState';
import { RESULT, Workspace } from './SlackSettings';
import { apiError, sendRequest } from '../services/api';

const WHO = { off: 'It answers nobody while the new chat is off.', admins: 'It answers admins only, like the new chat.', everyone: 'It answers everyone on the team.' };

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
          {data.workspaces.map((w) => <Workspace key={w.teamId} w={w} base="/kohda-connect/slack" onChanged={load} />)}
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
