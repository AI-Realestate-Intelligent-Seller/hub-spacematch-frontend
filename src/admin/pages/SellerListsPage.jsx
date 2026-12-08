import { Ban, Check, CircleDollarSign, Download, Gift, Home, Mailbox, RotateCcw, Send, X } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetLobMonthQuery, useGetSellerListOrdersQuery } from '../services/billingApi';
import { sellerListRequests } from '../services/billingRequests';
import { openModal } from '../store/modalSlice';
import { webLink } from '../utils/links';
import { moneyCents } from '../utils/money';
import { formatLastSignIn } from '../utils/users';

const scope = 'sellerLists';
const views = {
  payments: 'Payments to check',
  open: 'In line',
  failed: 'Failed',
  mailing: 'Mail it for me',
  all: 'All',
};
const paymentLabels = { awaiting: 'Waiting for agent', sent: 'Check Zelle', confirmed: 'Paid', waived: 'Waived' };
const dropLabels = { scheduled: 'Scheduled', building: 'Building cards', proofing: 'Proofing', ready: 'Waiting for payment', mailing: 'Mailing', mailed: 'Mailed', failed: 'Failed', stopped: 'Stopped' };
const unpaid = (o) => o.payment && (o.payment.status === 'awaiting' || o.payment.status === 'sent');
const inView = {
  payments: unpaid,
  open: (o) => o.status === 'queued' || o.status === 'building',
  failed: (o) => o.status === 'failed' || o.mail?.drops?.some((d) => d.status === 'failed'),
  mailing: (o) => !!o.mail,
  all: () => true,
};

const actions = {
  received: {
    title: 'Confirm the Zelle arrived?', label: 'Payment received', success: 'Payment confirmed.',
    describe: ({ code, amount }) => 'Memo ' + code + ', ' + moneyCents(amount) + '. If cards are waiting, Lob starts mailing them.',
    request: ({ id }) => ({ url: sellerListRequests.payment(id), method: 'POST', data: { received: true } }),
  },
  notFound: {
    title: 'Zelle not found', label: 'Tell the agent', danger: true, success: 'The agent was told the payment wasn’t found.',
    describe: ({ code }) => 'The order goes back to “waiting for payment” and the agent gets your note. Memo ' + code + '.',
    fields: () => <label>Note for the agent (optional)<textarea autoFocus name="note" rows={3} maxLength={500} placeholder="We couldn’t find a Zelle with this memo yet…" /></label>,
    request: ({ id }, form) => ({ url: sellerListRequests.payment(id), method: 'POST', data: { received: false, note: (form.get('note') || '').trim() || undefined } }),
  },
  waive: {
    title: 'Waive this charge?', label: 'Waive charge', success: 'Charge waived.',
    describe: ({ code, amount }) => code + ': ' + moneyCents(amount) + ' will be marked as waived (no payment expected).',
    request: ({ id }) => ({ url: sellerListRequests.waive(id), method: 'POST' }),
  },
  cancel: {
    title: 'Cancel this list?', label: 'Cancel list', danger: true, success: 'List cancelled.',
    describe: ({ code }) => code + ' will be cancelled. Only lists that aren’t delivered can be cancelled.',
    fields: () => <label>Reason shown to the agent (optional)<input autoFocus name="note" maxLength={500} placeholder="Cancelled by SpaceMatch" /></label>,
    request: ({ id }, form) => ({ url: sellerListRequests.adminCancel(id), method: 'POST', data: { note: (form.get('note') || '').trim() || undefined } }),
  },
  retry: {
    title: 'Build this list again?', label: 'Retry list', success: 'List is back in line.',
    describe: ({ code }) => code + ' goes back in line for the list builder.',
    request: ({ id }) => ({ url: sellerListRequests.retry(id), method: 'POST' }),
  },
  retryDrop: {
    title: 'Retry the failed mailing?', label: 'Retry mailing', success: 'Mailing retried.',
    describe: ({ code }) => code + ': the failed round of cards is sent to Lob again. Real postage if Lob is in live mode.',
    request: ({ id }) => ({ url: sellerListRequests.retryDrop(id), method: 'POST' }),
    result: (response) => ({ title: 'Mailing retried', description: response.message || 'Lob has the cards again.', content: null }),
  },
};

const statusTone = { queued: 'info', building: 'info', delivered: 'ok', failed: 'bad', cancelled: 'neutral' };
const paymentTone = { awaiting: 'neutral', sent: 'warn', confirmed: 'ok', waived: 'neutral' };
const dropTone = { mailed: 'ok', failed: 'bad', stopped: 'neutral', ready: 'warn' };

function Drops({ mail }) {
  if (!mail?.drops?.length) return <span className="muted">-</span>;
  return (
    <Cell main={(mail.mode === 'series' ? 'Series of ' + mail.drops.length : 'One mailing') + (mail.stopped ? ' (stopped)' : '')}>
      <details><summary>Rounds</summary>
        {mail.drops.map((drop) => (
          <p key={drop.n}>
            {drop.n}. <Badge tone={dropTone[drop.status] || 'info'}>{dropLabels[drop.status] || drop.status}</Badge> {drop.cards} cards · {moneyCents(drop.amount)} · {drop.code}
            {drop.payment ? ' · ' + drop.payment : ''}{drop.mailedAt ? ' · mailed ' + formatLastSignIn(drop.mailedAt) : drop.scheduledFor ? ' · for ' + formatLastSignIn(drop.scheduledFor) : ''}
            {drop.error && <span className="danger-text"> · {drop.error}</span>}
          </p>
        ))}
      </details>
    </Cell>
  );
}

