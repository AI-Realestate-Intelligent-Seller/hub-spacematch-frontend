// One coding task: where it is, what the AI did, the preview (or, in an admin's own GitHub repo, the pull request), and
// Approve / Ask for changes / Reject.
import { PlanText } from '../components/CodingPlan';
import { ArrowLeft, Check, ExternalLink, MessageSquareText, RotateCw, Wallet, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useParams, useSearchParams } from 'react-router';
import { Badge } from '../components/common/DataTable';
import LoadingState, { Spinner } from '../components/common/LoadingState';
import ManagementDialog from '../components/common/ManagementDialog';
import RequestState from '../components/common/RequestState';
import { routes } from '../routes';
import { codingRequests, dollars, TASK_STATUS, useGetCodingTaskQuery, when } from '../services/codingApi';
import { openModal } from '../store/modalSlice';
import { webLink } from '../utils/links';
import { apiError, sendRequest } from '../services/api';

const BUSY = ['working', 'checking', 'deploying'];
const REPOS = { frontend: 'Website', backend: 'API', kohda: 'Kohda', own: 'Repository' };
/** Kohda runs on Render: no preview, only its checks (and it has a part only when the task changed it). */
const PREVIEWED = ['frontend', 'backend'];
const CHECK = { waiting: ['Running', 'info'], passed: ['Passed', 'ok'], failed: ['Failed', 'bad'] };
const BUILD = { waiting: ['Building', 'info'], passed: ['Ready', 'ok'], failed: ['Failed', 'bad'] };
const LIVE = { waiting: ['Going live', 'info'], passed: ['Live', 'ok'], failed: ['Failed', 'bad'] };
const RETRY = {
  start: 'Try again', stopped: 'Let it continue', empty: 'Try again', checks: 'Ask the AI to fix it', preview: 'Ask the AI to fix it', conflict: 'Update with the live code',
  github: 'Try again', merge: 'Try approving again',
};
const changedRepos = (task) => Object.keys(REPOS).filter((r) => task.repos[r]?.files.length);
const canRetry = (task) => task.status === 'attention' && RETRY[task.problem] &&
  (!['checks', 'preview'].includes(task.problem) || Object.values(task.repos).some((r) => r[task.problem]?.state === 'failed'));

const actions = {
  approve: {
    title: 'Approve?', label: 'Approve', success: 'Approved.',
    describe: ({ task }) => (task.targetRepo
      ? 'The pull request for “' + task.title + '” will be merged into ' + (task.targetBranch ?? 'main') + ' of ' + task.targetRepo + '.'
      : '“' + task.title + '” will be merged and everyone will get it on the live site in a few minutes.'),
    fields: ({ task }) => task.targetRepo ? (
      <div className="management-stack">
        {task.cautions.map((text) => <p className="page-note warn" key={text}>{text}</p>)}
        <label className="check-label"><input type="checkbox" required /> I’ve read the pull request</label>
      </div>
    ) : (
      <div className="management-stack">
        {task.cautions.map((text) => <p className="page-note warn" key={text}>{text}</p>)}
        {task.databaseChange ? (
          <p className="page-note">This task adds to the database (for example a new table). Approving adds it to the live database too, then puts the code live.</p>
        ) : null}
        <label className="check-label"><input type="checkbox" required /> I’ve tried it on the preview</label>
      </div>
    ),
    request: ({ task }) => codingRequests.act(task.id, 'approve', {
      heads: Object.fromEntries(changedRepos(task).map((r) => [r, task.repos[r].head])),
    }),
  },
  changes: {
    title: 'Ask for changes', label: 'Send to the AI', success: 'Sent. The AI is working on it.',
    describe: ({ task }) => 'The AI keeps what it did and changes only this. ' + (task.targetRepo ? 'The pull request is updated afterwards.' : 'You get a new preview afterwards.'),
    fields: () => <label>What should be different?<textarea name="text" required minLength={3} maxLength={5000} rows={6} autoFocus /></label>,
    request: ({ task }, form) => codingRequests.act(task.id, 'changes', { text: form.get('text') }),
  },
  retry: {
    title: 'Let the AI try again?', label: 'Yes, go ahead', success: 'The AI is working on it.',
    describe: ({ task }) => 'It uses what’s left of this task’s budget (' + dollars(Math.max(0, task.budgetCents - task.spentCents)) + ').',
    request: ({ task }) => codingRequests.act(task.id, 'retry'),
  },
  budget: {
    title: 'Raise the budget', label: 'Save budget', success: 'Budget raised.',
    describe: ({ task }) => dollars(task.spentCents) + ' of ' + dollars(task.budgetCents) + ' is used. If the AI stopped because of this, it continues by itself.',
    fields: ({ task }) => (
      <label>New budget for this task, in dollars
        <input name="budget" type="number" inputMode="decimal" min={task.budgetCents / 100 + 0.5} max="25" step="0.5" defaultValue={Math.min(25, task.budgetCents / 100 + 5)} required autoFocus />
      </label>
    ),
    request: ({ task }, form) => codingRequests.act(task.id, 'budget', { budgetCents: Math.round(Number(form.get('budget')) * 100) }),
  },
  reject: {
    title: 'Reject this task?', label: 'Reject task', danger: true, success: 'Task rejected. Nothing was merged.',
    describe: ({ task }) => (task.targetRepo
      ? 'The AI stops, its pull request in ' + task.targetRepo + ' is closed and its branch removed. Nothing is merged. This can’t be undone.'
      : 'The AI stops and its code for “' + task.title + '” is thrown away' +
        (task.databaseChange ? ', and what it added to the preview’s test database is removed' : '') + '. The live site isn’t affected. This can’t be undone.'),
    request: ({ task }) => codingRequests.act(task.id, 'reject'),
  },
};

