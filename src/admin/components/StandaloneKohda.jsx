// Admin › Kohda, the first card: connects the Hub to Kohda, sends it the Hub's skills, says what Kohda may do and who
// gets its chat. Everything happens here: nobody has to open Kohda. API: /kohda-connect (backend modules/kohda-connect).
import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { ListChecks, Plug, RefreshCw, Settings, Unplug } from 'lucide-react';
import LoadingState, { Spinner } from './common/LoadingState';
import ManagementDialog from './common/ManagementDialog';
import KohdaActions from './KohdaActions';
import KohdaSlack from './KohdaSlack';
import { settingsAction } from './kohdaSettings';
import { apiError, sendRequest } from '../services/api';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn } from '../utils/users';

const AUDIENCES = [
  ['off', 'Off', 'Everyone has the older chat, and Kohda answers nobody in Slack.'],
  ['admins', 'Admins only', 'Admins get Kohda’s new chat. Everyone else has the older one.'],
  ['everyone', 'Everyone', 'The whole team gets Kohda’s new chat.'],
];

/** onChange: connected, disconnected or switched, so the page reads its numbers again. */
export default function StandaloneKohda({ onChange }) {
  const dispatch = useDispatch();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(null);
  const [sure, setSure] = useState(false);
  const [open, setOpen] = useState(null); // the actions list: null = open only when it waits for a review

  const load = useCallback(() => {
    sendRequest({ url: '/kohda-connect' }).then((next) => { setData(next); setError(''); }, (e) => setError(apiError(e).message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (kind, request, done) => {
    setBusy(kind); setError(''); setNote('');
    try {
      const answer = await sendRequest({ timeout: 60_000, ...request });
      if (kind === 'settings') dispatch(openModal({ scope: 'kohda', action: 'settings', ...answer }));
      else {
        setData(answer); setNote(done); onChange?.();
      }
    } catch (e) {
      setError(apiError(e).message);
    }
    setBusy(null); setSure(false);
  };
  const connect = () => act('connect', { url: '/kohda-connect/connect', method: 'POST' }, 'Connected. Next, look through what Kohda may do and approve it.');
  const { connection, project, skills } = data ?? {};
  const approved = project?.status === 'ready';
  const toReview = project && !approved;
  const showActions = open ?? Boolean(toReview);

  return (
    <section className="panel settings-panel" aria-labelledby="new-kohda-title">
      <div className="settings-heading">
        <Plug size={20} aria-hidden="true" />
        <div>
          <h2 id="new-kohda-title">Kohda in the Hub</h2>
          <p className="muted">The Hub sends Kohda its skills: what each area does and which actions Kohda may use. People keep their own access, and changes still ask them to Confirm.</p>
        </div>
      </div>
      {!data && !error && <LoadingState />}
      {data && !data.configured && <p className="page-note warn">Kohda isn’t ready to connect yet. Ask the person who runs the Hub’s server.</p>}
      {data?.configured && !connection && (
        <div>
          <button type="button" className="primary" disabled={Boolean(busy) || !data.canConnect} onClick={connect}>
            {busy === 'connect' ? <Spinner /> : <Plug size={16} aria-hidden="true" />} Connect Kohda
          </button>
          <p className="field-hint">{data.canConnect ? 'One click. Then you look through what Kohda may do, here on this page.' : 'Kohda isn’t ready to connect yet. Ask the person who runs the Hub’s server.'}</p>
        </div>
      )}
      {connection && (
        <>
          <ul className="slack-workspaces">
            <li className="slack-workspace">
              <div>
                <strong>{connection.workspace}</strong>
                <span className="muted">Connected by {connection.connectedBy}, {formatLastSignIn(connection.connectedAt)}</span>
                {project && <span className="muted">{project.skills} skills, {project.actions} actions on{project.packAt ? ' · sent ' + formatLastSignIn(project.packAt) : ''}</span>}
              </div>
              <div className="slack-actions">
                <button type="button" aria-expanded={showActions} onClick={() => setOpen(!showActions)}><ListChecks size={15} aria-hidden="true" /> What Kohda may do</button>
                <button type="button" disabled={Boolean(busy)} onClick={() => act('settings', { url: '/kohda-connect/chat-settings' })}>
                  {busy === 'settings' ? <Spinner /> : <Settings size={15} aria-hidden="true" />} Settings
                </button>
                <button type="button" disabled={Boolean(busy)} onClick={() => act('sync', { url: '/kohda-connect/sync', method: 'POST' }, 'Skills sent.')}>
                  {busy === 'sync' ? <Spinner /> : <RefreshCw size={15} aria-hidden="true" />} Refresh skills
                </button>
                {sure ? (
                  <button type="button" className="danger" disabled={Boolean(busy)} onClick={() => act('remove', { url: '/kohda-connect', method: 'DELETE' }, 'Disconnected. Everyone has the older chat.')}>
                    {busy === 'remove' ? <Spinner /> : <Unplug size={15} aria-hidden="true" />} Yes, disconnect
                  </button>
                ) : (
                  <button type="button" disabled={Boolean(busy)} onClick={() => setSure(true)}><Unplug size={15} aria-hidden="true" /> Disconnect</button>
                )}
              </div>
            </li>
          </ul>
          {data.problem && (
            <p className="page-note warn" role="status">{data.problem}{' '}
              {data.canConnect && <button type="button" disabled={Boolean(busy)} onClick={connect}>Connect again</button>}
            </p>
          )}
          {showActions && !data.problem && <KohdaActions key={skills?.sentAt} onSaved={() => { setOpen(true); setNote(''); load(); }} />}
          {project && !project.enabled && <p className="page-note warn">Kohda’s chat is switched off on its side, so everyone has the older chat.</p>}
          <fieldset className="kohda-audience" disabled={Boolean(busy)}>
            <legend>Who gets the new chat</legend>
            {AUDIENCES.map(([value, label, hint]) => (
              <label key={value} className="check-label">
                <input type="radio" name="kohda-audience" value={value} checked={data.audience === value}
                  onChange={() => act('audience', { url: '/kohda-connect/settings', method: 'PUT', data: { audience: value } }, 'Saved. People see it when they reload the Hub.')} />
                <span>{label}<span className="field-hint">{hint}</span></span>
              </label>
            ))}
          </fieldset>
          {!data.problem && <KohdaSlack key={project?.status + (skills?.sentAt ?? '')} approved={approved} audience={data.audience} />}
        </>
      )}
      {note && <p className="domain-message" role="status">{note}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <ManagementDialog scope="kohda" tag="KohdaActivity" actions={{ settings: settingsAction }} />
    </section>
  );
}
