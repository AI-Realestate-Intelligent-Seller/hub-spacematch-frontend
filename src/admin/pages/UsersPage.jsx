import { RefreshCw, Search, UsersRound } from 'lucide-react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router';
import RequestState from '../components/common/RequestState';
import LoadingState, { Spinner } from '../components/common/LoadingState';
import UserTable from '../components/users/UserTable';
import { useGetUsersQuery } from '../services/adminApi';
import { roleLabels } from '../utils/users';

export default function UsersPage() {
  const [params, setParams] = useSearchParams();
  const currentUserId = useSelector((state) => state.auth.user.id);
  const { data, error, isFetching, refetch } = useGetUsersQuery();
  const query = params.get('q') || '';
  const role = Object.hasOwn(roleLabels, params.get('role')) ? params.get('role') : '';
  const status = ['active', 'removed', 'deletion'].includes(params.get('status')) ? params.get('status') : '';
  const search = query.trim().toLowerCase();
  const users = data?.items.filter((user) => (
    (!role || user.role === role) &&
    (!status || (status === 'deletion' ? !!user.deletionRequestedAt : user.status === status)) &&
    (!search || [user.name, user.email].some((value) => value?.toLowerCase().includes(search)))
  ));

  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  return (
    <>
      <header className="page-header">
        <div><h1>Users</h1><p className="muted">Manage account roles and workspace access.</p>
          {data?.items.some((u) => u.deletionRequestedAt) && !status && (
            <p><button type="button" className="link" onClick={() => filter('status', 'deletion')}>
              {data.items.filter((u) => u.deletionRequestedAt).length} account deletion request(s) waiting
            </button></p>
          )}
        </div>
        <button type="button" onClick={refetch} disabled={isFetching}>
          {isFetching ? <Spinner /> : <RefreshCw size={16} aria-hidden="true" />}
          {isFetching ? (data ? 'Refreshing…' : 'Loading…') : 'Refresh'}
        </button>
      </header>
      <section className="panel" aria-label="User management">
        <div className="filters">
          <label className="search-field">Search users
            <span><Search size={17} aria-hidden="true" />
              <input type="search" placeholder="Search by name or email" value={query}
                onChange={(event) => filter('q', event.target.value)} />
            </span>
          </label>
          <label>Role
            <select value={role} onChange={(event) => filter('role', event.target.value)}>
              <option value="">All roles</option>
              {Object.entries(roleLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label>Status
            <select value={status} onChange={(event) => filter('status', event.target.value)}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="removed">Removed</option>
              <option value="deletion">Deletion requested</option>
            </select>
          </label>
        </div>
        {!users ? (
          error && !isFetching
            ? <RequestState error={error} onRetry={refetch} />
            : <LoadingState label="Loading users…" variant="table" />
        ) : (
          <>
            {error && !isFetching && <div className="refresh-error" role="alert">
              Couldn’t refresh users. Showing the last loaded results.
            </div>}
            {users.length ? <UserTable users={users} currentUserId={currentUserId} /> : (
              <div className="request-state empty-state">
                <span className="icon-tile" aria-hidden="true"><UsersRound size={21} /></span>
                <h2>{data.items.length ? 'No matching accounts' : 'No user accounts yet'}</h2>
                {data.items.length > 0 && <p className="muted">Try another search or clear the filters.</p>}
                {(query || role || status) && <button type="button" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}
              </div>
            )}
            <div className="table-footer" role="status">
              {isFetching ? 'Updating accounts…' : `Showing ${users.length} of ${data.items.length} accounts`}
            </div>
          </>
        )}
      </section>
    </>
  );
}
