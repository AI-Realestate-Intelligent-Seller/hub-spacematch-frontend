import { Ban, Check, CircleDollarSign, Clapperboard, Coins, RotateCcw, X } from 'lucide-react';
import { Fragment } from 'react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetReelLedgerQuery, useGetReelQueueQuery } from '../services/billingApi';
import { reelRequests } from '../services/billingRequests';
import { openModal } from '../store/modalSlice';
import { moneyCents } from '../utils/money';
import { formatLastSignIn } from '../utils/users';

const scope = 'reelStudio';
const waitingPay = ['awaiting_payment', 'revision_payment'];
const finished = ['delivered', 'done'];
const closed = ['failed', 'cancelled', ...finished, 'payment_sent', ...waitingPay];
const views = {
  payments: ['Payments to check', (o) => o.status === 'payment_sent'],
  unpaid: ['Waiting for payment', (o) => waitingPay.includes(o.status)],
  working: ['In progress', (o) => !closed.includes(o.status)],
  failed: ['Failed', (o) => o.status === 'failed'],
  delivered: ['Delivered', (o) => finished.includes(o.status)],
  all: ['All', () => true],
};
const tone = (o) => o.status === 'payment_sent' ? 'warn' : o.status === 'failed' ? 'bad' : finished.includes(o.status) ? 'ok'
  : o.status === 'cancelled' || waitingPay.includes(o.status) ? 'neutral' : 'info';
const name = (o) => o.title || o.tierName + ' reel';
const act = (id, data) => ({ url: reelRequests.action(id), method: 'POST', data });

const actions = {
  received: {
    title: 'Confirm the Zelle arrived?', label: 'Payment received', success: 'Payment confirmed. The reel is in line to render.',
    describe: ({ payment }) => 'Memo ' + payment.code + ', ' + moneyCents(payment.amount) + (payment.kind === 'revision' ? ' (revision).' : '.') + ' The reel starts rendering.',
    request: ({ id, payment }) => act(id, { action: 'confirm', code: payment.code, received: true }),
  },
  notFound: {
    title: 'Zelle not found', label: 'Tell the agent', danger: true, success: 'The agent was told the payment wasn’t found.',
    describe: ({ payment }) => 'Memo ' + payment.code + ' goes back to “waiting for payment” and the agent is emailed to check their transfer.',
    request: ({ id, payment }) => act(id, { action: 'confirm', code: payment.code, received: false }),
  },
  retry: {
    title: 'Render this reel again?', label: 'Retry render', success: 'Reel is back in line.',
    describe: ({ title }) => title + ' goes back in line for the reel worker.',
    request: ({ id }) => act(id, { action: 'retry' }),
  },
  done: {
    title: 'Mark as done?', label: 'Mark done', success: 'Reel marked done.',
    describe: ({ title }) => title + ' is closed. The agent can no longer ask for a revision.',
    request: ({ id }) => act(id, { action: 'done' }),
  },
  cancel: {
    title: 'Cancel this reel?', label: 'Cancel reel', danger: true, success: 'Reel cancelled.',
    describe: ({ title, paid }) => title + ' stops now and its waiting render is removed.' + (paid ? ' It was paid for: arrange the refund.' : ''),
    request: ({ id }) => act(id, { action: 'cancel' }),
  },
};

function Ledger() {
  const { data, error } = useGetReelLedgerQuery();
  if (error) return <div className="request-state empty-state">Couldn’t load the ledger.</div>;
  if (!data) return <div className="request-state empty-state">Loading the ledger…</div>;
  return (
    <DataTable label="Reel Studio ledger" rows={data.orders} rowKey={(o) => o._id} empty="No paid reels yet."
      columns={[
        { header: 'Agent', cell: (o) => <Cell main={o.agentName} sub={formatLastSignIn(o.createdAt)} /> },
        { header: 'Package', cell: (o) => <Cell main={o.tierName} sub={[o.free && 'Free', o.testOrder && 'Test', o.revisionCount && o.revisionCount + ' revisions'].filter(Boolean).join(' · ')} /> },
        { header: 'Paid', align: 'end', cell: (o) => moneyCents(o.paid) },
        { header: 'AI cost', align: 'end', cell: (o) => o.costCredits ? <Cell main={moneyCents(o.costUsd)} sub={o.costCredits.toLocaleString() + ' credits'} /> : '-' },
        { header: 'Margin', align: 'end', cell: (o) => moneyCents(o.paid - o.costUsd) },
      ]} />
  );
}

