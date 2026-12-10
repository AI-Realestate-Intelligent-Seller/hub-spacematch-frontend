import PaginatedTable from '../components/common/PaginatedTable';
import { BadgeCheck, BadgeX, Gauge, Link2, ListChecks, RefreshCw, TrendingUp, UserRoundX } from 'lucide-react';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import LoadingState from '../components/common/LoadingState';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import Modal from '../components/common/Modal';
import { growthRequests, useGetGrowthCardQuery, useGetGrowthTeamQuery } from '../services/growthApi';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn } from '../utils/users';

const scope = 'growth';
const PARTS = { S: 'Stake a claim', P: 'Prove it publicly', A: 'Appear everywhere', C: 'Cadence', E: 'Every lead in 5 min' };
const tone = { green: 'ok', yellow: 'warn', red: 'bad' };
const views = {
  all: ['All agents', () => true],
  red: ['Needs help', (a) => a.color === 'red'],
  yellow: ['Getting there', (a) => a.color === 'yellow'],
  green: ['Strong', (a) => a.color === 'green'],
  zillow: ['Zillow to verify', (a) => a.zillowReviews != null && !a.zillowVerified],
  notSetUp: ['Not set up', (a) => !a.setUp],
};
const staff = (data) => ({ url: growthRequests.staff, method: 'POST', data });

