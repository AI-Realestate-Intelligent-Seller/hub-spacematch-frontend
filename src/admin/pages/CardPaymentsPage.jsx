import { AlertTriangle, CheckCircle2, CreditCard, Hourglass } from 'lucide-react';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementList from '../components/common/ManagementList';
import { useGetCardPaymentsQuery } from '../services/cardPaymentsApi';
import { formatLastSignIn } from '../utils/users';

const KIND = { list: 'Seller list', lob: 'Postcards', reel: 'Reel', ad: 'Ad order' };
const STATUS = { paid: ['Paid', 'ok'], problem: ['Needs a look', 'bad'], open: ['Card page open', 'info'], expired: ['Not paid', 'neutral'] };
const views = {
  all: ['All', () => true],
  paid: ['Paid', (r) => r.status === 'paid'],
  problem: ['Needs a look', (r) => r.status === 'problem'],
  open: ['Open', (r) => r.status === 'open'],
  expired: ['Not paid', (r) => r.status === 'expired'],
};
const money = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function CardPaymentsPage() {
  const query = useGetCardPaymentsQuery();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') || 'all';

  return (
    <ManagementList title="Card payments" label="card payments" query={query}
      description="“Pay by card” (Stripe) on seller lists, postcards, Reels and ad orders. A paid card settles the order like Received. Refunds are done in Stripe."
      summary={(data) => {
        const paid = data.rows.filter(views.paid[1]);
        return (
          <Metrics label="Card payment totals" items={[
            { label: 'Paid by card', value: money(paid.reduce((n, r) => n + r.total, 0)), Icon: CreditCard, hint: paid.length + ' payments' + (data.mode === 'test' ? ' (test mode)' : '') },
            { label: 'Card fees charged', value: money(paid.reduce((n, r) => n + r.fee, 0)), Icon: CheckCircle2, hint: data.feeMode === 'agent' ? 'Agents pay 3%' : 'You cover the fee' },
            { label: 'Need a look', value: data.rows.filter(views.problem[1]).length, Icon: AlertTriangle, hint: 'Charged but not started' },
            { label: 'Open card pages', value: data.rows.filter(views.open[1]).length, Icon: Hourglass },
          ]} />
        );
      }}>
      {(data) => {
        const rows = data.rows.filter(views[view][1]);
        return (
          <>
            {!data.connected && <p className="page-note warn">Pay by card is off. A payment confirmer connects Stripe in the Hub under Settings › Card payments (Stripe).</p>}
            {data.connected && data.mode === 'test' && <p className="page-note">Stripe test mode: no real money moves.</p>}
            {data.connected && !data.webhook && <p className="page-note">No Stripe webhook set (STRIPE_WEBHOOK_SECRET). Payments still confirm when the agent returns and on re-checks.</p>}
            <div className="toolbar">
              <Segmented label="Card payment views" value={view} onChange={(next) => setParams(next === 'all' ? {} : { view: next }, { replace: true })}
                options={Object.entries(views).map(([key, [text, test]]) => [key, text, data.rows.filter(test).length])} />
            </div>
            <DataTable label="Card payments" rows={rows} rowKey={(r) => r.id} rowLabel={(r) => r.code}
              empty="No card payments here."
              columns={[
                { header: 'Order', cell: (r) => <Cell main={r.code} sub={KIND[r.kind] ?? r.kind} /> },
                { header: 'Agent', cell: (r) => <Cell main={r.agentName} sub={r.agentEmail} /> },
                { header: 'For', className: 'wide', cell: (r) => <Cell main={r.label} sub={r.note || null} /> },
                { header: 'Charged', align: 'end', cell: (r) => <Cell main={money(r.total)} sub={r.fee > 0 ? 'incl. ' + money(r.fee) + ' fee' : null} /> },
                { header: 'Status', cell: (r) => <span className="report-chips"><Badge tone={STATUS[r.status]?.[1] ?? 'neutral'}>{STATUS[r.status]?.[0] ?? r.status}</Badge>{r.mode === 'test' && <Badge tone="neutral">Test</Badge>}</span> },
                { header: 'When', className: 'nowrap', cell: (r) => formatLastSignIn(r.at) },
              ]} />
          </>
        );
      }}
    </ManagementList>
  );
}
