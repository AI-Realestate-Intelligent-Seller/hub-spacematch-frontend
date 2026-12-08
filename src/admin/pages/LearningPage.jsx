import { Award, BadgeCheck, BadgeX, BookOpenCheck, CalendarRange, GraduationCap, Hourglass } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { learningRequests, useGetAcademyTeamQuery, useGetPlanTeamQuery } from '../services/learningApi';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn } from '../utils/users';

const scope = 'learning';
const trackTone = { certified: 'ok', ready: 'warn', in_progress: 'info', not_started: 'neutral' };
const trackLabel = { certified: 'Certified', ready: 'Ready to sign off', in_progress: 'In progress', not_started: 'Not started' };
const pct = (done, total) => (total ? Math.round((done / total) * 100) : 0);

const actions = {
  certify: {
    title: 'Sign off this track?', label: 'Certify', success: 'Track certified.',
    describe: ({ name, track }) => name + ' finished every module of “' + track.title + '” and passed the check (' + track.quiz?.best + '/' + track.quiz?.total + '). Certifying puts your name on it.',
    request: ({ email, track }) => ({ url: learningRequests.certify, method: 'PUT', data: { email, trackId: track.id, on: true } }),
  },
  uncertify: {
    title: 'Remove the sign-off?', label: 'Remove', danger: true, success: 'Sign-off removed.',
    describe: ({ name, track }) => name + '’s “' + track.title + '” goes back to “ready to sign off”. Signed off by ' + track.cert?.by + '.',
    request: ({ email, track }) => ({ url: learningRequests.certify, method: 'PUT', data: { email, trackId: track.id, on: false } }),
  },
};

function Progress({ done, total }) {
  return (
    <span className="progress" title={done + ' of ' + total}>
      <span className="progress-bar"><span style={{ width: pct(done, total) + '%' }} /></span>
      <span className="progress-num">{done}/{total}</span>
    </span>
  );
}

function Academy() {
  const dispatch = useDispatch();
  const query = useGetAcademyTeamQuery();
  const [params, setParams] = useSearchParams();
  const filter = params.get('show') || 'all';
  const open = (action, row, track, close) => {
    close();
    dispatch(openModal({ scope, action, email: row.email, name: row.name, track }));
  };
  return (
    <ManagementList title="Academy & 90-day plan" description="Who’s working through SpaceMatch Academy and the 90-day plan. Sign off tracks once an agent is ready." label="Academy progress" query={query}
      summary={({ rows }) => (
        <Metrics label="Academy totals" items={[
          { label: 'Tracks ready to sign off', value: rows.reduce((n, r) => n + r.ready, 0), Icon: Hourglass },
          { label: 'Tracks certified', value: rows.reduce((n, r) => n + r.certified, 0), Icon: Award },
          { label: 'Agents started', value: rows.filter((r) => r.done > 0).length + ' / ' + rows.length, Icon: GraduationCap },
        ]} />
      )}>
      {({ rows }) => {
        const shown = rows.filter((r) => filter === 'ready' ? r.ready > 0 : filter === 'started' ? r.done > 0 : filter === 'none' ? r.done === 0 : true);
        return (
          <>
            <div className="toolbar">
              <Segmented label="Academy views" value={filter} onChange={(next) => setParams(next === 'all' ? { tab: 'academy' } : { tab: 'academy', show: next }, { replace: true })}
                options={[['all', 'All', rows.length], ['ready', 'Ready to sign off', rows.filter((r) => r.ready > 0).length], ['started', 'Started', rows.filter((r) => r.done > 0).length], ['none', 'Not started', rows.filter((r) => r.done === 0).length]]} />
            </div>
            <DataTable label="Academy progress" rows={shown} rowKey={(r) => r.email} rowLabel={(r) => r.name} empty="No agents here."
              actions={(r) => {
                const signable = r.tracks.filter((t) => t.status === 'ready' || t.status === 'certified');
                if (!signable.length) return null;
                return (close) => signable.map((t) => t.status === 'ready'
                  ? <button key={t.id} type="button" onClick={() => open('certify', r, t, close)}><BadgeCheck size={16} /> Certify “{t.title}”</button>
                  : <button key={t.id} className="danger-text" type="button" onClick={() => open('uncertify', r, t, close)}><BadgeX size={16} /> Remove “{t.title}” sign-off</button>);
              }}
              columns={[
                { header: 'Agent', cell: (r) => <Cell main={r.name} sub={r.updatedAt ? 'Active ' + formatLastSignIn(r.updatedAt) : 'Not started'} /> },
                { header: 'Modules', cell: (r) => <Progress done={r.done} total={r.total} /> },
                { header: 'Tracks', className: 'wide', cell: (r) => (
                  <span className="track-list">
                    {r.tracks.map((t) => (
                      <span key={t.id} className="track">
                        <Badge tone={trackTone[t.status]}>{t.title}</Badge>
                        <span className="cell-sub">{t.done}/{t.total}{t.quiz ? ' · check ' + t.quiz.best + '/' + t.quiz.total : ''}{t.cert ? ' · by ' + t.cert.by : ''}</span>
                      </span>
                    ))}
                  </span>
                ) },
                { header: 'Status', cell: (r) => r.ready ? <Badge tone="warn">{r.ready} to sign off</Badge> : r.certified ? <Badge tone="ok">{r.certified} certified</Badge> : <Badge tone={r.done ? 'info' : 'neutral'}>{r.done ? 'In progress' : 'Not started'}</Badge> },
              ]} />
            <p className="table-footer">{Object.entries(trackLabel).map(([key, label]) => <span key={key}><Badge tone={trackTone[key]}>{label}</Badge> </span>)}</p>
          </>
        );
      }}
    </ManagementList>
  );
}

