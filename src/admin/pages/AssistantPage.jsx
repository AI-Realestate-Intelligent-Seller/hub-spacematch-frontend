import { AlertTriangle, CheckCircle2, CircleDollarSign, MessageSquareText } from 'lucide-react';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementList from '../components/common/ManagementList';
import StandaloneKohda from '../components/StandaloneKohda';
import { useGetKohdaActivityQuery } from '../services/assistantApi';
import { formatLastSignIn } from '../utils/users';

const STATUS = {
  pending: ['Waiting for confirm', 'info'], running: ['Running', 'info'], done: ['Done', 'ok'],
  failed: ['Failed', 'bad'], cancelled: ['Cancelled', 'neutral'], expired: ['Not confirmed', 'neutral'],
};
const views = {
  all: ['All actions', () => true],
  done: ['Done', (r) => r.status === 'done'],
  failed: ['Failed', (r) => r.status === 'failed'],
  declined: ['Not done', (r) => r.status === 'cancelled' || r.status === 'expired'],
  usage: ['Usage by person', null],
};
const money = (n) => (n == null ? '—' : '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const tokens = (n) => (n >= 1_000_000 ? (n / 1_000_000).toFixed(1) + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(n));

/** The details of a change made in the Hub. One in the person's own Gmail or the like only says that it happened. */
const details = (r) => (r.inApp ? [r.label, ...r.fields.map(([k, v]) => k + ': ' + v)].join(' · ') : 'Outside the Hub. The details are private to them.');

export default function AssistantPage() {
  const query = useGetKohdaActivityQuery(undefined, { refetchOnMountOrArgChange: true });
  const [params, setParams] = useSearchParams();
  const view = Object.hasOwn(views, params.get('view') ?? '') ? params.get('view') : 'all';

  return (
    <ManagementList title="Kohda" label="Kohda’s activity" query={query}
      description="Kohda answers from the Hub and can make changes in it. It only acts after the person presses Confirm, with that person’s own access."
      intro={<StandaloneKohda onChange={query.refetch} />}
      summary={({ usage, rows }) => usage && (
        <Metrics label="Kohda, last 30 days" items={[
          { label: 'Questions asked', value: usage.totals.questions, Icon: MessageSquareText, hint: 'Last 30 days' },
          { label: 'Actions run', value: usage.totals.actionsRun, Icon: CheckCircle2, hint: 'Last 30 days' },
          { label: 'Failed actions', value: rows.filter(views.failed[1]).length, Icon: AlertTriangle, hint: 'In the list below' },
          { label: 'Estimated cost', value: money(usage.totals.cost), Icon: CircleDollarSign, hint: usage.model },
        ]} />
      )}>
      {({ connected, usage, rows }) => (connected ? (
        <>
          {!usage.enabled && <p className="page-note warn">Kohda can’t answer right now: its server setup isn’t finished. Ask the person who runs the Hub’s server.</p>}
          <div className="toolbar">
            <Segmented label="Kohda views" value={view} onChange={(next) => setParams(next === 'all' ? {} : { view: next }, { replace: true })}
              options={Object.entries(views).map(([key, [text, test]]) => [key, text, test ? rows.filter(test).length : usage.people.length])} />
          </div>
          {view === 'usage' ? (
            <DataTable label="Kohda usage by person" rows={usage.people} rowKey={(r) => r.email} rowLabel={(r) => r.name}
              empty="Nobody has asked Kohda anything in the last 30 days."
              columns={[
                { header: 'Person', cell: (r) => <Cell main={r.name} sub={r.email} /> },
                { header: 'Questions', align: 'end', cell: (r) => r.questions },
                { header: 'Tokens in / out', align: 'end', cell: (r) => <Cell main={tokens(r.input + r.cacheRead + r.cacheWrite) + ' / ' + tokens(r.output)} sub={r.cacheRead ? tokens(r.cacheRead) + ' from cache' : null} /> },
                { header: 'Web searches', align: 'end', cell: (r) => r.searches },
                { header: 'Est. cost', align: 'end', cell: (r) => money(r.cost) },
              ]} />
          ) : (
            <DataTable label="Kohda actions" rows={rows.filter(views[view][1])} rowKey={(r) => r.id} rowLabel={(r) => r.summary}
              empty="No actions here yet."
              columns={[
                { header: 'Person', cell: (r) => <Cell main={r.userName} sub={r.userEmail} /> },
                { header: 'Action', className: 'wide', cell: (r) => <Cell main={r.summary} sub={details(r)} /> },
                { header: 'Status', cell: (r) => <Badge tone={STATUS[r.status]?.[1] ?? 'neutral'}>{STATUS[r.status]?.[0] ?? r.status}</Badge> },
                { header: 'Result', className: 'wide', cell: (r) => (r.result ? <Cell main={r.result} /> : '—') },
                { header: 'When', className: 'nowrap', cell: (r) => <Cell main={formatLastSignIn(r.createdAt)} sub={r.decidedAt ? 'Decided ' + formatLastSignIn(r.decidedAt) : null} /> },
              ]} />
          )}
        </>
      ) : <p className="muted kohda-empty">Connect Kohda above. What people ask it to do then shows here.</p>)}
    </ManagementList>
  );
}
