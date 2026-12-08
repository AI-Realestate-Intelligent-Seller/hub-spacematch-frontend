import { ClipboardCheck, Trash2 } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetFeedbackQuery } from '../services/adminApi';
import { managementRequests } from '../services/apiRequests';
import { openModal } from '../store/modalSlice';
import { webLink } from '../utils/links';
import { formatLastSignIn } from '../utils/users';

const scope = 'feedback';
const decisions = {
  reviewed: 'In review', approved: 'Approved', building: 'Being built',
  shipped: 'Live', later: 'Not now', declined: 'Declined',
};
const statuses = { new: 'Submitted', ...decisions, merged: 'Merged' };
const statusTone = { new: 'warn', reviewed: 'info', approved: 'info', building: 'info', shipped: 'ok', later: 'neutral', declined: 'neutral', merged: 'neutral' };
const categories = {
  bug: 'Bug', ease: 'Usability', feature: 'New feature', integration: 'Integration', content: 'Content', training: 'Training',
};
const actions = {
  review: {
    title: 'Review feedback',
    label: 'Save decision',
    describe: ({ name }) => 'Update the decision for “' + name + '”.',
    success: 'Feedback decision saved.',
    fields: ({ status, category, note }) => (
      <>
        <label>Status<select autoFocus name="status" defaultValue={Object.hasOwn(decisions, status) ? status : 'reviewed'}>
          {Object.entries(decisions).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select></label>
        <label>Category<select name="category" defaultValue={category in categories ? category : ''}>
          <option value="">Keep current category</option>
          {Object.entries(categories).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select></label>
        <label>Decision note<textarea name="note" maxLength={1000} rows={4} defaultValue={note} /></label>
      </>
    ),
    request: ({ id }, form) => ({
      url: managementRequests.feedbackDecision(id), method: 'POST',
      data: { status: form.get('status'), note: form.get('note').trim() || null, category: form.get('category') || undefined },
    }),
  },
  remove: {
    title: 'Delete feedback?',
    label: 'Delete feedback',
    danger: true,
    describe: ({ name }) => '“' + name + '” will be permanently removed from the feedback board.',
    success: 'Feedback deleted.',
    request: ({ id }) => ({ url: managementRequests.feedbackItem(id), method: 'DELETE' }),
  },
};

export default function FeedbackPage() {
  const dispatch = useDispatch();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const query = useGetFeedbackQuery();

  function open(action, item) {
    dispatch(openModal({ scope, action, id: item.id, name: item.title, status: item.status, category: item.category, note: item.decisionNote }));
  }

  return (
    <>
      <ManagementList title="Feedback" description="Review Hub submissions and communicate decisions to the team." label="feedback" query={query}>
        {({ items }) => {
          const filtered = items.filter((item) => !status || item.status === status);
          return (
            <>
              <div className="toolbar">
                <Segmented label="Feedback status" value={status} onChange={(next) => setParams(next ? { status: next } : {}, { replace: true })}
                  options={[['', 'All', items.length], ...Object.entries(statuses).map(([value, label]) => [value, label, items.filter((item) => item.status === value).length])]} />
              </div>
              <DataTable label="Feedback" rows={filtered} rowLabel={(item) => item.title}
                empty={status ? 'No feedback matches this status.' : 'No feedback submitted yet.'}
                actions={(item) => (close) => (
                  <>
                    <button type="button" onClick={() => { close(); open('review', item); }}><ClipboardCheck size={16} /> Review</button>
                    <hr />
                    <button className="danger-text" type="button" onClick={() => { close(); open('remove', item); }}><Trash2 size={16} /> Delete</button>
                  </>
                )}
                columns={[
                  { header: 'Feedback', className: 'wide', cell: (item) => (
                    <Cell main={item.title} sub={item.area + ' · ' + formatLastSignIn(item.createdAt)}>
                      {item.blocking && <span><Badge tone="bad">Blocking</Badge></span>}
                      {(item.details || item.decisionNote) && <details><summary>Details</summary>
                        {item.details && <p>{item.details}</p>}
                        {item.decisionNote && <p className="muted">Decision: {item.decisionNote}</p>}
                      </details>}
                      {webLink(item.shotUrl) && <span className="cell-links"><a href={webLink(item.shotUrl)} target="_blank" rel="noreferrer">Screenshot</a></span>}
                    </Cell>
                  ) },
                  { header: 'From', cell: (item) => item.fromName },
                  { header: 'Votes', align: 'end', cell: (item) => item.votes },
                  { header: 'Status', cell: (item) => <Badge tone={statusTone[item.status] || 'neutral'}>{statuses[item.status] || item.status}</Badge> },
                ]} />
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag="Feedback" actions={actions} />
    </>
  );
}
