import { AlertTriangle, CheckCircle2, CircleDollarSign, MessageSquareText, Settings } from 'lucide-react';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetAssistantActionsQuery, useGetAssistantSettingsQuery, useGetAssistantUsageQuery } from '../services/assistantApi';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn } from '../utils/users';

const STATUS = {
  pending: ['Waiting for confirm', 'info'], running: ['Running', 'info'], done: ['Done', 'ok'],
  failed: ['Failed', 'bad'], cancelled: ['Cancelled', 'neutral'], expired: ['Not confirmed', 'neutral'],
};
const views = {
  all: ['All actions', () => true],
  done: ['Done', (r) => r.status === 'done'],
  failed: ['Failed', (r) => r.status === 'failed'],
  declined: ['Not done', (r) => r.status === 'cancelled' || r.status === 'expired'],
  usage: ['Usage by person', null],
};
const money = (n) => (n == null ? '—' : '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const tokens = (n) => (n >= 1_000_000 ? (n / 1_000_000).toFixed(1) + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(n));

const LIMITS = [
  ['messagesPerDay', 'Messages per day', 'Questions one person can ask in 24 hours.'],
  ['chatsPerDay', 'New chats per day', 'How many new chats (sessions) one person can start in 24 hours.'],
  ['messagesPerChat', 'Messages per chat', 'After this many, they start a new chat. Long chats cost more per question.'],
];

function Count({ name, label, hint, rules, ...props }) {
  return (
    <label className="span-2">{label}
      <input name={name} type="number" inputMode="numeric" min="1" max="10000" step="1" placeholder="No limit" defaultValue={rules[name] ?? ''} {...props} />
      <span className="field-hint">{hint}</span>
    </label>
  );
}

const SITE_MODES = [
  ['any', 'Any site'],
  ['only', 'Only these sites'],
  ['block', 'Any site except these'],
];

/** "https://www.Zillow.com/homes/" → "www.zillow.com": the site name Anthropic expects (it covers subdomains). */
const siteName = (raw) => raw.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^\*\./, '').split(/[/?#]/)[0].replace(/:\d+$/, '');
const sitesFrom = (text) => [...new Set(String(text ?? '').split(/[\s,]+/).map(siteName).filter(Boolean))];

function SettingsFields({ rules }) {
  const [limitsOn, setLimitsOn] = useState(rules.limitsOn);
  const [webSearch, setWebSearch] = useState(rules.webSearch);
  const [webFetch, setWebFetch] = useState(rules.webFetch);
  const [sandbox, setSandbox] = useState(rules.sandbox ?? true);
  const [sitesMode, setSitesMode] = useState(rules.sitesMode ?? 'any');
  return (
    <div className="management-stack">
      <section className="form-section">
        <label className="check-label"><input type="checkbox" name="limitsOn" checked={limitsOn} onChange={(e) => setLimitsOn(e.target.checked)} /> Limit how much each person can use Kohda</label>
        {limitsOn ? (
          <div className="form-grid settings-fields">
            {LIMITS.map(([name, label, hint]) => <Count key={name} name={name} label={label} hint={hint} rules={rules} />)}
          </div>
        ) : <p className="field-hint settings-fields">Off: everyone can ask as much as they like.</p>}
      </section>
      <section className="form-section">
        <label className="check-label"><input type="checkbox" name="webSearch" checked={webSearch} onChange={(e) => setWebSearch(e.target.checked)} /> Allow web search</label>
        {webSearch ? (
          <>
            <p className="field-hint settings-fields">Kohda can look up current outside information, like interest rates or local news. $10 per 1,000 searches, plus the text it reads.</p>
            <div className="form-grid settings-fields">
              <Count name="searchesPerQuestion" label="Searches per question" hint="From 1 to 10." rules={rules} max="10" placeholder="3" required />
              <Count name="searchesPerDay" label="Searches per person per day" hint="After this, Kohda answers without the web." rules={rules} />
            </div>
          </>
        ) : <p className="field-hint settings-fields">Off: Kohda answers from the Hub and what it already knows.</p>}
      </section>
      <section className="form-section">
        <label className="check-label"><input type="checkbox" name="webFetch" checked={webFetch} onChange={(e) => setWebFetch(e.target.checked)} /> Allow reading web pages</label>
        {webFetch ? (
          <>
            <p className="field-hint settings-fields">Kohda can read a whole page: a link someone pastes, or a page its search found. No fee per page, only the text it reads (at most about 25,000 words' worth per page). Links inside Hub data, like a lead's message, are never opened.</p>
            <div className="form-grid settings-fields">
              <Count name="fetchesPerQuestion" label="Pages per question" hint="From 1 to 10." rules={rules} max="10" placeholder="3" required />
            </div>
          </>
        ) : <p className="field-hint settings-fields">Off: Kohda can't open links.</p>}
      </section>
      {(webSearch || webFetch) && (
        <section className="form-section">
          <label className="span-2">Which sites Kohda may use
            <select name="sitesMode" value={sitesMode} onChange={(e) => setSitesMode(e.target.value)}>
              {SITE_MODES.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
            <span className="field-hint">For both searching and reading pages.</span>
          </label>
          {sitesMode !== 'any' && (
            <label className="span-2">{sitesMode === 'only' ? 'Sites Kohda may use' : 'Sites Kohda must not use'}
              <textarea name="sites" rows="4" required defaultValue={(rules.sites ?? []).join('\n')} placeholder={'freddiemac.com\nchicago.gov'} />
              <span className="field-hint">One per line, like zillow.com. A site includes its subdomains (zillow.com covers www.zillow.com). Up to 100.{sitesMode === 'only' ? ' Kohda finds and reads nothing else, so keep the list broad enough.' : ''}</span>
            </label>
          )}
        </section>
      )}
      <section className="form-section">
        <label className="check-label"><input type="checkbox" name="sandbox" checked={sandbox} onChange={(e) => setSandbox(e.target.checked)} /> Allow the sandbox (running code)</label>
        {sandbox
          ? <p className="field-hint settings-fields">Kohda can run code in a private, short-lived Anthropic computer (no internet, no Hub access) to do math, make charts and files (CSV, Excel, PDF), and hand the files over in the chat. Anthropic's copies are deleted afterwards and the sandbox is wiped within about an hour. Billed by sandbox time after the free hours (about 5¢ an hour).</p>
          : <p className="field-hint settings-fields">Off: Kohda can't run code or make files that way.</p>}
      </section>
      {rules.updatedAt && <p className="field-hint">Last saved by {rules.updatedBy}, {formatLastSignIn(rules.updatedAt)}.</p>}
    </div>
  );
}

const actions = {
  settings: {
    title: 'Kohda settings', label: 'Save settings', success: 'Kohda settings saved.', wide: true,
    describe: () => 'These apply to everyone, from their next question. Leave a number empty for no limit.',
    fields: ({ rules }) => <SettingsFields rules={rules} />,
    request: ({ rules }, form) => {
      // A switched-off section keeps the numbers it had.
      const number = (name) => (form.has(name) ? (form.get(name) === '' ? null : Number(form.get(name))) : rules[name]);
      const data = {
        limitsOn: form.has('limitsOn'), messagesPerDay: number('messagesPerDay'), chatsPerDay: number('chatsPerDay'), messagesPerChat: number('messagesPerChat'),
        webSearch: form.has('webSearch'), searchesPerQuestion: number('searchesPerQuestion'), searchesPerDay: number('searchesPerDay'),
        webFetch: form.has('webFetch'), fetchesPerQuestion: number('fetchesPerQuestion') ?? 3,
        sandbox: form.has('sandbox'),
        sitesMode: form.has('sitesMode') ? form.get('sitesMode') : (rules.sitesMode ?? 'any'),
        sites: form.has('sites') ? sitesFrom(form.get('sites')) : (rules.sites ?? []),
      };
      if (data.sitesMode !== 'any' && !data.sites.length) throw new Error('List at least one site, or choose "Any site".');
      if (data.sites.length > 100) throw new Error('List at most 100 sites.');
      if (data.limitsOn && LIMITS.every(([name]) => data[name] === null)) throw new Error('Fill in at least one limit, or switch the limits off.');
      return { url: '/assistant/admin/settings', method: 'PUT', data };
    },
  },
};

export default function AssistantPage() {
  const dispatch = useDispatch();
  const settings = useGetAssistantSettingsQuery();
  const query = useGetAssistantActionsQuery();
  const usage = useGetAssistantUsageQuery(30);
  const [params, setParams] = useSearchParams();
  const view = views[params.get('view')] ? params.get('view') : 'all';
  const u = usage.data;

  return (
    <>
    <ManagementList title="Kohda" label="Kohda actions" query={query}
      description="Everything Kohda offered to change for someone, and whether they confirmed it. Kohda only acts after the person presses Confirm, with that person's own access."
      primaryAction={(
        <button type="button" className="primary" disabled={!settings.data} title={settings.isError ? settings.error.message : undefined}
          onClick={() => dispatch(openModal({ scope: 'kohda', action: 'settings', rules: settings.data }))}>
          <Settings size={16} aria-hidden="true" />Settings
        </button>
      )}
      summary={(data) => (
        <Metrics label="Kohda, last 30 days" items={[
          { label: 'Questions asked', value: u ? u.totals.questions : '…', Icon: MessageSquareText, hint: 'Last 30 days' },
          { label: 'Actions run', value: u ? u.totals.actionsRun : '…', Icon: CheckCircle2, hint: 'Confirmed by the person' },
          { label: 'Failed actions', value: data.rows.filter(views.failed[1]).length, Icon: AlertTriangle, hint: 'The Hub refused them' },
          { label: 'Estimated cost', value: u ? money(u.totals.cost) : '…', Icon: CircleDollarSign, hint: u ? u.model : null },
        ]} />
      )}>
      {(data) => (
        <>
          {u && !u.enabled && <p className="page-note warn">Kohda is off: set KOHDA_ANTHROPIC_API_KEY on the Kohda service (or ASSISTANT_ANTHROPIC_API_KEY on the backend when Kohda isn't connected).</p>}
          <div className="toolbar">
            <Segmented label="Kohda views" value={view} onChange={(next) => setParams(next === 'all' ? {} : { view: next }, { replace: true })}
              options={Object.entries(views).map(([key, [text, test]]) => [key, text, test ? data.rows.filter(test).length : u?.people.length])} />
          </div>
          {view === 'usage' ? (
            <DataTable label="Kohda usage by person" rows={u?.people ?? []} rowKey={(r) => r.email} rowLabel={(r) => r.name}
              empty={usage.isFetching ? 'Loading…' : 'Nobody has asked Kohda anything in the last 30 days.'}
              columns={[
                { header: 'Person', cell: (r) => <Cell main={r.name} sub={r.email} /> },
                { header: 'Questions', align: 'end', cell: (r) => r.questions },
                { header: 'Tokens in / out', align: 'end', cell: (r) => <Cell main={tokens(r.input + r.cacheRead + r.cacheWrite) + ' / ' + tokens(r.output)} sub={r.cacheRead ? tokens(r.cacheRead) + ' from cache' : null} /> },
                { header: 'Web searches', align: 'end', cell: (r) => r.searches ?? 0 },
                { header: 'Est. cost', align: 'end', cell: (r) => money(r.cost) },
              ]} />
          ) : (
            <DataTable label="Kohda actions" rows={data.rows.filter(views[view][1])} rowKey={(r) => r.id} rowLabel={(r) => r.label}
              empty="No actions here yet."
              columns={[
                { header: 'Person', cell: (r) => <Cell main={r.userName} sub={r.userEmail} /> },
                { header: 'Action', className: 'wide', cell: (r) => <Cell main={r.summary} sub={[r.label, ...r.fields.map(([k, v]) => k + ': ' + v)].join(' · ')} /> },
                { header: 'Status', cell: (r) => <Badge tone={STATUS[r.status]?.[1] ?? 'neutral'}>{STATUS[r.status]?.[0] ?? r.status}</Badge> },
                { header: 'Result', className: 'wide', cell: (r) => (r.result ? <Cell main={r.result} /> : '—') },
                { header: 'When', className: 'nowrap', cell: (r) => <Cell main={formatLastSignIn(r.createdAt)} sub={r.decidedAt ? 'Decided ' + formatLastSignIn(r.decidedAt) : null} /> },
              ]} />
          )}
        </>
      )}
    </ManagementList>
    <ManagementDialog scope="kohda" tag="AssistantSettings" actions={actions} />
    </>
  );
}
