import { BadgeDollarSign, Check, CircleDollarSign, Clock, Radio, Settings2, Undo2, X } from 'lucide-react';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetAdConfigQuery, useGetAdOrdersQuery } from '../services/billingApi';
import { adOrderRequests } from '../services/billingRequests';
import { openModal } from '../store/modalSlice';
import { money } from '../utils/money';
import { formatLastSignIn } from '../utils/users';

const scope = 'adOrders';
const statuses = { requested: 'Waiting for approval', approved: 'Approved', live: 'Live', done: 'Done', declined: 'Declined', cancelled: 'Cancelled' };
const payments = { unpaid: 'Unpaid', paid: 'Paid', deducted: 'Deducted at closing', rolled: 'Rolled to next closing' };
const tiers = { essential: 'Essential', signature: 'Signature', luxury: 'Luxury' };
const text = (form, name) => (form.get(name) || '').trim() || undefined;
const whole = (form, name) => Number(form.get(name));

const actions = {
  approve: {
    title: 'Approve ad order?', label: 'Approve order', success: 'Ad order approved. The agent was emailed.',
    describe: ({ address }) => address + ': the ad kit is built and the agent is told.',
    fields: ({ tier }) => (
      <>
        <label>Package<select autoFocus name="tier" defaultValue={tier}>
          {Object.entries(tiers).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Note for the agent (optional)<textarea name="note" rows={3} maxLength={500} /></label>
      </>
    ),
    request: ({ id }, form) => ({ url: adOrderRequests.decision(id), method: 'POST', data: { action: 'approve', tier: form.get('tier'), note: text(form, 'note') } }),
  },
  decline: {
    title: 'Decline ad order?', label: 'Decline order', danger: true, success: 'Ad order declined. The agent was emailed.',
    describe: ({ address }) => 'The order for ' + address + ' will be declined.',
    fields: () => <label>Reason for the agent<textarea autoFocus name="note" rows={3} maxLength={500} /></label>,
    request: ({ id }, form) => ({ url: adOrderRequests.decision(id), method: 'POST', data: { action: 'decline', note: text(form, 'note') } }),
  },
  status: {
    title: 'Change order status', label: 'Save status', success: 'Order status updated.',
    describe: ({ address, next }) => next === 'live'
      ? address + ': marks the ads live and ticks “Ads live” on the seller page.'
      : address + ': the order will be marked ' + statuses[next].toLowerCase() + '.',
    request: ({ id, next }) => ({ url: adOrderRequests.status(id), method: 'PATCH', data: { status: next } }),
  },
  payment: {
    title: 'Record payment', label: 'Save payment', success: 'Payment recorded.',
    describe: ({ address, total }) => address + ' · ' + money(total) + '. Each change is added to the payment notes.',
    fields: ({ paymentStatus }) => (
      <>
        <label>Payment<select autoFocus name="paymentStatus" defaultValue={paymentStatus}>
          {Object.entries(payments).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Note (optional)<input name="note" maxLength={200} placeholder="Zelle ref, closing date…" /></label>
      </>
    ),
    request: ({ id }, form) => ({ url: adOrderRequests.payment(id), method: 'PATCH', data: { paymentStatus: form.get('paymentStatus'), note: text(form, 'note') } }),
  },
  pricing: {
    title: 'Ad package pricing', label: 'Save pricing', success: 'Pricing saved. New orders use it.',
    describe: () => 'Whole dollars. Orders already placed keep their price.',
    fields: ({ pricing }) => (
      <div className="management-stack">
        {pricing.tiers.map((tier) => (
          <div className="management-filter-grid" key={tier.key}>
            <label>{tier.name} ad spend<input type="number" min={0} step={1} required name={'spend-' + tier.key} defaultValue={tier.spend} /></label>
            <label>{tier.name} fee<input type="number" min={0} step={1} required name={'fee-' + tier.key} defaultValue={tier.fee} /></label>
          </div>
        ))}
        <div className="management-filter-grid">
          <label>Open-house ad spend<input type="number" min={0} step={1} required name="ohSpend" defaultValue={pricing.openHouse.spend} /></label>
          <label>Open-house fee<input type="number" min={0} step={1} required name="ohFee" defaultValue={pricing.openHouse.fee} /></label>
          <label>Pay-at-closing surcharge<input type="number" min={0} step={1} required name="closingSurcharge" defaultValue={pricing.closingSurcharge} /></label>
        </div>
      </div>
    ),
    request: ({ pricing }, form) => ({
      url: adOrderRequests.pricing, method: 'PUT',
      data: {
        tiers: pricing.tiers.map(({ key }) => ({ key, spend: whole(form, 'spend-' + key), fee: whole(form, 'fee-' + key) })),
        ohSpend: whole(form, 'ohSpend'), ohFee: whole(form, 'ohFee'), closingSurcharge: whole(form, 'closingSurcharge'),
      },
    }),
  },
};

const statusTone = { requested: 'warn', approved: 'info', live: 'ok', done: 'neutral', declined: 'bad', cancelled: 'neutral' };
const paymentTone = { unpaid: 'warn', paid: 'ok', deducted: 'ok', rolled: 'info' };

function Ledger({ ledger }) {
  return (
    <DataTable label="Ledger by agent" rows={ledger.list} rowKey={(row) => row.agentEmail} empty="No billable ad orders yet."
      columns={[
        { header: 'Agent', cell: (row) => <Cell main={row.agentName} sub={row.agentEmail} /> },
        { header: 'Orders', align: 'end', cell: (row) => row.orders },
        { header: 'Owed', align: 'end', cell: (row) => <strong>{money(row.owed)}</strong> },
        { header: 'Pay ahead', align: 'end', cell: (row) => money(row.owedAhead) },
        { header: 'At closing', align: 'end', cell: (row) => money(row.owedClosing) },
        { header: 'Paid', align: 'end', cell: (row) => money(row.paid) },
        { header: 'Fees pending', align: 'end', cell: (row) => money(row.feesPending) },
      ]} />
  );
}

export default function AdOrdersPage() {
  const dispatch = useDispatch();
  const query = useGetAdOrdersQuery();
  const pricing = useGetAdConfigQuery().data?.pricing;
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('orders');
  const status = params.get('status') || 'requested';
  const open = (action, order, close, extra = {}) => {
    close?.();
    dispatch(openModal({ scope, action, id: order.id, address: order.address, tier: order.tier, total: order.total, paymentStatus: order.paymentStatus, ...extra }));
  };
  const menu = (order) => {
    const billable = ['approved', 'live', 'done'].includes(order.status);
    if (order.status === 'requested') return (close) => (
      <>
        <button type="button" onClick={() => open('approve', order, close)}><Check size={16} /> Approve…</button>
        <button className="danger-text" type="button" onClick={() => open('decline', order, close)}><X size={16} /> Decline…</button>
      </>
    );
    if (!billable) return null;
    return (close) => (
      <>
        {order.status !== 'live' && <button type="button" onClick={() => open('status', order, close, { next: 'live' })}><Radio size={16} /> Mark live</button>}
        {order.status !== 'done' && <button type="button" onClick={() => open('status', order, close, { next: 'done' })}><Check size={16} /> Mark done</button>}
        {order.status !== 'approved' && <button type="button" onClick={() => open('status', order, close, { next: 'approved' })}><Undo2 size={16} /> Back to approved</button>}
        <hr />
        <button type="button" onClick={() => open('payment', order, close)}><CircleDollarSign size={16} /> Record payment…</button>
      </>
    );
  };

  return (
    <>
      <ManagementList title="Ad orders" description="Approve listing ad packages, mark them live and record what agents paid." label="ad orders" query={query}
        primaryAction={pricing && <button type="button" onClick={() => dispatch(openModal({ scope, action: 'pricing', pricing }))}><Settings2 size={16} aria-hidden="true" /> Pricing</button>}
        summary={({ orders, ledger }) => (
          <Metrics label="Ad order totals" items={[
            { label: 'Waiting for approval', value: orders.filter((order) => order.status === 'requested').length, Icon: Clock },
            { label: 'Owed by agents', value: money(ledger.totals.owed), Icon: CircleDollarSign },
            { label: 'Fees earned', value: money(ledger.totals.feesEarned), Icon: BadgeDollarSign, hint: money(ledger.totals.feesPending) + ' pending' },
          ]} />
        )}>
        {({ orders, ledger }) => {
          const counts = Object.fromEntries(Object.keys(statuses).map((key) => [key, orders.filter((order) => order.status === key).length]));
          const rows = orders.filter((order) => status === 'all' || order.status === status);
          return (
            <>
              <div className="toolbar">
                <Segmented label="Ad order views" value={tab} onChange={setTab} options={[['orders', 'Orders'], ['ledger', 'Ledger by agent', ledger.list.length]]} />
                {tab === 'orders' && <label>Status<select value={status} onChange={(event) => setParams({ status: event.target.value }, { replace: true })}>
                  {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label} ({counts[key]})</option>)}
                  <option value="all">All orders ({orders.length})</option>
                </select></label>}
              </div>
              {tab === 'ledger' ? <Ledger ledger={ledger} /> : (
                <DataTable label="Ad orders" rows={rows} actions={menu} rowLabel={(order) => order.address}
                  empty={status === 'requested' ? 'No ad orders are waiting for approval.' : 'No orders match this status.'}
                  columns={[
                    { header: 'Listing', className: 'wide', cell: (order) => (
                      <Cell main={order.address} sub={order.agentName + ' · ' + formatLastSignIn(order.createdAt)}>
                        {(order.note || order.adminNote) && <details><summary>Notes</summary>
                          {order.note && <p>Agent: {order.note}</p>}
                          {order.adminNote && <p>Admin: {order.adminNote}</p>}
                        </details>}
                      </Cell>
                    ) },
                    { header: 'Package', cell: (order) => <Cell main={order.tierName} sub={[order.openHouse && '+ open house', order.payment === 'closing' ? 'Pay at closing' : 'Pay ahead'].filter(Boolean).join(' · ')} /> },
                    { header: 'Total', align: 'end', cell: (order) => (
                      <Cell main={money(order.total)} sub={money(order.spend) + ' spend + ' + money(order.fee) + ' fee' + (order.surcharge ? ' + ' + money(order.surcharge) : '')} />
                    ) },
                    { header: 'Status', cell: (order) => <Badge tone={statusTone[order.status]}>{statuses[order.status] || order.status}</Badge> },
                    { header: 'Payment', cell: (order) => ['approved', 'live', 'done'].includes(order.status) ? (
                      <Cell main={<Badge tone={paymentTone[order.paymentStatus]}>{payments[order.paymentStatus] || order.paymentStatus}</Badge>}>
                        {order.paymentNote && <details><summary>History</summary><p>{order.paymentNote}</p></details>}
                      </Cell>
                    ) : <span className="muted">-</span> },
                  ]} />
              )}
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag={['AdOrders', 'AdPricing']} actions={actions} />
    </>
  );
}
