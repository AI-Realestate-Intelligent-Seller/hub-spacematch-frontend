import { Check, CircleDollarSign, ExternalLink, Gift, Mailbox, Printer, QrCode, Receipt, Undo2 } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { Link, useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { routes } from '../routes';
import { useGetMailerLobQuery, useGetMailersQuery } from '../services/billingApi';
import { mailerRequests } from '../services/billingRequests';
import { openModal } from '../store/modalSlice';
import { webLink } from '../utils/links';
import { moneyCents } from '../utils/money';
import { formatLastSignIn } from '../utils/users';

const scope = 'mailers';
const printLabels = { draft: 'Draft', print_requested: 'Sent to print', mailed: 'Mailed' };
const lobLabels = { proofing: 'Making proof', proof: 'Proof ready', requested: 'Waiting for payment', sending: 'Mailing…', sent: 'Sent', failed: 'Stopped' };
const lobTone = { requested: 'warn', failed: 'bad', sent: 'ok', sending: 'info', proofing: 'info', proof: 'neutral' };
const views = {
  payments: ['Payments to check', (c) => !c.orderId && c.lobStatus === 'requested'],
  print: ['Print requests', (c) => c.status === 'print_requested'],
  failed: ['Lob stopped', (c) => c.lobStatus === 'failed'],
  drafts: ['Drafts', (c) => c.status === 'draft' && c.lobStatus !== 'requested' && c.lobStatus !== 'failed'],
  mailed: ['Mailed', (c) => c.status === 'mailed'],
  all: ['All', () => true],
};
const act = (id, data) => ({ url: mailerRequests.action(id), method: 'POST', data });
const busyLob = (c) => ['sending', 'requested', 'proofing'].includes(c.lobStatus);

const actions = {
  paid: {
    title: 'Payment received: mail with Lob?', label: 'Mail the cards', success: 'Lob is mailing the cards.',
    describe: ({ name, memo, amount, mode }) => name + (memo ? ' · memo ' + memo : '') + (amount ? ' · ' + moneyCents(amount) : '') + '. '
      + (mode === 'live' ? 'Lob is in LIVE mode: real cards and real postage.' : 'Lob is in test mode: no cards are printed.'),
    request: ({ id }) => act(id, { action: 'approve', payment: 'paid' }),
  },
  waived: {
    title: 'Mail without payment?', label: 'Waive and mail', success: 'Lob is mailing the cards (charge waived).',
    describe: ({ name, mode }) => name + ' is mailed with no charge to the agent. ' + (mode === 'live' ? 'Lob is in LIVE mode: real postage.' : 'Lob is in test mode.'),
    request: ({ id }) => act(id, { action: 'approve', payment: 'waived' }),
  },
  cancel: {
    title: 'Cancel the payment request?', label: 'Cancel request', danger: true, success: 'Payment request cancelled.',
    describe: ({ name }) => name + ' goes back to “proof ready”. The agent can request mailing again.',
    request: ({ id }) => act(id, { action: 'cancel' }),
  },
  status: {
    title: 'Set print status', label: 'Save status', success: 'Print status saved.',
    describe: ({ name }) => name + ': for mailings printed outside Lob (print shop, Wise Pelican).',
    fields: ({ status }) => (
      <label>Status<select autoFocus name="status" defaultValue={status === 'mailed' ? 'mailed' : status === 'draft' ? 'print_requested' : 'mailed'}>
        {Object.entries(printLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
    ),
    request: ({ id }, form) => act(id, { action: 'status', status: form.get('status') }),
  },
  cost: {
    title: 'Record print cost', label: 'Save cost', success: 'Cost saved.',
    describe: ({ name }) => name + ': what printing and postage cost, in dollars.',
    fields: ({ cost }) => <label>Cost ($)<input autoFocus type="number" name="cost" min={0} step="0.01" required defaultValue={cost ?? ''} /></label>,
    request: ({ id, status }, form) => act(id, { action: 'status', status, cost: Number(form.get('cost')) }),
  },
};

export default function MailersPage() {
  const dispatch = useDispatch();
  const query = useGetMailersQuery();
  const lob = useGetMailerLobQuery().data;
  const [params, setParams] = useSearchParams();
  const view = params.get('view') || 'payments';
  const canConfirm = !!lob?.canConfirm;
  const open = (action, c, close) => {
    close();
    dispatch(openModal({ scope, action, id: c.id, name: c.name, memo: c.lobMemo, amount: c.lobAmount, status: c.status, cost: c.cost, mode: lob?.mode }));
  };

  return (
    <>
      <ManagementList title="Mailers" description="Postcard mailings: approve Lob mailings after payment, track print requests and costs." label="mailings" query={query}
        summary={({ campaigns }) => (
          <Metrics label="Mailer totals" items={[
            { label: 'Payments to check', value: campaigns.filter(views.payments[1]).length, Icon: CircleDollarSign },
            { label: 'Print requests', value: campaigns.filter(views.print[1]).length, Icon: Printer },
            { label: 'Scans / leads', value: campaigns.reduce((n, c) => n + c.scans, 0) + ' / ' + campaigns.reduce((n, c) => n + c.leads, 0), Icon: QrCode },
            ...(lob ? [{ label: 'Lob cards this month', value: lob.cards + ' / ' + lob.freeMonthly, Icon: Mailbox, hint: (lob.mode === 'live' ? 'Live mode' : 'Test mode') + ' · ' + moneyCents(lob.price) + ' a card' }] : []),
          ]} />
        )}>
        {({ campaigns }) => {
          const rows = campaigns.filter((views[view] || views.all)[1]);
          return (
            <>
              {lob && !canConfirm && <p className="page-note warn">Only payment confirmers (REEL_ZELLE_CONFIRMERS on the server) can send mailings through Lob.</p>}
              {lob?.zelleTo && <p className="page-note">Agents pay by Zelle to {lob.zelleTo}, with the memo shown on each mailing.</p>}
              <div className="toolbar">
                <Segmented label="Mailer views" value={view} onChange={(next) => setParams({ view: next }, { replace: true })}
                  options={Object.entries(views).map(([key, [label, test]]) => [key, label, campaigns.filter(test).length])} />
              </div>
              <DataTable label="Mailings" rows={rows} rowLabel={(c) => c.name}
                empty={view === 'payments' ? 'No mailing payments to check.' : 'No mailings here.'}
                actions={(c) => {
                  if (c.orderId) return null;
                  const sendable = c.status === 'draft' && (c.lobStatus === 'requested' || c.lobStatus === 'failed');
                  const waivable = c.status === 'draft' && (sendable || c.lobStatus === 'proof');
                  return (close) => (
                    <>
                      {canConfirm && sendable && <button type="button" onClick={() => open('paid', c, close)}><Check size={16} /> {c.lobStatus === 'failed' ? 'Retry Lob mailing' : 'Payment received'}</button>}
                      {canConfirm && waivable && <button type="button" onClick={() => open('waived', c, close)}><Gift size={16} /> Waive and mail</button>}
                      {c.lobStatus === 'requested' && <button type="button" onClick={() => open('cancel', c, close)}><Undo2 size={16} /> Cancel payment request</button>}
                      {(canConfirm && (sendable || waivable)) || c.lobStatus === 'requested' ? <hr /> : null}
                      <button type="button" disabled={busyLob(c)} onClick={() => open('status', c, close)}><Printer size={16} /> Set print status…</button>
                      <button type="button" disabled={busyLob(c)} onClick={() => open('cost', c, close)}><Receipt size={16} /> Record cost…</button>
                    </>
                  );
                }}
                columns={[
                  { header: 'Mailing', className: 'wide', cell: (c) => (
                    <Cell main={c.name} sub={c.design + ' · ' + formatLastSignIn(c.createdAt)}>
                      {c.orderId && <Link className="cell-sub" to={routes.sellerLists + '?view=mailing'}>Managed in Seller lists</Link>}
                      {c.note && <details><summary>Note</summary><p>{c.note}</p></details>}
                    </Cell>
                  ) },
                  { header: 'Agent', cell: (c) => <Cell main={c.agentName} sub={c.agentEmail} /> },
                  { header: 'Homes', align: 'end', cell: (c) => <Cell main={c.households.toLocaleString()} sub={c.scans + ' scans · ' + c.leads + ' leads'} /> },
                  { header: 'Print', cell: (c) => <Cell main={<Badge tone={c.status === 'mailed' ? 'ok' : c.status === 'print_requested' ? 'warn' : 'neutral'}>{printLabels[c.status]}</Badge>} sub={[c.mailedOn, c.cost != null && moneyCents(c.cost) + ' cost'].filter(Boolean).join(' · ')} /> },
                  { header: 'Lob', cell: (c) => c.lobStatus ? (
                    <Cell main={<Badge tone={lobTone[c.lobStatus]}>{lobLabels[c.lobStatus] || c.lobStatus}{c.lobMode === 'test' && c.lobStatus === 'sent' ? ' (test)' : ''}</Badge>}
                      sub={[c.lobMemo && 'memo ' + c.lobMemo, c.lobAmount != null && moneyCents(c.lobAmount), c.lobPayment, c.lobSent ? c.lobSent + ' sent' : null, c.lobFailed ? c.lobFailed + ' failed' : null, c.lobExpected && 'arrives ' + c.lobExpected].filter(Boolean).join(' · ')}>
                      {c.lobError && <span className="cell-sub danger-text">{c.lobError}</span>}
                      {webLink(c.lobProofUrl) && <a className="cell-sub" href={webLink(c.lobProofUrl)} target="_blank" rel="noreferrer"><ExternalLink size={12} aria-hidden="true" /> Proof</a>}
                    </Cell>
                  ) : <span className="muted">-</span> },
                ]} />
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag="Mailers" actions={actions} />
    </>
  );
}
