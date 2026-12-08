import { CalendarPlus, ClipboardCheck, Phone, RefreshCw, X } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { Link, useSearchParams } from 'react-router';
import DataTable, { Badge, Cell } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { routes } from '../routes';
import { useGetNewLeadsQuery } from '../services/adminApi';
import { newLeadRequests } from '../services/newLeadRequests';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn } from '../utils/users';

const scope = 'newLeads';
const callResults = ['Talked', 'Left voicemail', 'No answer', 'Wrong number', 'Booked an appointment'];
const commLabels = {
  auto_text: 'Automated text', text_out: 'Outgoing text', text_in: 'Incoming text', call_out: 'Outgoing call',
  call_in: 'Incoming call', hub_text: 'Text logged in Hub', hub_call: 'Call logged in Hub',
};
const deskPath = (id) => routes.desk + '?lead=' + encodeURIComponent(id);
const post = (url, data) => ({ method: 'POST', url, data });

function mark(handled, label, description) {
  return {
    title: label + '?', label, describe: ({ name }) => description + ' ' + name + '.',
    success: 'Lead status updated.',
    request: ({ id }) => post(newLeadRequests.handled(id), { handled }),
  };
}

const actions = {
  call: {
    title: 'Log a call', label: 'Save call', success: 'Call recorded.',
    describe: ({ name }) => 'Record the call result for ' + name + '.',
    fields: () => (
      <>
        <label>Result<select autoFocus name="result">{callResults.map((result) => <option key={result}>{result}</option>)}</select></label>
        <label>Note<textarea name="note" maxLength={1000} rows={4} /></label>
      </>
    ),
    request: ({ id }, form) => post(newLeadRequests.call(id), { result: form.get('result'), note: form.get('note').trim() }),
  },
  done: mark('done', 'Mark handled', 'Mark as handled for'),
  notLead: mark('not_lead', 'Mark as not a lead', 'Remove from follow-up for'),
  reopen: mark('', 'Reopen lead', 'Resume follow-up for'),
  desk: {
    title: 'Send to Lead Desk?', label: 'Send to Lead Desk',
    describe: ({ name }) => 'Open a Lead Desk entry for ' + name + ' so an agent can be booked.',
    request: ({ id }) => post(newLeadRequests.desk(id)),
    result: ({ id }) => ({
      title: 'Lead Desk entry ready', description: 'The lead is ready for vetting and booking.',
      content: <Link className="button primary" to={deskPath(id)}>Open Lead Desk entry</Link>,
    }),
  },
  sync: {
    title: 'Sync Lofty leads', label: 'Sync Lofty', success: 'Lofty sync completed.',
    describe: () => 'Fetch the latest leads and communication history from Lofty.',
    request: () => post(newLeadRequests.sync),
    result: ({ ran, error }) => error
      ? { title: 'Lofty sync unavailable', description: error }
      : ran ? null : { title: 'Already synced recently', description: 'The board refreshes with the latest available results.' },
  },
};

export default function NewLeadsPage() {
  const dispatch = useDispatch();
  const query = useGetNewLeadsQuery(undefined, { pollingInterval: 60_000, skipPollingIfUnfocused: true });
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const search = params.get('q') || '';

  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  function open(action, lead, close) {
    close?.();
    dispatch(openModal({ scope, action, id: lead?.id, name: lead?.name }));
  }

  return (
    <>
      <ManagementList title="New Leads" description="Review new Lofty leads and coordinate follow-up." label="new leads" query={query}
        primaryAction={<button className="primary" type="button" onClick={() => open('sync')}><RefreshCw size={17} /> Sync Lofty</button>}>
        {({ rows, sync }) => {
          const term = search.trim().toLowerCase();
          const visible = rows.filter((row) => (
            (!status || (status === 'open' ? !row.handled : row.handled === status)) &&
            (!term || [row.name, row.email, row.phone, row.street, row.source].some((value) => value?.toLowerCase().includes(term)))
          ));
          return (
            <>
              <div className="management-filters management-filter-grid toolbar-grid">
                <label>Search leads<input type="search" value={search} onChange={(event) => filter('q', event.target.value)} /></label>
                <label>Follow-up status<select value={status} onChange={(event) => filter('status', event.target.value)}>
                  <option value="">All leads</option><option value="open">Open</option><option value="done">Handled</option><option value="not_lead">Not a lead</option>
                </select></label>
              </div>
              {sync?.error && <p className="refresh-error" role="status">{sync.error}</p>}
              {sync?.at > 0 && <p className="table-footer">Last Lofty sync {new Date(sync.at).toLocaleString()}</p>}
              <DataTable label="New leads" rows={visible} rowLabel={(row) => row.name}
                rowClass={(row) => row.handled ? 'row-muted' : undefined}
                empty={rows.length ? 'No leads match these filters.' : 'No recent Lofty leads.'}
                actions={(row) => (close) => (
                  <>
                    <button type="button" onClick={() => open('call', row, close)}><Phone size={16} /> Log call</button>
                    {!row.deskId && <button type="button" onClick={() => open('desk', row, close)}><CalendarPlus size={16} /> Send to Lead Desk</button>}
                    <hr />
                    {row.handled ? <button type="button" onClick={() => open('reopen', row, close)}><RefreshCw size={16} /> Reopen lead</button> : (
                      <>
                        <button type="button" onClick={() => open('done', row, close)}><ClipboardCheck size={16} /> Mark handled</button>
                        <button type="button" onClick={() => open('notLead', row, close)}><X size={16} /> Not a lead</button>
                      </>
                    )}
                  </>
                )}
                columns={[
                  { header: 'Lead', className: 'wide', cell: (row) => (
                    <Cell main={row.name} sub={[row.email, row.phone].filter(Boolean).join(' · ')}>
                      {row.street && <span className="cell-sub">{row.street}</span>}
                      <span className="cell-links">
                        {row.phone && <a href={'tel:' + row.phone.replace(/[^+\d]/g, '')}>Call</a>}
                        <a href={'https://crm.lofty.com/admin/home/lead/detail/' + encodeURIComponent(row.loftyLeadId)} target="_blank" rel="noreferrer">Lofty</a>
                        {row.deskId && <Link to={deskPath(row.deskId)}>Lead Desk</Link>}
                      </span>
                    </Cell>
                  ) },
                  { header: 'Source', cell: (row) => <Cell main={row.source || '-'} sub={formatLastSignIn(row.createdAt)} /> },
                  { header: 'Agent', cell: (row) => <Cell main={row.agentName || 'Unassigned'} sub={row.stage} /> },
                  { header: 'Next step', className: 'wide', cell: (row) => (
                    <Cell main={row.nextStep ? <Badge tone={row.nextStep.tone === 'red' ? 'bad' : row.handled ? 'neutral' : 'warn'}>{row.nextStep.title}</Badge> : row.handled ? <Badge tone="ok">Handled</Badge> : '-'}
                      sub={row.nextStep?.detail}>
                      {Boolean(row.comms?.length || row.history?.length) && (
                        <details><summary>History ({(row.comms?.length || 0) + (row.history?.length || 0)})</summary>
                          {[...(row.comms || []), ...(row.history || [])].sort((a, b) => b.at - a.at).map((item, index) => (
                            <p key={index}>{new Date(item.at).toLocaleString()} · {[commLabels[item.kind], item.status, item.by, item.text].filter(Boolean).join(' · ')}</p>
                          ))}
                        </details>
                      )}
                    </Cell>
                  ) },
                ]} />
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag={['NewLeads', 'Desk']} actions={actions} />
    </>
  );
}
