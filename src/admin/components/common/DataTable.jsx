import ActionMenu from './ActionMenu';
import PaginatedTable from './PaginatedTable';

/**
 * A plain data table.
 * columns: [{ header, cell(row) => node, className?, align?: 'end' }]
 * actions(row) => ((close) => buttons) | null: an ⋯ menu in the last column.
 * rowLabel(row): names the row for the ⋯ menu's screen-reader label.
 */
export default function DataTable({ label, columns, rows, rowKey = (row) => row.id, actions, rowLabel, empty, rowClass }) {
  if (!rows.length) return <div className="request-state empty-state">{empty}</div>;
  return (
    <PaginatedTable label={label} rows={rows}>
      {(pageRows) => <table className="data-table" aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => <th key={column.header} scope="col" className={column.align === 'end' ? 'num' : undefined}>{column.header}</th>)}
            {actions && <th scope="col" className="actions-column"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {pageRows.map((row) => {
            const menu = actions?.(row);
            return (
              <tr key={rowKey(row)} className={rowClass?.(row)}>
                {columns.map((column) => (
                  <td key={column.header} className={[column.className, column.align === 'end' && 'num'].filter(Boolean).join(' ') || undefined}>
                    {column.cell(row)}
                  </td>
                ))}
                {actions && <td className="actions-column">
                  {menu && <ActionMenu label={'Actions for ' + (rowLabel?.(row) ?? rowKey(row))}>{menu}</ActionMenu>}
                </td>}
              </tr>
            );
          })}
        </tbody>
      </table>}
    </PaginatedTable>
  );
}

/** Two-line cell: a main line and a muted line under it. */
export function Cell({ main, sub, children }) {
  return (
    <div className="cell">
      <span className="cell-main">{main}</span>
      {sub && <span className="cell-sub">{sub}</span>}
      {children}
    </div>
  );
}

/** A coloured status pill. tone: ok | warn | bad | info | neutral */
export function Badge({ tone = 'neutral', children }) {
  return <span className={'status tone-' + tone}>{children}</span>;
}

/** The row of figures above a list. items: [{ label, value, Icon, tone? }] */
export function Metrics({ label, items }) {
  return (
    <section className="metrics" aria-label={label}>
      {items.map(({ label: name, value, Icon, hint }) => (
        <div className="panel metric" key={name}>
          <span className="icon-tile"><Icon size={18} aria-hidden="true" /></span>
          <div><p className="muted">{name}</p><strong>{value}</strong>{hint && <span className="metric-hint">{hint}</span>}</div>
        </div>
      ))}
    </section>
  );
}

/** Segmented tabs for switching views inside a page. options: [[value, label, count?]] */
export function Segmented({ label, value, options, onChange }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([key, name, count]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
          {name}{count != null && <span className="count">{count}</span>}
        </button>
      ))}
    </div>
  );
}
