import { ClipboardCheck, UserRoundCog } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetFormAgentsQuery, useGetFormsInboxQuery } from '../services/adminApi';
import { formRequests } from '../services/apiRequests';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn } from '../utils/users';

const scope = 'forms';
const statuses = { new: 'New', contacted: 'Contacted', done: 'Done' };
const actions = {
  status: {
    title: 'Update form response', label: 'Save response', success: 'Form response updated.',
    describe: ({ response }) => 'Record follow-up for ' + response.contactName + '.',
    fields: ({ response }) => (
      <>
        <label>Status<select autoFocus name="status" defaultValue={response.status}>
          {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Internal notes<textarea name="notes" defaultValue={response.notes || ''} rows={4} maxLength={2000} /></label>
      </>
    ),
    request: ({ response }, form) => ({
      url: formRequests.submission(response._id), method: 'PATCH', data: { status: form.get('status'), notes: form.get('notes').trim() },
    }),
  },
  assign: {
    title: 'Assign form response', label: 'Assign agent', success: 'Form response assigned.',
    describe: ({ response }) => 'Choose an agent to follow up with ' + response.contactName + '.',
    fields: ({ agents }) => (
      <label>Agent<select autoFocus required name="agentId">
        <option value="">Choose an agent</option>
        {agents.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
    ),
    request: ({ response }, form) => ({
      url: formRequests.assignee(response._id), method: 'PUT', data: { agentId: form.get('agentId') },
    }),
  },
};

function answerLabel(key) {
  const formatted = key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ');
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export default function FormsInboxPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status');
  const selected = status === 'all' || Object.hasOwn(statuses, status) ? status : 'new';
  const query = useGetFormsInboxQuery(selected);
  const agentsQuery = useGetFormAgentsQuery();
  const agents = agentsQuery.data?.items || [];
  const dispatch = useDispatch();

  function open(action, response, close) {
    close();
    dispatch(openModal({ scope, action, response, ...(action === 'assign' ? { agents } : {}) }));
  }

  return (
    <>
      <ManagementList title="Forms Inbox" description="Review Hub form submissions and assign follow-up." label="form responses" query={{ ...query, data: query.currentData }}>
        {({ rows, counts }) => (
          <>
            <nav className="management-filters page-actions" aria-label="Response status">
              {Object.entries({ ...statuses, all: 'All responses' }).map(([key, label]) => (
                <button type="button" aria-pressed={selected === key} key={key} onClick={() => setParams({ status: key })}>
                  {label} {counts?.[key] !== undefined && '(' + counts[key] + ')'}
                </button>
              ))}
            </nav>
            {agentsQuery.error && <div className="refresh-error" role="alert">
              Agent assignment is unavailable. <button type="button" onClick={agentsQuery.refetch}>Retry loading agents</button>
            </div>}
            <DataTable label="Form responses" rows={rows} rowKey={(row) => row._id} rowLabel={(row) => row.contactName || row.formTitle}
              empty="No responses for this status."
              actions={(row) => (close) => (
                <>
                  <button type="button" onClick={() => open('status', row, close)}><ClipboardCheck size={16} /> Update status</button>
                  <button type="button" disabled={!agents.length} onClick={() => open('assign', row, close)}><UserRoundCog size={16} /> Assign agent</button>
                </>
              )}
              columns={[
                { header: 'Contact', className: 'wide', cell: (row) => {
                  const phone = row.contactPhone?.replace(/[^+\d]/g, '');
                  return (
                    <Cell main={row.contactName || 'No name'} sub={[row.contactEmail, row.contactPhone].filter(Boolean).join(' · ')}>
                      <span className="cell-links">
                        {phone && <><a href={'tel:' + phone}>Call</a><a href={'sms:' + phone}>Text</a></>}
                        {row.contactEmail && <a href={'mailto:' + encodeURIComponent(row.contactEmail)}>Email</a>}
                      </span>
                    </Cell>
                  );
                } },
                { header: 'Form', className: 'wide', cell: (row) => (
                  <Cell main={row.formTitle} sub={[row.propertyAddress, formatLastSignIn(row._creationTime)].filter(Boolean).join(' · ')}>
                    {(row.notes || Object.values(row.answers || {}).some(Boolean)) && <details><summary>Answers</summary>
                      {row.notes && <p>{row.notes}</p>}
                      {Object.entries(row.answers || {}).filter(([, value]) => value).map(([key, value]) => (
                        <p key={key}><strong>{answerLabel(key)}:</strong> {value}</p>
                      ))}
                    </details>}
                  </Cell>
                ) },
                { header: 'Agent', cell: (row) => row.agentName || <span className="muted">Unassigned</span> },
                { header: 'Status', cell: (row) => <Badge tone={{ new: 'warn', contacted: 'info', done: 'ok' }[row.status]}>{statuses[row.status]}</Badge> },
              ]} />
          </>
        )}
      </ManagementList>
      <ManagementDialog scope={scope} tag="FormsInbox" actions={actions} />
    </>
  );
}
