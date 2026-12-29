import { RefreshCw } from 'lucide-react';
import LoadingState, { Spinner } from './LoadingState';
import RequestState from './RequestState';

export default function ManagementList({ title, description, label, query, primaryAction, intro, summary, children }) {
  const { data, error, isFetching, refetch } = query;
  return (
    <>
      <header className="page-header">
        <div><h1>{title}</h1><p className="muted">{description}</p></div>
        <div className="page-actions">
          <button type="button" onClick={refetch} disabled={isFetching}>
            {isFetching ? <Spinner /> : <RefreshCw size={16} aria-hidden="true" />}
            {isFetching ? (data ? 'Refreshing…' : 'Loading…') : 'Refresh'}
          </button>
          {primaryAction}
        </div>
      </header>
      {intro}
      {data && summary?.(data)}
      <section className="panel list-panel" aria-label={title}>
        {!data && (error && !isFetching
          ? <RequestState error={error} onRetry={refetch} />
          : <LoadingState label={'Loading ' + label + '…'} variant="table" />
        )}
        {data && (
          <>
            {error && !isFetching && <div className="refresh-error" role="alert">Couldn’t refresh {label}. Showing the last loaded results.</div>}
            {children(data)}
          </>
        )}
      </section>
    </>
  );
}