const actions = {
  verifyZillow: {
    title: 'Verify the Zillow review count?', label: 'Mark verified', success: 'Zillow count verified.',
    describe: ({ name, reviews }) => name + ' says ' + reviews + ' Zillow reviews. Check their Zillow profile first. Verified counts show as “(verified)” on their card.',
    request: ({ email }) => staff({ agentEmail: email, zillowVerified: true }),
  },
  unverifyZillow: {
    title: 'Remove the Zillow verification?', label: 'Remove', danger: true, success: 'Zillow count back to self-reported.',
    describe: ({ name }) => name + '’s Zillow count goes back to “self-reported”.',
    request: ({ email }) => staff({ agentEmail: email, zillowVerified: false }),
  },
  recheck: {
    title: 'Check this agent now?', label: 'Check now', success: 'Checked. The score is up to date.',
    describe: ({ name }) => 'Re-reads ' + name + '’s profiles (and Lofty, if connected) and updates the score. Allowed once every 10 minutes per agent.',
    request: ({ email }) => ({ url: growthRequests.recheck, method: 'POST', data: { agentEmail: email } }),
  },
  gbp: {
    title: 'Match a Google Business Profile', label: 'Save match', success: 'Business Profile matched. The score was re-checked.',
    describe: ({ name }) => 'Pick ' + name + '’s Business Profile from the ones team@ manages but that aren’t matched to an agent yet.',
    fields: ({ unmatched }) => (
      <label>Business Profile<select autoFocus name="gbpLocation" required defaultValue="">
        <option value="" disabled>Choose…</option>
        {unmatched.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
      </select></label>
    ),
    request: ({ email }, form) => staff({ agentEmail: email, gbpLocation: form.get('gbpLocation') }),
  },
  gbpUnlink: {
    title: 'Unlink the Business Profile?', label: 'Unlink', danger: true, success: 'Business Profile unlinked.',
    describe: ({ name }) => name + '’s Google reviews stop counting until a profile is matched again.',
    request: ({ email }) => staff({ agentEmail: email, gbpLocation: '' }),
  },
};

function Parts({ parts }) {
  if (!parts.length) return <span className="muted">-</span>;
  return (
    <span className="score-parts">
      {parts.map((p) => (
        <span key={p.key} title={PARTS[p.key] + ': ' + (p.got ?? '-') + ' of ' + p.max} className={p.got == null ? 'muted' : undefined}>
          <b>{p.key}</b> {p.got ?? '-'}/{p.max}
        </span>
      ))}
    </span>
  );
}

function AgentCard({ agent, onClose }) {
  const { data, error } = useGetGrowthCardQuery(agent.email);
  const score = data?.score;
  return (
    <Modal title={agent.name + ': Growth Score'} description={agent.email} onClose={onClose} wide>
      <div className="management-stack dialog-result">
        {!data && !error && <LoadingState label="Loading the card…" />}
        {error && <p className="error">Couldn’t load the card.</p>}
        {data && !score && <p className="muted">Not checked yet. Use “Check now”, or wait for Monday’s check.</p>}
        {score && <>
          <p><Badge tone={tone[score.color]}>{score.total} / 100</Badge> <span className="muted">Level {score.level} · checked {formatLastSignIn(data.checkedAt)}</span></p>
          <PaginatedTable label="Score parts" rows={score.parts}>
            {(pageRows) => <table className="data-table" aria-label="Score parts">
              <thead><tr><th>Part</th><th className="num">Score</th><th>What we saw</th></tr></thead>
              <tbody>{pageRows.map((p) => (
                <tr key={p.key}><td><strong>{p.key}</strong> {p.label}</td><td className="num">{p.got ?? '-'} / {p.max}</td><td><span className="cell-sub">{p.detail.join(' · ')}</span></td></tr>
              ))}</tbody>
            </table>}
          </PaginatedTable>
          {score.fixes.length > 0 && <>
            <h2 className="section-title-sm">Fixes, biggest first</h2>
            <ol className="fix-list">{score.fixes.map((f) => (
              <li key={f.id}><strong>{f.title}</strong> <span className="muted">(+{f.lost} points)</span><p className="cell-sub">{f.why}</p></li>
            ))}</ol>
          </>}
        </>}
        {data && <p className="cell-sub">
          {[data.niche && 'Niche: ' + data.niche, data.instagram && 'Instagram: ' + data.instagram, data.youtube && 'YouTube: ' + data.youtube,
            data.gbpTitle && 'Google: ' + data.gbpTitle].filter(Boolean).join(' · ') || 'The agent hasn’t added their profiles yet.'}
        </p>}
        <div className="dialog-actions"><button className="primary" type="button" onClick={onClose}>Done</button></div>
      </div>
    </Modal>
  );
}

export default function GrowthScorePage() {
  const dispatch = useDispatch();
  const query = useGetGrowthTeamQuery();
  const [params, setParams] = useSearchParams();
  const [viewing, setViewing] = useState(null);
  const view = params.get('view') || 'all';
  const open = (action, a, close, extra = {}) => {
    close();
    dispatch(openModal({ scope, action, email: a.email, name: a.name, reviews: a.zillowReviews, ...extra }));
  };

  return (
    <>
      <ManagementList title="Growth Score" description="Every agent’s online presence score, ranked. Agents only ever see their own." label="Growth Scores" query={query}
        summary={(data) => {
          const scored = data?.list.filter((a) => a.total != null) ?? [];
          return data && (
            <Metrics label="Growth Score totals" items={[
              { label: 'Team average', value: scored.length ? Math.round(scored.reduce((n, a) => n + a.total, 0) / scored.length) : '-', Icon: Gauge, hint: scored.length + ' of ' + data.list.length + ' scored' },
              { label: 'Need help (red)', value: data.list.filter(views.red[1]).length, Icon: TrendingUp },
              { label: 'Zillow counts to verify', value: data.list.filter(views.zillow[1]).length, Icon: BadgeCheck },
              { label: 'Not set up', value: data.list.filter(views.notSetUp[1]).length, Icon: UserRoundX, hint: data.gbp.invites + ' Google invites to accept' },
            ]} />
          );
        }}>
        {(data) => {
          if (!data) return <p className="request-state">Only admins and office staff can see the ranking.</p>;
          const rows = data.list.filter(views[view][1]);
          return (
            <>
              {data.gbp.unmatched.length > 0 && <p className="page-note warn">{data.gbp.unmatched.length} Google Business Profile(s) aren’t matched to an agent yet. Use “Match Business Profile” on the right agent.</p>}
              <div className="toolbar">
                <Segmented label="Growth views" value={view} onChange={(next) => setParams(next === 'all' ? {} : { view: next }, { replace: true })}
                  options={Object.entries(views).map(([key, [label, test]]) => [key, label, data.list.filter(test).length])} />
              </div>
              <DataTable label="Growth Score ranking" rows={rows} rowKey={(a) => a.email} rowLabel={(a) => a.name}
                empty="No agents here."
                actions={(a) => (close) => (
                  <>
                    <button type="button" onClick={() => { close(); setViewing(a); }}><ListChecks size={16} /> View card</button>
                    <button type="button" onClick={() => open('recheck', a, close)}><RefreshCw size={16} /> Check now</button>
                    {a.zillowReviews != null && (a.zillowVerified
                      ? <button type="button" onClick={() => open('unverifyZillow', a, close)}><BadgeX size={16} /> Unverify Zillow</button>
                      : <button type="button" onClick={() => open('verifyZillow', a, close)}><BadgeCheck size={16} /> Verify Zillow count…</button>)}
                    {data.gbp.unmatched.length > 0 && <button type="button" onClick={() => open('gbp', a, close, { unmatched: data.gbp.unmatched })}><Link2 size={16} /> Match Business Profile…</button>}
                    {a.gbp && <button className="danger-text" type="button" onClick={() => open('gbpUnlink', a, close)}><Link2 size={16} /> Unlink Business Profile</button>}
                  </>
                )}
                columns={[
                  { header: '#', align: 'end', cell: (a) => a.total != null ? data.list.indexOf(a) + 1 : '' },
                  { header: 'Agent', cell: (a) => <Cell main={a.name} sub={a.email} /> },
                  { header: 'Score', cell: (a) => a.total == null ? <span className="muted">Not checked</span> : (
                    <Cell main={<Badge tone={tone[a.color]}>{a.total}</Badge>}
                      sub={a.prev != null && a.prev !== a.total ? (a.total > a.prev ? '▲ ' : '▼ ') + Math.abs(a.total - a.prev) + ' vs last month' : null} />
                  ) },
                  { header: 'Parts', cell: (a) => <Parts parts={a.parts} /> },
                  { header: 'Biggest fix', className: 'wide', cell: (a) => a.topFix ?? <span className="muted">-</span> },
                  { header: 'Zillow', cell: (a) => a.zillowReviews == null ? <span className="muted">-</span>
                    : <Cell main={a.zillowReviews + ' reviews'} sub={a.zillowVerified ? 'Verified' : 'Self-reported'} /> },
                  { header: 'Set up', cell: (a) => (
                    <span className="report-chips">
                      <Badge tone={a.setUp ? 'ok' : 'neutral'}>{a.setUp ? 'Profiles added' : 'No profiles'}</Badge>
                      {a.gbp && <Badge tone="info">Google linked</Badge>}
                    </span>
                  ) },
                  { header: 'Checked', className: 'nowrap', cell: (a) => a.checkedAt ? formatLastSignIn(a.checkedAt) : <span className="muted">Never</span> },
                ]} />
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag="Growth" actions={actions} />
      {viewing && <AgentCard agent={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
