import { useState } from 'react';

const PAGE_SIZES = [10, 25, 50];

export default function PaginatedTable({ label, rows, children }) {
  const [pageSize, setPageSize] = useState(25);
  const [requestedPage, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  if (page !== requestedPage) setPage(page);

  const start = (page - 1) * pageSize;
  const end = Math.min(start + pageSize, rows.length);

  return (
    <div className="paginated-table">
      <div className="table-scroll" role="region" aria-label={label} tabIndex={0}>
        {children(rows.slice(start, end))}
      </div>
      {rows.length > PAGE_SIZES[0] && (
        <nav className="table-pagination" aria-label={label + ' pagination'}>
          <span role="status">{start + 1}–{end} of {rows.length}</span>
          <div className="table-pagination-controls">
            <label>
              Rows per page
              <select value={pageSize} onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}>
                {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => setPage(page - 1)} disabled={page === 1}>Previous</button>
            <button type="button" onClick={() => setPage(page + 1)} disabled={page === pageCount}>Next</button>
          </div>
        </nav>
      )}
    </div>
  );
}