export default function ReelStudioPage() {
  const dispatch = useDispatch();
  const query = useGetReelQueueQuery(undefined, { pollingInterval: 30000 });
  const ledger = useGetReelLedgerQuery().data;
  const [params, setParams] = useSearchParams();
  const view = params.get('view') || 'payments';
  const open = (action, o, close, extra = {}) => {
    close();
    dispatch(openModal({ scope, action, id: o._id, title: name(o), paid: o.paid > 0, ...extra }));
  };

  return (
    <>
      <ManagementList title="Reel Studio" description="Confirm reel payments, retry failed renders and see what reels earned." label="reel orders" query={query}
        summary={({ orders }) => (
          <Metrics label="Reel Studio totals" items={[
            { label: 'Payments to check', value: orders.filter((o) => o.status === 'payment_sent').length, Icon: CircleDollarSign, hint: ledger ? moneyCents(ledger.totals.owedToConfirm) + ' to confirm' : undefined },
            { label: 'In progress', value: orders.filter(views.working[1]).length, Icon: Clapperboard, hint: orders.filter(views.failed[1]).length + ' failed' },
            ...(ledger ? [
              { label: 'Revenue', value: moneyCents(ledger.totals.revenue), Icon: Coins },
              { label: 'AI cost', value: moneyCents(ledger.totals.cost), Icon: Coins, hint: moneyCents(ledger.totals.revenue - ledger.totals.cost) + ' margin' },
            ] : []),
          ]} />
        )}>
        {({ orders, canConfirm }) => {
          const rows = view === 'ledger' ? [] : orders.filter((views[view] || views.all)[1]);
          return (
            <>
              {!canConfirm && <p className="page-note warn">Only payment confirmers (REEL_ZELLE_CONFIRMERS on the server) can confirm Zelle payments.</p>}
              <div className="toolbar">
                <Segmented label="Reel views" value={view} onChange={(next) => setParams({ view: next }, { replace: true })}
                  options={[...Object.entries(views).map(([key, [label, test]]) => [key, label, orders.filter(test).length]), ['ledger', 'Ledger']]} />
              </div>
              {view === 'ledger' ? <Ledger /> : (
                <DataTable label="Reel orders" rows={rows} rowKey={(o) => o._id} rowLabel={name}
                  empty={view === 'payments' ? 'No reel payments to check.' : 'No reels here.'}
                  actions={(o) => {
                    const sent = o.payments.filter((p) => p.status === 'sent');
                    const canPay = canConfirm || sent.some((p) => p.test);
                    const canCancel = !finished.includes(o.status) && o.status !== 'cancelled';
                    if (!(canPay && sent.length) && o.status !== 'failed' && o.status !== 'delivered' && !canCancel) return null;
                    return (close) => (
                      <>
                        {canPay && sent.map((payment) => (
                          <Fragment key={payment.code}>
                            <button type="button" onClick={() => open('received', o, close, { payment })}><Check size={16} /> Received {payment.code}</button>
                            <button type="button" onClick={() => open('notFound', o, close, { payment })}><X size={16} /> Not found…</button>
                          </Fragment>
                        ))}
                        {o.status === 'failed' && <button type="button" onClick={() => open('retry', o, close)}><RotateCcw size={16} /> Retry render</button>}
                        {o.status === 'delivered' && <button type="button" onClick={() => open('done', o, close)}><Check size={16} /> Mark done</button>}
                        {canCancel && <><hr /><button className="danger-text" type="button" onClick={() => open('cancel', o, close)}><Ban size={16} /> Cancel reel…</button></>}
                      </>
                    );
                  }}
                  columns={[
                    { header: 'Reel', className: 'wide', cell: (o) => <Cell main={name(o)} sub={formatLastSignIn(o.createdAt) + (o.version > 1 ? ' · v' + o.version : '')} /> },
                    { header: 'Agent', cell: (o) => o.agentName },
                    { header: 'Package', cell: (o) => <Cell main={o.tierName} sub={[o.free && 'Free', o.testOrder && 'Test', o.revisionCount && o.revisionCount + ' revisions'].filter(Boolean).join(' · ')} /> },
                    { header: 'Status', cell: (o) => <Cell main={<Badge tone={tone(o)}>{o.statusLabel}</Badge>} sub={o.statusNote} /> },
                    { header: 'Payment', cell: (o) => o.payments.length
                      ? o.payments.map((p) => <Cell key={p.code} main={moneyCents(p.amount) + (p.test ? ' (test)' : '')} sub={'memo ' + p.code + (p.kind === 'revision' ? ' · revision' : '')} />)
                      : o.paid ? moneyCents(o.paid) + ' paid' : <span className="muted">-</span> },
                  ]} />
              )}
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag="Reels" actions={actions} />
    </>
  );
}
