import { Check, Pencil, X } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { Link, useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Segmented } from '../components/common/DataTable';
import { CmaEditForm, cmaEditBody } from '../components/cma/CmaEditForm';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetCmaBuilderRequestsQuery, useGetCmaLimitsQuery, useGetCmaRequestsQuery } from '../services/adminApi';
import { cmaRequests } from '../services/apiRequests';
import { openModal } from '../store/modalSlice';
import { webLink } from '../utils/links';
import { formatLastSignIn } from '../utils/users';
import { routes } from '../routes';

const scope = 'cma';
const statuses = {
  approval: 'Awaiting approval', submitted: 'Submitted', building: 'Building', needs_info: 'Needs information',
  ready: 'Ready', revision: 'Revision', failed: 'Failed',
};

function decision(approve, listing = false) {
  const label = approve ? 'Approve request' : 'Decline request';
  return {
    title: label + '?', label, danger: !approve,
    describe: ({ address }) => approve
      ? address + (listing ? ': collecting comparables starts now.' : ' will enter the CMA queue.')
      : 'The request for ' + address + ' will be declined. It doesn’t count toward the monthly limit.',
    success: approve ? 'CMA request approved.' : 'CMA request declined.',
    request: ({ id }) => ({ url: listing ? cmaRequests.builderApproval(id) : cmaRequests.approval(id), method: 'POST', data: { approve } }),
  };
}
const actions = {
  approve: decision(true),
  decline: decision(false),
  approveListing: decision(true, true),
  declineListing: decision(false, true),
  edit: {
    title: 'Edit CMA request', label: 'Save changes', wide: true, success: 'CMA request updated.',
    describe: ({ address, item }) => address + '. ' + (['ready', 'failed'].includes(item.status)
      ? 'Saving rebuilds the CMA with the new details.'
      : item.status === 'needs_info' ? 'Saving puts it back in the queue.' : 'The builder uses the new details.')
      + ' Each change is logged on the request.',
    fields: ({ item }) => <CmaEditForm item={item} />,
    request: async ({ id, item }, form) => ({ url: cmaRequests.update(id), method: 'PUT', data: await cmaEditBody(item, form) }),
    result: (response) => ({
      title: response.changed?.length ? 'CMA request updated' : 'Nothing changed',
      description: response.changed?.length ? 'Changed: ' + response.changed.join(', ') + '. Status: ' + (statuses[response.status] || response.status) + '.' : 'The details were already the same.',
      content: null,
    }),
  },
};

