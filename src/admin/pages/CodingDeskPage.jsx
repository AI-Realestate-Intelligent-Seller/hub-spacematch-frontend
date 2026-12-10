// Coding desk: describe a change, the AI codes it on its own branch, you try the preview, Approve puts it live.
import { CircleDollarSign, Eye, Plus, Rocket, TriangleAlert } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { Link, useNavigate, useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { routes } from '../routes';
import { sendRequest } from '../services/api';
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
const MAX_SHOT_BYTES = 4 * 1024 * 1024;

const actions = {
  create: {
    title: 'New coding task', label: 'Start the task', success: 'Task added. The AI is starting on it.', wide: true,
    describe: () => 'Say what should change, the way you’d tell a person. Nothing reaches the live site until you approve it.',
    fields: ({ models, budget, maxBudget }) => (
      <div className="management-stack">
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
      </div>
    ),
    request: async (_target, form) => {
      const files = form.getAll('shots').filter((f) => f.size);
      if (files.length > MAX_SHOTS) throw new Error('Add up to ' + MAX_SHOTS + ' screenshots.');
      if (files.some((f) => f.size > MAX_SHOT_BYTES)) throw new Error('Each screenshot can be 4 MB at most.');
      const shotKeys = [];
      for (const file of files) shotKeys.push((await sendRequest(codingRequests.shot(file))).key);
      return codingRequests.create({
        title: form.get('title'), details: form.get('details'), doneWhen: form.get('doneWhen') || undefined,
        model: form.get('model'), budgetCents: Math.round(Number(form.get('budget')) * 100), shotKeys,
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
  const ready = query.data && !query.data.missing.length;

  return (
    <>
      <ManagementList title="Coding desk" label="coding tasks" query={query}
        description="Describe a change to the Hub. The AI codes it, you try it on a preview with test data, and Approve puts it on the live site."
        primaryAction={(
          <button type="button" className="primary" disabled={!ready}
            onClick={() => dispatch(openModal({ scope: 'coding', action: 'create', models: query.data.models, budget: query.data.defaultBudgetCents, maxBudget: query.data.maxBudgetCents }))}>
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
            {missing.length > 0 && <p className="page-note warn">The Coding desk isn’t set up yet. Missing on the backend: {missing.join(', ')}.</p>}
            <div className="toolbar">
              <Segmented label="Coding tasks" value={view} onChange={(next) => setParams(next === 'open' ? {} : { view: next }, { replace: true })}
                options={Object.entries(views).map(([key, [text, test]]) => [key, text, tasks.filter(test).length])} />
            </div>
            <DataTable label="Coding tasks" rows={tasks.filter(views[view][1])} rowLabel={(t) => t.title}
              empty={view === 'open' ? 'No open tasks. Press “New task” to add one.' : 'Nothing here yet.'}
              columns={[
                { header: 'Task', className: 'wide', cell: (t) => <Cell main={<Link to={routes.coding + '/' + t.id}>#{t.number} {t.title}</Link>} sub={t.note} /> },
                { header: 'Status', cell: (t) => <Badge tone={TASK_STATUS[t.status][1]}>{TASK_STATUS[t.status][0]}</Badge> },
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
