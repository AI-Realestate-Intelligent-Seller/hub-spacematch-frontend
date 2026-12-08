import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';
import LoadingState from '../common/LoadingState';
import RequestState from '../common/RequestState';

export const number = new Intl.NumberFormat();

export function MetricCard({ label, value, detail, Icon, to, tone, query }) {
  return (
    <Link to={to} className={'panel dashboard-metric ' + tone}>
      <div className="dashboard-metric-top">
        <span className="dashboard-icon"><Icon size={20} aria-hidden="true" /></span>
        <ArrowUpRight size={17} aria-hidden="true" />
      </div>
      <p>{label}</p>
      <strong>{value === undefined ? <span className="dashboard-placeholder" aria-label={query.isError ? 'Unavailable' : 'Loading'}>{query.isError ? '—' : ''}</span> : number.format(value)}</strong>
      <small>{value === undefined ? (query.isError ? 'Data unavailable' : 'Loading…') : detail}</small>
    </Link>
  );
}

export function DashboardPanel({ title, subtitle, link, linkLabel, query, children }) {
  return (
    <section className="panel dashboard-panel">
      <header className="dashboard-panel-heading">
        <div><h2>{title}</h2><p>{subtitle}</p></div>
        {link && <Link to={link}>{linkLabel}<ArrowUpRight size={16} aria-hidden="true" /></Link>}
      </header>
      {query && !query.data ? (
        query.isError && !query.isFetching
          ? <RequestState error={query.error} onRetry={query.refetch} />
          : <LoadingState label={'Loading ' + title.toLowerCase() + '…'} />
      ) : children}
      {query?.data && query.isError && <p className="dashboard-stale" role="status">Showing the last available results.</p>}
    </section>
  );
}

export function ActivityChart({ weeks }) {
  const [selected, setSelected] = useState(null);
  if (!weeks.length) return <p className="dashboard-empty">No weekly activity has been recorded yet.</p>;

  const peak = Math.max(1, ...weeks.flatMap(({ inHub, didSomething }) => [inHub, didSomething]));
  const step = Math.ceil(peak / 4);
  const max = step * 4;
  const active = weeks.find((week) => week.weekStart === selected) ?? weeks.at(-1);

  return (
    <div className="activity-chart">
      <div className="activity-summary" aria-live="polite">
        <strong>{active.label}</strong>
        <span><i className="chart-key opened" /> {number.format(active.inHub)} opened</span>
        <span><i className="chart-key worked" /> {number.format(active.didSomething)} took action</span>
      </div>
      <div className="activity-plot">
        <div className="activity-scale" aria-hidden="true">{[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{number.format(tick * step)}</span>)}</div>
        <div className="activity-columns" style={{ '--weeks': weeks.length }}>
          {weeks.map((week) => (
            <button key={week.weekStart} type="button" className="activity-week" aria-pressed={active === week}
              aria-label={week.label + ', ' + week.inHub + ' opened, ' + week.didSomething + ' took action'}
              onFocus={() => setSelected(week.weekStart)} onClick={() => setSelected(week.weekStart)}>
              <span className="activity-bars" aria-hidden="true">
                <span className="activity-bar opened" style={{ height: week.inHub / max * 100 + '%' }} />
                <span className="activity-bar worked" style={{ height: week.didSomething / max * 100 + '%' }} />
              </span>
              <span className="activity-label" aria-hidden="true">{week.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ListingChart({ rows }) {
  if (!rows.some(({ value }) => value)) return <p className="dashboard-empty">No listings to display yet.</p>;
  const max = Math.max(...rows.map(({ value }) => value));
  return (
    <ul className="dashboard-bars">
      {rows.map(({ label, value, color }) => (
        <li key={label}>
          <div><span>{label}</span><strong>{number.format(value)}</strong></div>
          <div className="dashboard-bar-track" aria-hidden="true">
            <span style={{ width: value / max * 100 + '%', background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function AccountChart({ rows }) {
  const total = rows.reduce((sum, item) => sum + item.value, 0);
  if (!total) return <p className="dashboard-empty">No active accounts to break down by role.</p>;

  let start = 0;
  const stops = rows.filter(({ value }) => value).map(({ value, color }) => {
    const end = start + value / total * 100;
    const stop = color + ' ' + start + '% ' + end + '%';
    start = end;
    return stop;
  });

  return (
    <div className="dashboard-roles">
      <div className="dashboard-donut" style={{ background: 'conic-gradient(' + stops.join(', ') + ')' }} aria-hidden="true">
        <div><strong>{number.format(total)}</strong><span>active accounts</span></div>
      </div>
      <ul>{rows.map(({ label, value, color }) => (
        <li key={label}><i className="chart-key" style={{ background: color }} aria-hidden="true" /><span>{label}</span><strong>{number.format(value)}</strong></li>
      ))}</ul>
    </div>
  );
}

export function WorkQueue({ items }) {
  return (
    <ul className="dashboard-queue">
      {items.map(({ label, value, description, to, Icon, query }) => (
        <li key={label}>
          <Link to={to}>
            <span className="dashboard-icon"><Icon size={18} aria-hidden="true" /></span>
            <span className="queue-label"><strong>{label}</strong><small>{description}</small></span>
            <span className={'queue-count' + (value > 0 ? ' queue-count-open' : '')}>
              {value === undefined ? (query.isError ? 'Unavailable' : 'Loading…') : number.format(value)}
            </span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
