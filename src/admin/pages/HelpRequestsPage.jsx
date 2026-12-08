import { ClipboardCheck, MessageCircle, UserRoundCog } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetHelpRequestsQuery, useGetHelpWhatsappQuery } from '../services/adminApi';
import { managementRequests } from '../services/apiRequests';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn } from '../utils/users';

const scope = 'help';
const statuses = { new: 'New', in_progress: 'In progress', waiting: 'Waiting on agent', done: 'Done' };
const statusTone = { new: 'warn', in_progress: 'info', waiting: 'neutral', done: 'ok' };
const urgencies = { now: 'Urgent', today: 'Today', week: 'This week' };
const actions = {
  whatsapp: {
    title: 'WhatsApp numbers', label: 'Save number', success: 'WhatsApp number saved.',
    describe: () => 'Agents see a WA button next to this person in “Get help”. Leave the number empty to remove it.',
    fields: ({ support, numbers }) => (
      <>
        <label>Support person<select autoFocus name="email" required defaultValue="">
          <option value="">Select a support team member</option>
          {support.map(({ email, name }) => <option key={email} value={email}>{name}{numbers[email] ? ' · +' + numbers[email] : ''}</option>)}
        </select></label>
        <label>WhatsApp number (with country code)<input name="phone" type="tel" maxLength={30} placeholder="+1 312 555 0100" /></label>
      </>
    ),
    request: (_target, form) => ({
      url: managementRequests.helpWhatsappFor(form.get('email')), method: 'PUT', data: { phone: form.get('phone').trim() },
    }),
  },
  status: {
    title: 'Update help request', label: 'Save status', success: 'Help request updated.',
    describe: ({ topic }) => 'Update “' + topic + '” and optionally leave a note for the agent.',
    fields: ({ status }) => (
      <>
        <label>Status<select autoFocus name="status" defaultValue={status}>
          {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Note for the agent<textarea name="reply" rows={4} maxLength={1000} /></label>
      </>
    ),
    request: ({ id }, form) => ({
      url: managementRequests.helpStatus(id), method: 'PATCH',
      data: { status: form.get('status'), reply: form.get('reply').trim() || null },
    }),
  },
  assign: {
    title: 'Reassign help request', label: 'Reassign', success: 'Help request reassigned.',
    describe: ({ topic }) => 'Choose who should handle “' + topic + '”.',
    fields: ({ support, toEmail }) => (
      <label>Assignee<select autoFocus name="toEmail" defaultValue={toEmail} required>
        <option value="">Select a support team member</option>
        {support.map(({ email, name }) => <option key={email} value={email}>{name}</option>)}
      </select></label>
    ),
    request: ({ id }, form) => ({
      url: managementRequests.helpAssignee(id), method: 'PATCH', data: { toEmail: form.get('toEmail') },
    }),
  },
};

export default function HelpRequestsPage() {
  const dispatch = useDispatch();
  const query = useGetHelpRequestsQuery();
  const numbers = useGetHelpWhatsappQuery().data ?? {};
  const [params, setParams] = useSearchParams();
  const selected = Object.fromEntries(params);

  function filter(event) {
    const { name, value } = event.currentTarget;
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  function open(action, row, support, close) {
    close();
    dispatch(openModal({ scope, action, id: row.id, topic: row.topic, status: row.status, toEmail: row.toEmail, support }));
  }

  return (
    <>
      <ManagementList title="Help requests" description="Review the team support queue and assign follow-up." label="help requests" query={query}
        primaryAction={query.data && <button type="button" onClick={() => dispatch(openModal({ scope, action: 'whatsapp', support: query.data.support, numbers }))}><MessageCircle size={17} /> WhatsApp numbers</button>}>
        {({ toMe, support }) => {
          const agents = [...new Map(toMe.map(({ fromEmail, fromName }) => [fromEmail, fromName]))].sort((a, b) => a[1].localeCompare(b[1]));
          const rows = toMe.filter((row) => (
            (!selected.status || row.status === selected.status) &&
            (!selected.urgency || row.urgency === selected.urgency) &&
            (!selected.assignee || row.toEmail === selected.assignee) &&
            (!selected.agent || row.fromEmail === selected.agent)
          ));
          const filters = [
            ['status', 'Status', Object.entries(statuses)],
            ['urgency', 'Urgency', Object.entries(urgencies)],
            ['assignee', 'Assignee', support.map(({ email, name }) => [email, name])],
            ['agent', 'Asked by', agents],
          ];
          return (
            <>
              <div className="management-filters management-filter-grid toolbar-grid">
                {filters.map(([key, label, options]) => (
                  <label key={key}>{label}<select name={key} value={selected[key] || ''} onChange={filter}>
                    <option value="">All</option>
                    {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                  </select></label>
                ))}
              </div>
              <DataTable label="Help requests" rows={rows} rowLabel={(row) => row.topic}
                rowClass={(row) => row.status === 'done' ? 'row-muted' : undefined}
                empty={<>
                  <p>{toMe.length ? 'No help requests match these filters.' : 'No help requests yet.'}</p>
                  {toMe.length > 0 && <button type="button" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}
                </>}
                actions={(row) => (close) => (
                  <>
                    <button type="button" onClick={() => open('status', row, support, close)}><ClipboardCheck size={16} /> Update status</button>
                    {row.status !== 'done' && <button type="button" onClick={() => open('assign', row, support, close)}><UserRoundCog size={16} /> Reassign</button>}
                  </>
                )}
                columns={[
                  { header: 'Request', className: 'wide', cell: (row) => (
                    <Cell main={row.topic} sub={formatLastSignIn(row.createdAt)}>
                      {(row.details || row.reply) && <details><summary>Details</summary>
                        {row.details && <p>{row.details}</p>}
                        {row.reply && <p className="muted">Note: {row.reply}</p>}
                      </details>}
                    </Cell>
                  ) },
                  { header: 'Asked by', cell: (row) => row.fromName },
                  { header: 'Assigned to', cell: (row) => row.toName },
                  { header: 'Urgency', cell: (row) => {
                    const overdue = row.status !== 'done' && row.dueAt && Date.now() > row.dueAt;
                    return <Cell main={<Badge tone={overdue ? 'bad' : row.urgency === 'now' ? 'warn' : 'neutral'}>{urgencies[row.urgency]}</Badge>} sub={overdue ? 'Overdue' : null} />;
                  } },
                  { header: 'Status', cell: (row) => <Badge tone={statusTone[row.status]}>{statuses[row.status]}</Badge> },
                ]} />
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag="Help" actions={actions} />
    </>
  );
}