function Result({ label, check, names }) {
  const [text, tone] = names[check?.state ?? 'waiting'];
  const url = webLink(check?.url);
  return (
    <li><span>{label}</span><span>
      {url && check.state !== 'waiting' && <a href={url} target="_blank" rel="noreferrer">Details</a>} <Badge tone={tone}>{text}</Badge>
    </span></li>
  );
}

/** Where to land on the preview: the admin panel when the change is there, else the Hub's home. */
const landing = (task) => ((task.repos.frontend?.files ?? []).some((f) => f.path.startsWith('src/admin/')) ? '/admin-panel' : '/');

/**
 * Opens the preview signed in, in one click: the API makes a 5-minute link that gets past Vercel's login and signs this
 * admin in on the preview's test database. The tab opens first (a tab opened after waiting is blocked as a pop-up).
 */
function OpenPreview({ task, url }) {
  const [state, setState] = useState({ busy: false, note: null });
  const go = async () => {
    const tab = window.open('about:blank', '_blank');
    setState({ busy: true, note: null });
    try {
      const link = await sendRequest(codingRequests.act(task.id, 'preview-link', { to: landing(task) }));
      if (tab) { tab.opener = null; tab.location.href = link.url; } else window.location.assign(link.url);
      setState({ busy: false, note: link.vercelLogin ? 'Vercel may still ask you to log in: set CODING_PREVIEW_BYPASS on the backend to skip that.' : null });
    } catch (error) {
      // Not set up for one-click yet: the plain preview, with the reason.
      if (tab) { tab.opener = null; tab.location.href = url; } else window.open(url, '_blank', 'noreferrer');
      setState({ busy: false, note: apiError(error).message });
    }
  };
  return (
    <>
      <button type="button" className={task.status === 'ready' ? 'primary' : undefined} onClick={go} disabled={state.busy}>
        {state.busy ? <Spinner /> : <ExternalLink size={16} aria-hidden="true" />}Open preview
      </button>
      {state.note && <p className="field-hint" role="status">{state.note}</p>}
    </>
  );
}

/**
 * ?preview=1 (Kohda's and Slack's "Open preview" buttons): goes straight on to the signed-in preview in this tab, once.
 * The link is made here, at click time, so no 5-minute link or bypass secret sits in a chat.
 */
