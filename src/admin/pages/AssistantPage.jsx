import { AlertTriangle, CheckCircle2, CircleDollarSign, MessageSquareText } from 'lucide-react';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementList from '../components/common/ManagementList';
import { useGetAssistantActionsQuery, useGetAssistantUsageQuery } from '../services/assistantApi';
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

export default function AssistantPage() {
  const query = useGetAssistantActionsQuery();
  const usage = useGetAssistantUsageQuery(30);
  const [params, setParams] = useSearchParams();
  const view = views[params.get('view')] ? params.get('view') : 'all';
  const u = usage.data;

  return (
    <ManagementList title="Kohda" label="Kohda actions" query={query}
      description="Everything Kohda offered to change for someone, and whether they confirmed it. Kohda only acts after the person presses Confirm, with that person's own access."
      summary={(data) => (
        <Metrics label="Kohda, last 30 days" items={[
          { label: 'Questions asked', value: u ? u.totals.questions : '…', Icon: MessageSquareText, hint: 'Last 30 days' },
          { label: 'Actions run', value: u ? u.totals.actionsRun : '…', Icon: CheckCircle2, hint: 'Confirmed by the person' },
          { label: 'Failed actions', value: data.rows.filter(views.failed[1]).length, Icon: AlertTriangle, hint: 'The Hub refused them' },
          { label: 'Estimated cost', value: u ? money(u.totals.cost) : '…', Icon: CircleDollarSign, hint: u ? u.model : null },
        ]} />
      )}>
      {(data) => (
        <>
          {u && !u.enabled && <p className="page-note warn">Kohda is off: set KOHDA_ANTHROPIC_API_KEY on the Kohda service (or ASSISTANT_ANTHROPIC_API_KEY on the backend when Kohda isn't connected).</p>}
          <div className="toolbar">
            <Segmented label="Kohda views" value={view} onChange={(next) => setParams(next === 'all' ? {} : { view: next }, { replace: true })}
              options={Object.entries(views).map(([key, [text, test]]) => [key, text, test ? data.rows.filter(test).length : u?.people.length])} />
          </div>
          {view === 'usage' ? (
            <DataTable label="Kohda usage by person" rows={u?.people ?? []} rowKey={(r) => r.email} rowLabel={(r) => r.name}
              empty={usage.isFetching ? 'Loading…' : 'Nobody has asked Kohda anything in the last 30 days.'}
              columns={[
                { header: 'Person', cell: (r) => <Cell main={r.name} sub={r.email} /> },
                { header: 'Questions', align: 'end', cell: (r) => r.questions },
                { header: 'Tokens in / out', align: 'end', cell: (r) => <Cell main={tokens(r.input + r.cacheRead + r.cacheWrite) + ' / ' + tokens(r.output)} sub={r.cacheRead ? tokens(r.cacheRead) + ' from cache' : null} /> },
                { header: 'Est. cost', align: 'end', cell: (r) => money(r.cost) },
              ]} />
          ) : (
            <DataTable label="Kohda actions" rows={data.rows.filter(views[view][1])} rowKey={(r) => r.id} rowLabel={(r) => r.label}
              empty="No actions here yet."
              columns={[
                { header: 'Person', cell: (r) => <Cell main={r.userName} sub={r.userEmail} /> },
                { header: 'Action', className: 'wide', cell: (r) => <Cell main={r.summary} sub={[r.label, ...r.fields.map(([k, v]) => k + ': ' + v)].join(' · ')} /> },
                { header: 'Status', cell: (r) => <Badge tone={STATUS[r.status]?.[1] ?? 'neutral'}>{STATUS[r.status]?.[0] ?? r.status}</Badge> },
                { header: 'Result', className: 'wide', cell: (r) => (r.result ? <Cell main={r.result.length > 160 ? r.result.slice(0, 160) + '…' : r.result} /> : '—') },
                { header: 'When', className: 'nowrap', cell: (r) => <Cell main={formatLastSignIn(r.createdAt)} sub={r.decidedAt ? 'Decided ' + formatLastSignIn(r.decidedAt) : null} /> },
              ]} />
          )}
        </>
      )}
    </ManagementList>
  );
}