export default function CmaApprovalsPage() {
  const dispatch = useDispatch();
  const query = useGetCmaRequestsQuery();
  const limits = useGetCmaLimitsQuery().data;
  // Approve / Decline only while the monthly limits are on (Listings › CMA limits).
  const limitsOn = !!limits?.enabled;
  const builder = useGetCmaBuilderRequestsQuery(undefined, { skip: !limitsOn });
  const waitingListings = limitsOn ? (builder.data || []).filter((item) => item.status === 'approval') : [];
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || (limitsOn ? 'approval' : 'all');

  return (
    <>
      <ManagementList title="CMA requests" description="Approve requests over the monthly limit, fix request details and track report progress." label="CMA requests" query={query}>
        {({ items }) => {
          const rows = items.filter((item) => status === 'all' || item.status === status);
          return (
            <>
              {limits && (
                <p className="muted" data-testid="cma-limits-note">
                  {limitsOn
                    ? 'Monthly limits are on: ' + limits.agentCap + ' per agent, ' + limits.teamCap + ' for the team. '
                    : 'Monthly limits are off, so CMAs are unlimited and nothing waits for approval. '}
                  <Link to={routes.listings + '?view=cma-limits'}>Change CMA limits</Link>
                </p>
              )}
              {waitingListings.length > 0 && (
                <section aria-label="Listing CMAs waiting for approval">
                  <h2>Listing CMAs waiting for approval</h2>
                  <ul className="management-items">{waitingListings.map((item) => (
                    <li className="management-item" key={item.id}>
                      <div>
                        <h2>{item.address}</h2>
                        <p className="muted">{[item.agentName, 'requested by ' + item.requestedByName, formatLastSignIn(item.createdAt)].filter(Boolean).join(' · ')}</p>
                        {item.progressNote && <p className="item-body">{item.progressNote}</p>}
                      </div>
                      <span className="page-actions">
                        <button type="button" onClick={() => dispatch(openModal({ scope, action: 'approveListing', id: item.id, address: item.address }))}><Check size={16} /> Approve</button>
                        <button type="button" className="danger-text" onClick={() => dispatch(openModal({ scope, action: 'declineListing', id: item.id, address: item.address }))}><X size={16} /> Decline</button>
                      </span>
                    </li>
                  ))}</ul>
                </section>
              )}
              <div className="toolbar">
                <Segmented label="CMA status" value={status} onChange={(next) => setParams({ status: next }, { replace: true })}
                  options={[...Object.entries(statuses).map(([key, label]) => [key, label, items.filter((item) => item.status === key).length]), ['all', 'All', items.length]]} />
              </div>
              <DataTable label="CMA requests" rows={rows} rowLabel={(item) => [item.street, item.city].filter(Boolean).join(', ')}
                empty={status === 'approval' ? 'No CMA requests are awaiting approval.' : 'No requests match this status.'}
                actions={(item) => {
                  const address = [item.street, item.unit, item.city].filter(Boolean).join(', ');
                  return (close) => (
                    <>
                      <button type="button" onClick={() => { close(); dispatch(openModal({ scope, action: 'edit', id: item.id, address, item })); }}><Pencil size={16} /> Edit details…</button>
                      {limitsOn && item.status === 'approval' && <>
                      <hr />
                      <button type="button" onClick={() => { close(); dispatch(openModal({ scope, action: 'approve', id: item.id, address })); }}><Check size={16} /> Approve request</button>
                      <button className="danger-text" type="button" onClick={() => { close(); dispatch(openModal({ scope, action: 'decline', id: item.id, address })); }}><X size={16} /> Decline request</button>
                      </>}
                    </>
                  );
                }}
                columns={[
                  { header: 'Property', className: 'wide', cell: (item) => {
                    const details = Object.entries({
                      'Report type': item.reportType, Purpose: item.purpose, 'Needed by': item.neededBy, Condition: item.condition,
                      Bedrooms: item.beds, 'Full baths': item.bathsFull, 'Square feet': item.sqft, Notes: item.notes,
                    }).filter(([, value]) => value);
                    return (
                      <Cell main={[item.street, item.unit, item.city].filter(Boolean).join(', ')} sub={[item.propertyType, formatLastSignIn(item.createdAt)].filter(Boolean).join(' · ')}>
                        {details.length > 0 && <details><summary>Request details</summary>
                          {details.map(([key, value]) => <p key={key}><strong>{key}:</strong> {value}</p>)}
                        </details>}
                      </Cell>
                    );
                  } },
                  { header: 'Agent', cell: (item) => <Cell main={item.agentName} sub={item.clientName} /> },
                  { header: 'Status', cell: (item) => <Cell main={<Badge tone={{ approval: 'warn', needs_info: 'warn', failed: 'bad', ready: 'ok', building: 'info', revision: 'info', submitted: 'info' }[item.status] || 'neutral'}>{statuses[item.status]}</Badge>} sub={item.statusNote} /> },
                  { header: 'Files', cell: (item) => {
                    const files = [{ name: 'Report', url: item.pdfUrl }, { name: 'Workbook', url: item.workbookUrl }, ...(item.attachments || [])].filter(({ url }) => webLink(url));
                    return files.length ? <span className="cell-links">{files.map(({ name, url }, index) => <a key={index} href={webLink(url)} target="_blank" rel="noreferrer">{name}</a>)}</span> : <span className="muted">-</span>;
                  } },
                ]} />
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag="Cma" actions={actions} />
    </>
  );
}
