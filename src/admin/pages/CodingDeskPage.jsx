// Coding desk: describe a change, the AI codes it on its own branch, you try the preview, Approve puts it live.
import { CircleDollarSign, Eye, Plus, Rocket, TriangleAlert } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { Link, useNavigate, useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import CodingPlan from '../components/CodingPlan';
import CodingRepo from '../components/CodingRepo';
import CodingVoice from '../components/CodingVoice';
import { routes } from '../routes';
import { codingRequests, dollars, TASK_STATUS, useGetCodingTasksQuery, when } from '../services/codingApi';
import { openModal } from '../store/modalSlice';

const ACTIVE = ['working', 'checking', 'deploying'];
const views = {
  open: ['Open', (t) => t.status !== 'live' && t.status !== 'rejected'],
  live: ['Live', (t) => t.status === 'live'],
  rejected: ['Rejected', (t) => t.status === 'rejected'],
  all: ['All', () => true],
};
const MAX_SHOTS = 5;

const actions = {
  create: {
    title: 'New coding task', label: 'Start the task', success: 'Task added. The AI is starting on it.', wide: true,
    describe: () => 'Say what should change, the way you’d tell a person: type it, or tap the mic and explain it out loud. Pick which code it’s for: the Hub, or one of your own GitHub repositories. Then build a plan, read it, and start the task. Nothing is changed until you approve it.',
    fields: ({ models, budget, maxBudget, hubReady }, { setReady }) => (
      <div className="management-stack">
        <CodingVoice />
        <CodingRepo hubReady={hubReady} />
        <label>Title<input name="title" required minLength={3} maxLength={120} autoFocus placeholder="Add a phone filter to New Leads" /></label>
        <label>What should change?
          <textarea name="details" required minLength={10} maxLength={10000} rows={7}
            placeholder={'On the New Leads page, add a “Has phone number” switch next to the search box. When it’s on, show only leads with a phone number.'} />
          <span className="field-hint">Name the page, what happens now and what should happen instead.</span>
        </label>
        <label>Finished when (optional)
          <textarea name="doneWhen" maxLength={3000} rows={3} placeholder={'- The switch works together with the search\n- It looks right on a phone'} />
        </label>
        <label>Screenshots (optional)
          <input name="shots" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple />
          <span className="field-hint">Up to {MAX_SHOTS} images, 4 MB each. Leave out client details.</span>
        </label>
        <div className="form-grid task-options">
          <label className="span-2">AI model
            <select name="model" defaultValue={models[0].id}>
              {models.map(({ id, name }, i) => <option value={id} key={id}>{name}{i === 0 ? ' (best)' : ' (about half the price)'}</option>)}
            </select>
          </label>
          <label className="span-2">Most it may cost, in dollars
            <input name="budget" type="number" inputMode="decimal" min="1" max={maxBudget / 100} step="0.5" defaultValue={budget / 100} required />
            <span className="field-hint">The AI stops there and asks you. Most tasks use $1 to $5.</span>
          </label>
        </div>
        <CodingPlan setReady={setReady} />
      </div>
    ),
    request: async (_target, form, element) => {
      const planSessionId = form.get('planSessionId');
      if (!planSessionId) throw new Error('Build the plan and read it first, then start the task.');
      // The screenshots were uploaded for the plan; the planning session already has them.
      const shotKeys = JSON.parse(form.get('planShotKeys') || '[]');
      if (shotKeys.length > MAX_SHOTS) throw new Error('Add up to ' + MAX_SHOTS + ' screenshots.');
      element?.setAttribute('data-started', '1'); // closing the form now must not stop the AI
      return codingRequests.create({
        title: form.get('title'), details: form.get('details'), doneWhen: form.get('doneWhen') || undefined,
        model: form.get('model'), budgetCents: Math.round(Number(form.get('budget')) * 100), shotKeys,
        plan: form.get('plan') || undefined, planSessionId, repo: form.get('repo') || undefined,
      });
    },
  },
};

export default function CodingDeskPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = useGetCodingTasksQuery(undefined, { pollingInterval: 20_000, skipPollingIfUnfocused: true });
  const view = views[params.get('view')] ? params.get('view') : 'open';
  // The AI settings are enough for tasks in admins' own repos; the Hub also needs its GitHub tokens.
  const ready = query.data && !(query.data.missingForOwn ?? query.data.missing).length;
  const hubReady = Boolean(query.data && !query.data.missing.length);

  return (
    <>
      <ManagementList title="Coding desk" label="coding tasks" query={query}
        description="Describe a change to the Hub, or to one of your own GitHub repositories. The AI codes it; for the Hub you try it on a preview with test data and Approve puts it live, for your repo you read its pull request and Approve merges it."
        primaryAction={(
          <button type="button" className="primary" disabled={!ready}
            onClick={() => dispatch(openModal({ scope: 'coding', action: 'create', hubReady, models: query.data.models, budget: query.data.defaultBudgetCents, maxBudget: query.data.maxBudgetCents }))}>
            <Plus size={16} aria-hidden="true" />New task
          </button>
        )}
        summary={({ tasks }) => (
          <Metrics label="Coding desk" items={[
            { label: 'Ready to preview', value: tasks.filter((t) => t.status === 'ready').length, Icon: Eye },
            { label: 'Needs you', value: tasks.filter((t) => t.status === 'attention').length, Icon: TriangleAlert },
            { label: 'In progress', value: tasks.filter((t) => ACTIVE.includes(t.status)).length, Icon: Rocket },
            { label: 'AI cost', value: dollars(tasks.reduce((sum, t) => sum + t.spentCents, 0)), Icon: CircleDollarSign, hint: 'All tasks shown' },
          ]} />
        )}>
        {({ tasks, missing }) => (
          <>
            {missing.length > 0 && <p className="page-note warn">The Coding desk isn’t fully set up for the Hub yet. Missing on the backend: {missing.join(', ')}.</p>}
            <div className="toolbar">
              <Segmented label="Coding tasks" value={view} onChange={(next) => setParams(next === 'open' ? {} : { view: next }, { replace: true })}
                options={Object.entries(views).map(([key, [text, test]]) => [key, text, tasks.filter(test).length])} />
            </div>
            <DataTable label="Coding tasks" rows={tasks.filter(views[view][1])} rowLabel={(t) => t.title}
              empty={view === 'open' ? 'No open tasks. Press “New task” to add one.' : 'Nothing here yet.'}
              columns={[
                { header: 'Task', className: 'wide', cell: (t) => <Cell main={<Link to={routes.coding + '/' + t.id}>#{t.number} {t.title}</Link>} sub={t.repo ? [t.repo, t.note].filter(Boolean).join(' · ') : t.note} /> },
                { header: 'Status', cell: (t) => <Badge tone={TASK_STATUS[t.status][1]}>{t.repo && t.status === 'live' ? 'Merged' : TASK_STATUS[t.status][0]}</Badge> },
                { header: 'AI cost', align: 'end', cell: (t) => <Cell main={dollars(t.spentCents)} sub={'of ' + dollars(t.budgetCents)} /> },
                { header: 'Added', className: 'nowrap', cell: (t) => <Cell main={when(t.createdAt)} sub={t.createdBy} /> },
              ]} />
          </>
        )}
      </ManagementList>
      <ManagementDialog scope="coding" tag="CodingTasks" actions={actions} onComplete={(_target, task) => navigate(routes.coding + '/' + task.id)} />
    </>
  );
}
