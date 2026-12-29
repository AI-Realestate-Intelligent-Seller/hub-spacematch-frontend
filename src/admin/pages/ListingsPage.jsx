import PaginatedTable from '../components/common/PaginatedTable';
import { Building2, CalendarCheck, Pencil, Trash2 } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router';
import ActionMenu from '../components/common/ActionMenu';
import { can } from '@/lib/permissions';
import CmaLimitsPanel from '../components/cma/CmaLimitsPanel';
import LoadingState from '../components/common/LoadingState';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import RequestState from '../components/common/RequestState';
import { useGetListingAgentsQuery, useGetListingDetailQuery, useGetListingsQuery, useGetShowingInboxQuery } from '../services/adminApi';
import { listingRequests } from '../services/listingRequests';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn } from '../utils/users';

const statuses = ['Preparing', 'Coming soon', 'Active', 'Under contract', 'Closed', 'Withdrawn'];
const scope = 'listings';

function fields({ listing = {}, agents }) {
  return (
    <>
      <label>Property address<input name="address" autoFocus required minLength={5} maxLength={200} defaultValue={listing.address} /></label>
      <label>MLS number<input name="mlsNumber" inputMode="numeric" pattern="[0-9]{6,10}" maxLength={10} defaultValue={listing.mlsNumber} /></label>
      <label>Price in dollars<input name="price" type="number" min={1000} max={500000000} step="0.01" defaultValue={listing.priceCents == null ? '' : listing.priceCents / 100} /></label>
      <label>Seller name<input name="sellerName" required minLength={2} maxLength={120} defaultValue={listing.sellerName} /></label>
      <label>Seller email<input name="sellerEmail" type="email" maxLength={200} defaultValue={listing.sellerEmail} /></label>
      <label>Seller phone<input name="sellerPhone" type="tel" defaultValue={listing.sellerPhone} /></label>
      {listing.id ? (
        <>
          <label>Status<select name="status" defaultValue={listing.status}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
          <label>Live date<input name="liveDate" type="date" defaultValue={listing.liveDate} /></label>
          <label>Photo URL<input name="photoUrl" type="url" maxLength={600} defaultValue={listing.photoUrl} /></label>
          <label className="check-label"><input name="weeklyEmail" type="checkbox" defaultChecked={listing.weeklyEmail} /> Send weekly seller email</label>
        </>
      ) : (
        <label>Listing agent<select name="agentUserId">
          <option value="">Assign to me</option>
          {agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
        </select></label>
      )}
    </>
  );
}

function save({ listing }, form) {
  const data = Object.fromEntries(['address', 'mlsNumber', 'sellerName', 'sellerEmail', 'sellerPhone'].map((key) => [key, form.get(key).trim()]));
  const price = form.get('price');
  data.priceCents = price ? Math.round(Number(price) * 100) : null;
  if (listing) {
    Object.assign(data, { status: form.get('status'), liveDate: form.get('liveDate'), photoUrl: form.get('photoUrl'), weeklyEmail: form.has('weeklyEmail') });
  } else {
    data.agentUserId = form.get('agentUserId') || null;
  }
  return { url: listing ? listingRequests.detail(listing.id) : listingRequests.list, method: listing ? 'PATCH' : 'POST', data };
}

const actions = {
  add: { title: 'Create listing', label: 'Create listing', success: 'Listing created.', describe: () => 'Enter the property and seller information.', fields, request: save },
  edit: { title: 'Edit listing', label: 'Save listing', success: 'Listing updated.', describe: ({ listing }) => 'Update ' + listing.address + '.', fields, request: save },
  remove: {
    title: 'Delete listing?', label: 'Delete listing', danger: true, success: 'Listing deleted.',
    describe: ({ listing }) => 'Permanently delete the listing for ' + listing.address + ' and its seller portal.',
    request: ({ listing }) => ({ url: listingRequests.detail(listing.id), method: 'DELETE' }),
  },
  assign: {
    title: 'Assign ShowingTime message', label: 'Assign message', success: 'ShowingTime message filed.',
    describe: ({ message }) => 'File “' + message.subject + '” against a listing. Feedback is sent to the listing agent for review.',
    fields: ({ listings }) => (
      <label>Listing<select autoFocus required name="listingId">
        <option value="">Select a property</option>
        {listings.map((listing) => <option key={listing.id} value={listing.id}>{listing.address} · {listing.agentName}</option>)}
      </select></label>
    ),
    request: ({ message }, form) => ({ url: listingRequests.assign(message.id), method: 'POST', data: { listingId: form.get('listingId') } }),
  },
};

function ListingDetail({ id, onClose, open }) {
  const query = useGetListingDetailQuery(id);
  const data = query.currentData;
  return (
    <section className="panel report-panel" aria-label="Selected listing">
      <div className="page-header">
        <h2>{data?.listing.address || 'Listing details'}</h2>
        <button type="button" onClick={onClose}>Back to listings</button>
      </div>
      {!data && (query.error && !query.isFetching ? <RequestState error={query.error} onRetry={query.refetch} /> : <LoadingState label="Loading listing details…" />)}
      {data && (
        <div className="management-stack">
          <p>{data.listing.status} · {data.listing.agentName} · {data.listing.price || 'Price unavailable'}</p>
          <p>Seller: {[data.listing.sellerName, data.listing.sellerEmail, data.listing.sellerPhone].filter(Boolean).join(' · ')}</p>
          <div className="page-actions">
            <button type="button" onClick={() => open('edit', { listing: data.listing })}><Pencil size={16} /> Edit listing</button>
            <button type="button" className="danger-text" onClick={() => open('remove', { listing: data.listing })}><Trash2 size={16} /> Delete listing</button>
          </div>
          <h2>Recent activity</h2>
          {data.events?.length ? <ul className="report-list">
            {data.events.map((item) => <li key={item.id}><span>{item.title} · {item.status}</span><span>{formatLastSignIn(item.createdAt)}</span></li>)}
          </ul> : <p className="muted">No listing activity yet.</p>}
        </div>
      )}
    </section>
  );
}

function ShowingInbox({ listings, open }) {
  const query = useGetShowingInboxQuery(undefined, { pollingInterval: 60_000, skipPollingIfUnfocused: true });
  if (!query.data) return query.error && !query.isFetching
    ? <RequestState error={query.error} onRetry={query.refetch} />
    : <LoadingState label="Loading ShowingTime inbox…" variant="table" />;
  return (
    <>
      {query.error && <p className="refresh-error" role="alert">Couldn’t refresh ShowingTime. Showing the last loaded results.</p>}
      {query.data.items.length ? <ul className="management-items">{query.data.items.map((message) => (
        <li className="management-item" key={message.id}>
          <div>
            <h2>{message.subject}</h2><p className="muted">{[message.address, message.mls && 'MLS ' + message.mls, formatLastSignIn(message.createdAt)].filter(Boolean).join(' · ')}</p>
            {message.parsed?.comments && <p className="item-body">{message.parsed.comments}</p>}
          </div>
          <ActionMenu label={'Actions for ' + message.subject}>{(close) => (
            <button type="button" disabled={!listings.length} onClick={() => { close(); open('assign', { message, listings }); }}>
              <CalendarCheck size={16} /> Assign to listing
            </button>
          )}</ActionMenu>
        </li>
      ))}</ul> : <p className="request-state">No unmatched ShowingTime messages.</p>}
    </>
  );
}

export default function ListingsPage() {
  const dispatch = useDispatch();
  const query = useGetListingsQuery();
  const agents = useGetListingAgentsQuery();
  const [params, setParams] = useSearchParams();
  const detail = params.get('listing');
  const inbox = params.get('view') === 'showingtime';
  const canLimits = useSelector((state) => can(state.auth.user, 'cma.manage'));
  const limits = canLimits && params.get('view') === 'cma-limits';
  const search = params.get('q') || '';
  const status = params.get('status') || '';
  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }
  const open = (action, target) => dispatch(openModal({ scope, action, ...target }));

  return (
    <>
      {detail ? <ListingDetail id={detail} onClose={() => filter('listing', '')} open={open} /> : (
        <ManagementList title="Listings" description="Manage property listings and file unmatched ShowingTime messages." label="listings" query={query}
          primaryAction={<button className="primary" type="button" disabled={agents.isLoading} onClick={() => open('add', { agents: agents.data?.items || [] })}>
            <Building2 size={17} /> Create listing
          </button>}>
          {({ items }) => {
            const term = search.trim().toLowerCase();
            const visible = items.filter((item) => (!status || item.status === status) &&
              (!term || [item.address, item.sellerName, item.agentName].some((value) => value?.toLowerCase().includes(term))));
            return (
              <>
                <div className="management-filters page-actions">
                  <button type="button" aria-pressed={!inbox && !limits} onClick={() => filter('view', '')}>Listing directory</button>
                  <button type="button" aria-pressed={inbox} onClick={() => filter('view', 'showingtime')}>ShowingTime inbox</button>
                  {canLimits && <button type="button" aria-pressed={limits} onClick={() => filter('view', 'cma-limits')}>CMA limits</button>}
                </div>
                {limits ? <CmaLimitsPanel /> : inbox ? <ShowingInbox listings={items} open={open} /> : (
                  <>
                    <div className="management-filters management-filter-grid">
                      <label>Search listings<input value={search} type="search" onChange={(event) => filter('q', event.target.value)} /></label>
                      <label>Status<select value={status} onChange={(event) => filter('status', event.target.value)}>
                        <option value="">All statuses</option>{statuses.map((value) => <option key={value}>{value}</option>)}
                      </select></label>
                    </div>
                    {visible.length ? <PaginatedTable label="Listing directory" rows={visible}>
                      {(pageRows) => <table>
                        <thead><tr><th>#</th><th>Address</th><th>Status</th><th>Agent</th><th>Price</th><th>Showings</th><th>Launch steps</th><th className="actions-column">Actions</th></tr></thead>
                        <tbody>{pageRows.map((listing) => (
                          <tr key={listing.id}>
                            <td>{visible.indexOf(listing) + 1}</td>
                            <th scope="row">{listing.address}<p className="muted">{listing.sellerName}</p></th>
                            <td>{listing.status}</td><td>{listing.agentName}</td><td>{listing.price || '—'}</td><td>{listing.showings}</td>
                            <td>{listing.stepsDone} / {listing.stepsTotal}</td>
                            <td className="actions-column"><ActionMenu label={'Actions for ' + listing.address}>{(close) => (
                              <button type="button" onClick={() => { close(); filter('listing', listing.id); }}>View details</button>
                            )}</ActionMenu></td>
                          </tr>
                        ))}</tbody>
                      </table>}
                    </PaginatedTable> : <p className="request-state">{items.length ? 'No listings match these filters.' : 'No listings yet.'}</p>}
                  </>
                )}
              </>
            );
          }}
        </ManagementList>
      )}
      <ManagementDialog scope={scope} tag={['Listings', 'ShowingInbox']} actions={actions}
        onComplete={({ action }) => { if (action === 'remove') filter('listing', ''); }} />
    </>
  );
}
