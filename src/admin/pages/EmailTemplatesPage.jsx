import { Check, Clock, LibraryBig, Pencil, Percent, Trash2, X } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { emailTemplateRequests, useGetEmailTemplatesQuery } from '../services/contentApi';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn } from '../utils/users';

const scope = 'emailTemplates';
// Same groups as the agent app's email library (frontend/src/lib/emailLibrary.ts).
const segments = {
  kickoff: 'Everyone (send first)', renters: 'Renters who could buy', 'buyers-0-3': 'Buyers, 0–3 months',
  'buyers-3-6': 'Buyers, 3–6 months', 'buyers-6-12': 'Buyers, 6–12 months', 'buyers-1-3y': 'Buyers, 1–3 years',
  sellers: 'Potential sellers', 'past-buyers': 'Past clients: buyers', 'past-sellers': 'Past clients: sellers',
  vendors: 'Vendors and network', mailer: 'Postcard QR scans', 'under-contract': 'Under contract updates',
  reviews: 'Review and referral ask', expired: 'Expired and withdrawn listings', 'open-house': 'Open house follow-up',
  anniversary: 'Home anniversary + tax appeal', cold: 'Cold lead check-in', neighbors: 'Just Listed / Just Sold to neighbors',
  'rate-drop': 'Rate drop alert', other: 'Other',
};
const mergeFields = '{first_name} {agent_first} {agent_name} {agent_phone} {neighborhood}';

