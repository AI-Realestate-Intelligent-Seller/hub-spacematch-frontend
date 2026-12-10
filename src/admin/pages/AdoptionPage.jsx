import PaginatedTable from '../components/common/PaginatedTable';
import { Activity, ChevronLeft, ChevronRight, MousePointer2, UserRoundCheck } from 'lucide-react';
import { useSearchParams } from 'react-router';
import LoadingState from '../components/common/LoadingState';
import RequestState from '../components/common/RequestState';
import { useGetAdoptionQuery } from '../services/adminApi';

const statuses = { active: 'Used it', opened: 'Looked only', away: 'Not this week', never: 'Never signed in' };
const chicagoDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'America/Chicago' });

export default function AdoptionPage() {
  const [params, setParams] = useSearchParams();
  const weekParam = Number(params.get('week'));
  const week = Number.isSafeInteger(weekParam) && weekParam > 0 && weekParam < Date.now() ? weekParam : undefined;
  const { currentData: data, error, isFetching, refetch } = useGetAdoptionQuery(week);
  const setWeek = (value) => setParams(value && value !== data.current ? { week: String(value) } : {});

  return (
    <>
      <header className="page-header">
        <div><h1>Adoption scoreboard</h1><p className="muted">Weekly Hub activity from Monday to Sunday, Chicago time.</p></div>
        {data && <div className="page-actions">
          <button type="button" aria-label="Previous week" onClick={() => setWeek(data.prevWeek)}><ChevronLeft size={17} /></button>
          <strong>{data.label}{data.inProgress ? ' so far' : ''}</strong>
          <button type="button" aria-label="Next week" disabled={!data.nextWeekStart} onClick={() => setWeek(data.nextWeekStart)}><ChevronRight size={17} /></button>
        </div>}
      </header>
      {!data && (error && !isFetching ? <RequestState error={error} onRetry={refetch} /> : <LoadingState label="Loading adoption scoreboard…" variant="cards" />)}
      {data && <Scoreboard data={data} />}
    </>
  );
}

function Scoreboard({ data }) {
  const { totals, rows, trend, actionMeta, trackingSince } = data;
  const areas = Object.entries(totals.areaPeople).sort((a, b) => b[1] - a[1]);
  const actionLabels = Object.fromEntries(actionMeta.map(({ key, label }) => [key, label]));
  const metrics = [
    { label: 'Agents who opened the Hub', value: totals.inHub + ' / ' + totals.agents, Icon: UserRoundCheck },
    { label: 'Agents who took an action', value: totals.didSomething, Icon: Activity },
    { label: 'Agents who have never signed in', value: totals.neverSignedIn, Icon: MousePointer2 },
  ];

  return (
    <div className="management-stack">
      <section className="metrics" aria-label="Weekly activity totals">
        {metrics.map(({ label, value, Icon }) => (
          <div className="panel metric" key={label}>
            <span className="icon-tile"><Icon size={20} aria-hidden="true" /></span>
            <div><p className="muted">{label}</p><strong>{value}</strong></div>
          </div>
        ))}
      </section>
      <div className="report-grid">
        <section className="panel report-panel">
          <h2>Weekly trend</h2>
          <PaginatedTable label="Weekly trend" rows={trend}>
            {(pageRows) => <table>
              <thead><tr><th>Week of</th><th>Opened</th><th>Took action</th></tr></thead>
              <tbody>{pageRows.map((entry) => (
                <tr key={entry.weekStart}><th scope="row">{entry.label}</th><td>{entry.inHub}</td><td>{entry.didSomething}</td></tr>
              ))}</tbody>
            </table>}
          </PaginatedTable>
        </section>
        <section className="panel report-panel">
          <h2>Hub areas used</h2>
          {areas.length ? <ul className="report-list">
            {areas.map(([area, people]) => <li key={area}><span>{area}</span><strong>{people} {people === 1 ? 'person' : 'people'}</strong></li>)}
          </ul> : <p className="muted">No page visits tracked this week.</p>}
          <div className="report-chips">{Object.entries(totals.byAction).map(([key, count]) => (
            <span className="status" key={key}>{count} {actionLabels[key] || key}</span>
          ))}</div>
        </section>
      </div>
      <section className="panel">
        <h2 className="section-title">Activity by team member</h2>
        {rows.length ? <PaginatedTable label="Activity by team member" rows={rows}>
          {(pageRows) => <table>
            <thead><tr><th>Team member</th><th>Status</th><th>Days in Hub</th><th>Last seen</th><th>Activity</th></tr></thead>
            <tbody>{pageRows.map((row) => (
              <tr key={row.email}>
                <th scope="row"><strong>{row.name}</strong><p className="muted">{row.email}</p></th>
                <td><span className={'status ' + (row.status === 'active' ? 'active' : '')}>{statuses[row.status]}</span></td>
                <td><span title={row.days.join(', ')}>{row.days.length} of 7</span></td>
                <td>{row.lastSeen ? chicagoDate.format(row.lastSeen) : 'Never'}</td>
                <td><div className="report-chips">
                  {Object.entries(row.areas).map(([label, count]) => <span className="status" key={label}>{label} × {count}</span>)}
                  {Object.entries(row.actions).map(([key, count]) => <span className="status" key={key}>{count} {actionLabels[key] || key}</span>)}
                  {!row.actionTotal && !Object.keys(row.areas).length && <span className="muted">No activity</span>}
                </div></td>
              </tr>
            ))}</tbody>
          </table>}
        </PaginatedTable> : <p className="request-state">No team activity for this week.</p>}
      </section>
      {trackingSince && <p className="muted">Hub page visits tracked since {chicagoDate.format(trackingSince)}.</p>}
    </div>
  );
}