export default function SellerListsPage() {
  const dispatch = useDispatch();
  const query = useGetSellerListOrdersQuery();
  const lob = useGetLobMonthQuery().data;
  const [params, setParams] = useSearchParams();
  const view = params.get('view') || 'payments';
  const open = (action, o, close) => {
    close();
    dispatch(openModal({ scope, action, id: o.id, code: o.code, amount: o.payment?.amount ?? 0 }));
  };

  return (
    <>
      <ManagementList title="Seller lists" description="Owner lists and “Mail it for me” cards: confirm Zelle payments, retry failures and track Lob." label="seller list orders" query={query}
        summary={({ orders, totals }) => (
          <Metrics label="Seller list totals" items={[
            { label: 'Payments to check', value: orders.filter((o) => o.payment?.status === 'sent').length, Icon: CircleDollarSign, hint: orders.filter(unpaid).length + ' unpaid in all' },
            { label: 'Owed', value: moneyCents(totals.owed), Icon: Send },
            { label: 'Paid', value: moneyCents(totals.paid), Icon: Check },
            { label: 'Homes delivered', value: (totals.homes ?? 0).toLocaleString(), Icon: Home, hint: totals.delivered + ' lists' },
            ...(lob ? [{ label: 'Lob cards this month', value: lob.cards + ' / ' + lob.freeMonthly, Icon: Mailbox, hint: (lob.mode === 'live' ? 'Live mode' : 'Test mode') + (lob.configured ? '' : ', not set up') }] : []),
          ]} />
        )}>
        {({ orders, canConfirm }) => {
          const rows = orders.filter(inView[view] || inView.all);
          return (
            <>
              {!canConfirm && <p className="page-note warn">Only payment confirmers (REEL_ZELLE_CONFIRMERS on the server) can confirm, waive or retry mailings.</p>}
              <div className="toolbar">
                <Segmented label="Seller list views" value={view} onChange={(next) => setParams({ view: next }, { replace: true })}
                  options={Object.entries(views).map(([key, label]) => [key, label, orders.filter(inView[key]).length])} />
              </div>
              <DataTable label="Seller list orders" rows={rows} rowLabel={(o) => o.code}
                empty={view === 'payments' ? 'No payments to check.' : 'No orders here.'}
                actions={(o) => {
                  const failedDrop = o.mail?.drops?.some((d) => d.status === 'failed');
                  const canCancel = ['queued', 'building', 'failed'].includes(o.status);
                  const pay = canConfirm && unpaid(o);
                  if (!pay && !(canConfirm && failedDrop) && !canCancel && o.status !== 'failed') return null;
                  return (close) => (
                    <>
                      {pay && <button type="button" onClick={() => open('received', o, close)}><Check size={16} /> Payment received</button>}
                      {pay && <button type="button" onClick={() => open('notFound', o, close)}><X size={16} /> Zelle not found…</button>}
                      {pay && <button type="button" onClick={() => open('waive', o, close)}><Gift size={16} /> Waive charge</button>}
                      {canConfirm && failedDrop && <button type="button" onClick={() => open('retryDrop', o, close)}><Send size={16} /> Retry mailing</button>}
                      {o.status === 'failed' && <button type="button" onClick={() => open('retry', o, close)}><RotateCcw size={16} /> Retry list</button>}
                      {canCancel && <><hr /><button className="danger-text" type="button" onClick={() => open('cancel', o, close)}><Ban size={16} /> Cancel list…</button></>}
                    </>
                  );
                }}
                columns={[
                  { header: 'Order', className: 'nowrap', cell: (o) => <Cell main={o.code} sub={formatLastSignIn(o.createdAt)} /> },
                  { header: 'Agent', cell: (o) => <Cell main={o.agentName} sub={o.agentEmail} /> },
                  { header: 'Area', className: 'wide', cell: (o) => {
                    const links = o.files.filter((f) => webLink(f.url));
                    return (
                      <Cell main={o.buildings?.length ? o.buildings.length + ' building' + (o.buildings.length === 1 ? '' : 's') : 'ZIP ' + o.zips.join(', ')}
                        sub={o.homes != null ? o.homes.toLocaleString() + ' homes' : null}>
                        {links.length > 0 && <span className="cell-links">{links.map((f) => (
                          <a key={f.name} href={webLink(f.url)} target="_blank" rel="noreferrer"><Download size={13} aria-hidden="true" /> {f.kind || f.name}</a>
                        ))}</span>}
                      </Cell>
                    );
                  } },
                  { header: 'Status', cell: (o) => <Cell main={<Badge tone={statusTone[o.status]}>{o.statusLabel}</Badge>} sub={o.statusNote} /> },
                  { header: 'Price', align: 'end', cell: (o) => o.free ? <span className="muted">Free</span> : o.price != null ? moneyCents(o.price) : '-' },
                  { header: 'Payment', cell: (o) => o.payment ? (
                    <Cell main={<Badge tone={paymentTone[o.payment.status]}>{paymentLabels[o.payment.status] || o.payment.status}</Badge>}
                      sub={moneyCents(o.payment.amount) + ' · memo ' + o.payment.code + (o.payment.confirmedBy ? ' · ' + o.payment.confirmedBy : '')}>
                      {o.payment.note && <span className="cell-sub">{o.payment.note}</span>}
                    </Cell>
                  ) : <span className="muted">-</span> },
                  { header: 'Mailing', cell: (o) => <Drops mail={o.mail} /> },
                ]} />
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag="SellerLists" actions={actions} />
    </>
  );
}