function AutoPreview({ task }) {
  const [params, setParams] = useSearchParams();
  const [note, setNote] = useState(null);
  const started = useRef(false);
  const wanted = params.get('preview') === '1';
  useEffect(() => {
    if (!wanted || started.current) return;
    started.current = true;
    const drop = () => setParams((p) => { p.delete('preview'); return p; }, { replace: true });
    if (!webLink(task.previewUrl) || task.status === 'working') {
      setNote('There’s no preview to open yet: it appears here once the AI has built it.');
      drop();
      return;
    }
    sendRequest(codingRequests.act(task.id, 'preview-link', { to: landing(task) }))
      .then((link) => window.location.replace(link.url))
      .catch((error) => { setNote(apiError(error).message); drop(); });
  }, [wanted, task, setParams]);
  if (note) return <div className="refresh-error" role="status">{note}</div>;
  return wanted ? <p className="muted" role="status"><Spinner /> Opening the preview, signed in…</p> : null;
}

function Actions({ task }) {
  const dispatch = useDispatch();
  const open = (action) => dispatch(openModal({ scope: 'coding-task', action, task }));
  const merged = Object.values(task.repos).some((r) => r.merged);
  const closed = ['live', 'deploying', 'rejected'].includes(task.status) || task.problem === 'deploy';
  if (closed) return null;
  const preview = webLink(task.previewUrl);
  const pull = webLink(task.pullUrl);
  return (
    <div className="task-actions">
      {preview && task.status !== 'working' && (
        <OpenPreview task={task} url={preview} />
      )}
      {pull && task.status !== 'working' && (
        <a className="button primary" href={pull} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />Open pull request</a>
      )}
      {task.status === 'ready' && <button type="button" onClick={() => open('approve')}><Check size={16} aria-hidden="true" />Approve</button>}
      {canRetry(task) && <button type="button" className="primary" onClick={() => open('retry')}><RotateCw size={16} aria-hidden="true" />{RETRY[task.problem]}</button>}
      {task.status !== 'working' && task.problem !== 'budget' && !merged && <button type="button" onClick={() => open('changes')}><MessageSquareText size={16} aria-hidden="true" />Ask for changes</button>}
      {(task.problem === 'budget' || task.spentCents > task.budgetCents * 0.7) && <button type="button" className={task.problem === 'budget' ? 'primary' : undefined} onClick={() => open('budget')}><Wallet size={16} aria-hidden="true" />Raise budget</button>}
      {!merged && <button type="button" className="danger-text" onClick={() => open('reject')}><X size={16} aria-hidden="true" />Reject</button>}
    </div>
  );
}