const actions = {
  approve: {
    title: 'Add to the team library?', label: 'Approve', success: 'Template approved. The agent was emailed.',
    describe: ({ name, owner }) => '“' + name + '” by ' + owner + ' becomes available to every agent.',
    fields: () => <label>Note for the agent (optional)<textarea name="note" rows={2} maxLength={500} /></label>,
    request: ({ id }, form) => ({ url: emailTemplateRequests.review(id), method: 'POST', data: { approve: true, note: (form.get('note') || '').trim() || undefined } }),
  },
  decline: {
    title: 'Decline this template?', label: 'Decline', danger: true, success: 'Template declined. The agent was emailed.',
    describe: ({ name, owner }) => '“' + name + '” goes back to ' + owner + ' with your note.',
    fields: () => <label>What should change?<textarea autoFocus name="note" rows={3} maxLength={500} /></label>,
    request: ({ id }, form) => ({ url: emailTemplateRequests.review(id), method: 'POST', data: { approve: false, note: (form.get('note') || '').trim() || undefined } }),
  },
  edit: {
    title: 'Edit template', label: 'Save template', wide: true, success: 'Template saved.',
    describe: ({ owner }) => 'By ' + owner + '. Your edits are saved in place. Merge fields you can use: ' + mergeFields,
    fields: ({ template }) => (
      <div className="management-stack">
        <div className="management-filter-grid">
          <label>Name<input name="title" maxLength={120} defaultValue={template.title} /></label>
          <label>Who it’s for<select name="segment" defaultValue={template.segment}>
            {Object.entries(segments).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
        </div>
        <label>Subject<input autoFocus name="subject" required maxLength={200} defaultValue={template.subject} /></label>
        <label>Email<textarea name="body" required minLength={20} maxLength={8000} rows={12} defaultValue={template.body} /></label>
      </div>
    ),
    request: ({ id }, form) => ({
      url: emailTemplateRequests.one(id), method: 'PUT',
      data: { title: String(form.get('title')).trim(), segment: form.get('segment'), subject: String(form.get('subject')).trim(), body: String(form.get('body')).trim() },
    }),
  },
  remove: {
    title: 'Delete this template?', label: 'Delete', danger: true, success: 'Template deleted.',
    describe: ({ name, owner }) => '“' + name + '” by ' + owner + ' is deleted for good. Agents can no longer use it.',
    request: ({ id }) => ({ url: emailTemplateRequests.one(id), method: 'DELETE' }),
  },
  rate: {
    title: 'Team mortgage rate', label: 'Save rate', success: 'Rate saved. Rate-drop emails quote it now.',
    describe: ({ rate }) => 'The 30-year rate the “Rate drop alert” emails quote. Now ' + rate.ratePct + '% (' + [rate.source, rate.asOf].filter(Boolean).join(', ') + ').',
    fields: ({ rate }) => <label>Rate (%)<input autoFocus type="number" name="ratePct" step="0.001" min="1.001" max="14.999" required defaultValue={rate.ratePct} /></label>,
    request: (_target, form) => ({ url: emailTemplateRequests.rate, method: 'PUT', data: { ratePct: Number(form.get('ratePct')) } }),
  },
};

function Preview({ template }) {
  return (
    <Cell main={template.subject} sub={template.title !== template.subject ? template.title : null}>
      <details><summary>Read email</summary><p>{template.body}</p></details>
      {template.reviewNote && <span className="cell-sub">Review note: {template.reviewNote}</span>}
    </Cell>
  );
}

export default function EmailTemplatesPage() {
  const dispatch = useDispatch();
  const query = useGetEmailTemplatesQuery();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') || 'review';
  const open = (action, template, close) => {
    close?.();
    dispatch(openModal({ scope, action, id: template.id, name: template.title || template.subject, owner: template.ownerName, template }));
  };
  const rate = query.data?.rate;

  return (
    <>
      <ManagementList title="Email templates" description="Approve agents’ emails for the team library, tidy them up and set the rate the rate-drop emails quote." label="email templates" query={query}
        primaryAction={rate && <button type="button" onClick={() => dispatch(openModal({ scope, action: 'rate', rate }))}><Percent size={16} aria-hidden="true" /> Mortgage rate</button>}
        summary={({ review, team, rate: current }) => (
          <Metrics label="Email template totals" items={[
            { label: 'Waiting for review', value: review.length, Icon: Clock },
            { label: 'In the team library', value: team.length, Icon: LibraryBig },
            { label: 'Rate-drop emails quote', value: current.ratePct + '%', Icon: Percent, hint: [current.source, current.asOf].filter(Boolean).join(' · ') },
          ]} />
        )}>
        {({ review, team, canReview }) => {
          const rows = view === 'team' ? team : review;
          return (
            <>
              {!canReview && <p className="page-note warn">Only admins and office staff can review templates.</p>}
              <div className="toolbar">
                <Segmented label="Template views" value={view} onChange={(next) => setParams({ view: next }, { replace: true })}
                  options={[['review', 'Waiting for review', review.length], ['team', 'Team library', team.length]]} />
              </div>
              <DataTable label="Email templates" rows={rows} rowLabel={(t) => t.title || t.subject}
                empty={view === 'review' ? 'No templates are waiting for review.' : 'The team library is empty.'}
                actions={(t) => (close) => (
                  <>
                    {t.status === 'suggested' && <>
                      <button type="button" onClick={() => open('approve', t, close)}><Check size={16} /> Approve…</button>
                      <button type="button" onClick={() => open('decline', t, close)}><X size={16} /> Decline…</button>
                      <hr />
                    </>}
                    <button type="button" onClick={() => open('edit', t, close)}><Pencil size={16} /> Edit…</button>
                    <button className="danger-text" type="button" onClick={() => open('remove', t, close)}><Trash2 size={16} /> Delete…</button>
                  </>
                )}
                columns={[
                  { header: 'Email', className: 'wide', cell: (t) => <Preview template={t} /> },
                  { header: 'For', cell: (t) => segments[t.segment] || t.segment },
                  { header: 'By', cell: (t) => <Cell main={t.ownerName} sub={t.ownerEmail} /> },
                  { header: 'Updated', className: 'nowrap', cell: (t) => <Cell main={formatLastSignIn(t.updatedAt)} sub={t.reviewedBy ? 'by ' + t.reviewedBy : null} /> },
                  { header: 'Status', cell: (t) => <Badge tone={t.status === 'suggested' ? 'warn' : t.status === 'team' ? 'ok' : 'neutral'}>{t.status === 'suggested' ? 'Waiting' : t.status === 'team' ? 'In library' : t.status}</Badge> },
                ]} />
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag="EmailTemplates" actions={actions} />
    </>
  );
}