function Plan() {
  const query = useGetPlanTeamQuery();
  return (
    <ManagementList title="Academy & 90-day plan" description="Who’s working through SpaceMatch Academy and the 90-day plan. Sign off tracks once an agent is ready." label="90-day plan progress" query={query}
      summary={({ rows }) => {
        const started = rows.filter((r) => r.done > 0);
        return (
          <Metrics label="90-day plan totals" items={[
            { label: 'Agents on the plan', value: started.length + ' / ' + rows.length, Icon: CalendarRange },
            { label: 'Average progress', value: (started.length ? Math.round(started.reduce((n, r) => n + pct(r.done, r.total), 0) / started.length) : 0) + '%', Icon: BookOpenCheck, hint: 'of agents who started' },
          ]} />
        );
      }}>
      {({ rows }) => (
        <DataTable label="90-day plan progress" rows={rows} rowKey={(r) => r.email} empty="No agents yet."
          columns={[
            { header: 'Agent', cell: (r) => <Cell main={r.name} sub={r.startedAt ? 'Started ' + formatLastSignIn(r.startedAt) : 'Not started'} /> },
            { header: 'Overall', cell: (r) => <Progress done={r.done} total={r.total} /> },
            ...(rows[0]?.levels ?? []).map((level, i) => ({
              header: level.title, cell: (r) => <Progress done={r.levels[i]?.done ?? 0} total={r.levels[i]?.total ?? 0} />,
            })),
            { header: 'Last activity', className: 'nowrap', cell: (r) => r.updatedAt ? formatLastSignIn(r.updatedAt) : <span className="muted">-</span> },
          ]} />
      )}
    </ManagementList>
  );
}

export default function LearningPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'academy';
  return (
    <>
      <div className="page-tabs">
        <Segmented label="Program" value={tab} onChange={(next) => setParams({ tab: next }, { replace: true })}
          options={[['academy', 'SpaceMatch Academy'], ['plan', '90-day plan']]} />
      </div>
      {tab === 'plan' ? <Plan /> : <Academy />}
      <ManagementDialog scope={scope} tag="Learning" actions={actions} />
    </>
  );
}