function Task({ task }) {
  const [name, tone] = task.targetRepo && task.status === 'live' ? ['Merged', 'ok'] : TASK_STATUS[task.status];
  const repos = Object.keys(REPOS).filter((r) => task.repos[r]);
  const changed = changedRepos(task);
  return (
    <>
      <section className="panel task-state" aria-label="Status">
        <div aria-live="polite">
          <Badge tone={tone}>{name}</Badge>
          <p>{task.note || (task.status === 'working' ? 'You can close this page. You’ll get a notification when it’s ready.' : null)}</p>
        </div>
        <Actions task={task} />
        {task.status === 'ready' && !task.targetRepo && <p className="field-hint">The preview is a separate copy with test data. Open preview signs you in there as yourself, with no password.</p>}
        {task.status === 'ready' && task.targetRepo && <p className="field-hint">There’s no preview for your own repositories: read the changes on the pull request. Approve merges it into {task.targetBranch ?? 'main'}.</p>}
      </section>
      <div className="task-layout">
        <div className="task-column">
          {task.summary && <section className="panel task-card"><h2>What the AI did</h2><p className="task-text">{task.summary}</p></section>}
          <section className="panel task-card">
            <h2>What was asked</h2>
            <p className="task-text">{task.details}</p>
            {task.doneWhen && <><h3>Finished when</h3><p className="task-text">{task.doneWhen}</p></>}
            {task.plan && <details className="task-files"><summary>The plan you approved</summary><PlanText text={task.plan} /></details>}
            {task.requests.map((r) => <div key={r.at}><h3>Change asked by {r.by}, {when(r.at)}</h3><p className="task-text">{r.text}</p></div>)}
            {task.shots.length > 0 && <div className="task-shots">{task.shots.map((src, i) => <a key={src} href={src} target="_blank" rel="noreferrer"><img src={src} alt={'Screenshot ' + (i + 1)} /></a>)}</div>}
          </section>
        </div>
        <div className="task-column">
          {repos.length > 0 && (
            <section className="panel task-card">
              <h2>{task.targetRepo ? 'Checks' : 'Checks and preview'}</h2>
              <ul className="task-list">
                {repos.map((r) => {
                  const work = task.repos[r];
                  if (r === 'own' && work.merged) return <Result key={r} label={'Merged into ' + (task.targetBranch ?? 'main')} check={{ state: 'passed' }} names={{ passed: ['Merged', 'ok'] }} />;
                  if (work.live) return <Result key={r} label={REPOS[r] + ' on the live site'} check={work.live} names={LIVE} />;
                  return [
                    work.files.length > 0 && <Result key={r + 'c'} label={REPOS[r] + ' checks'} check={work.checks} names={CHECK} />,
                    PREVIEWED.includes(r) && !Object.values(task.repos).some((x) => x.merged) && <Result key={r + 'p'} label={REPOS[r] + ' preview'} check={work.preview} names={BUILD} />,
                  ];
                })}
              </ul>
              {changed.map((r) => (
                <details className="task-files" key={r}>
                  <summary>{REPOS[r]}: {task.repos[r].files.length} {task.repos[r].files.length === 1 ? 'file' : 'files'} changed</summary>
                  <ul className="task-list">{task.repos[r].files.map((f) => <li key={f.path}><span>{f.path}</span><span className="muted">{f.status}</span></li>)}</ul>
                  {webLink(task.repos[r].pull?.url) && <a href={webLink(task.repos[r].pull.url)} target="_blank" rel="noreferrer">See the code on GitHub</a>}
                </details>
              ))}
            </section>
          )}
          <section className="panel task-card">
            <h2>Progress</h2>
            <ol className="task-list task-log">{[...task.log].reverse().map((l, i) => <li key={l.at + i}><time dateTime={l.at}>{when(l.at)}</time><span>{l.text}</span></li>)}</ol>
          </section>
        </div>
      </div>
    </>
  );
}

export default function CodingTaskPage() {
  const { id } = useParams();
  const [busy, setBusy] = useState(true);
  const { data: task, error, isFetching, refetch } = useGetCodingTaskQuery(id, { pollingInterval: busy ? 8_000 : 30_000, skipPollingIfUnfocused: true });
  const nowBusy = !task || BUSY.includes(task.status);
  if (nowBusy !== busy) setBusy(nowBusy);

  return (
    <>
      <Link className="task-back" to={routes.coding}><ArrowLeft size={15} aria-hidden="true" />All tasks</Link>
      {task ? (
        <>
          <header className="page-header">
            <div>
              <h1>#{task.number} {task.title}</h1>
              <p className="muted">{task.repoLabel ?? 'SpaceMatch Hub'} · Added by {task.createdBy}, {when(task.createdAt)} · {task.modelName} · {dollars(task.spentCents)} of {dollars(task.budgetCents)} used
                {task.approvedBy && ' · Approved by ' + task.approvedBy + ', ' + when(task.approvedAt)}</p>
            </div>
            <div className="page-actions">{isFetching && <span className="muted"><Spinner /> Updating</span>}</div>
          </header>
          {error && !isFetching && <div className="refresh-error" role="alert">Couldn’t refresh this task. Showing the last loaded state.</div>}
          <AutoPreview task={task} />
          <Task task={task} />
        </>
      ) : error && !isFetching ? <div className="panel"><RequestState error={error} onRetry={refetch} /></div> : <LoadingState label="Loading the task…" variant="cards" />}
      <ManagementDialog scope="coding-task" tag="CodingTasks" actions={actions} />
    </>
  );
}
