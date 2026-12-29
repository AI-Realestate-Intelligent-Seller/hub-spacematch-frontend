import { BellRing, Mail, Send, Smartphone, UsersRound } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { notificationRequests, useGetNotificationsOverviewQuery } from '../services/notificationsApi';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn } from '../utils/users';

const scope = 'notifications';
const views = {
  all: ['Everyone', () => true],
  on: ['Notifications on', (r) => r.devices > 0],
  off: ['Not on yet', (r) => r.devices === 0],
};

const actions = {
  remind: {
    title: 'Send an email reminder?',
    label: 'Send email',
    describe: ({ name, email }) => name + ' (' + email + ') gets an email asking them to turn on notifications, with a link to their settings.',
    request: ({ email }) => ({ url: notificationRequests.remind, method: 'POST', data: { email } }),
    result: (r) => ({
      title: r.emailSent ? 'Reminder sent' : 'The email didn’t go out',
      description: r.emailSent ? 'Emailed ' + r.email + '.' : r.emailError || 'Try again in a minute.',
      content: null,
    }),
  },
  send: {
    title: 'Send a notification',
    label: 'Send',
    describe: ({ name }) => name
      ? 'Goes to every device ' + name + ' turned on.'
      : 'Goes straight to people’s phones and browsers. Their muted kinds don’t apply to messages sent from here.',
    fields: ({ email }) => (
      <>
        {email ? <input type="hidden" name="to" value={email} /> : (
          <label>Send to<select name="to" defaultValue="everyone">
            <option value="everyone">Everyone</option>
            <option value="role:agent">Agents</option>
            <option value="role:ops">Office staff</option>
            <option value="role:admin">Admins</option>
          </select></label>
        )}
        <label>Title<input autoFocus name="title" maxLength={90} required /></label>
        <label>Message<textarea name="body" rows={3} maxLength={180} required /></label>
        <label>Opens page (optional)<input name="url" placeholder="/listings" pattern="/[^/].*|/" title="A Hub page, like /listings" /></label>
      </>
    ),
    request: (_target, form) => ({
      url: notificationRequests.send,
      method: 'POST',
      data: { to: form.get('to'), title: form.get('title').trim(), body: form.get('body').trim(), url: form.get('url').trim() },
    }),
    result: (r) => ({
      title: r.sent ? 'Notification sent' : 'Nothing was delivered',
      description: r.sent
        ? 'Delivered to ' + r.sent + ' of ' + r.devices + ' device' + (r.devices === 1 ? '' : 's') + ' (' + r.people + ' people).'
        : r.devices ? 'None of the ' + r.devices + ' devices accepted it. Old devices were removed.' : 'Nobody you picked has notifications on yet.',
      content: null,
    }),
  },
};

export default function NotificationsPage() {
  const dispatch = useDispatch();
  const query = useGetNotificationsOverviewQuery();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') || 'all';
  const open = (target = {}) => dispatch(openModal({ scope, action: 'send', ...target }));
  const remind = (r) => dispatch(openModal({ scope, action: 'remind', email: r.email, name: r.name }));

  return (
    <>
      <ManagementList title="Notifications" description="Phone and browser notifications. People turn them on in the Hub under Profile › Notifications." label="notifications" query={query}
        primaryAction={query.data?.configured && <button className="primary" type="button" onClick={() => open()}><Send size={17} /> Send notification</button>}
        summary={(data) => (
          <Metrics label="Notification totals" items={[
            { label: 'People with it on', value: data.totals.people, Icon: UsersRound, hint: 'of ' + data.totals.active + ' active' },
            { label: 'Devices', value: data.totals.devices, Icon: Smartphone },
            { label: 'Sending', value: data.configured ? 'On' : 'Off', Icon: BellRing, hint: data.configured ? 'Keys are set' : 'VAPID keys missing' },
          ]} />
        )}>
        {(data) => {
          const label = Object.fromEntries(data.categories.map((c) => [c.id, c.label]));
          const rows = data.rows.filter(views[view][1]);
          return (
            <>
              {!data.configured && <p className="page-note warn">Notifications can’t be sent yet. Add VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT to the backend settings.</p>}
              <div className="toolbar">
                <Segmented label="Notification views" value={view} onChange={(next) => setParams(next === 'all' ? {} : { view: next }, { replace: true })}
                  options={Object.entries(views).map(([key, [text, test]]) => [key, text, data.rows.filter(test).length])} />
              </div>
              <DataTable label="People and their notifications" rows={rows} rowKey={(r) => r.email} rowLabel={(r) => r.name}
                empty="Nobody here."
                actions={(r) => data.configured && ((close) => (
                  <>
                    <button type="button" disabled={!r.devices} title={r.devices ? undefined : 'Their notifications are off'}
                      onClick={() => { close(); open({ email: r.email, name: r.name }); }}><Send size={16} /> Send to {r.name}…</button>
                    <button type="button" disabled={r.devices > 0} title={r.devices ? 'Their notifications are already on' : undefined}
                      onClick={() => { close(); remind(r); }}><Mail size={16} /> Send email reminder</button>
                  </>
                ))}
                columns={[
                  { header: 'Person', cell: (r) => <Cell main={r.name} sub={r.email} /> },
                  { header: 'Role', cell: (r) => <Badge tone="neutral">{r.role}</Badge> },
                  { header: 'Current status', cell: (r) => r.devices > 0 ? <Badge tone="ok">Enabled</Badge> : <Badge tone="neutral">Disabled</Badge> },
                  { header: 'Devices', cell: (r) => r.devices
                    ? <Cell main={r.devices} sub={r.deviceNames.join(' · ')} />
                    : <span className="muted">None</span> },
                  { header: 'Last enabled', className: 'nowrap', cell: (r) => r.lastEnabledAt ? formatLastSignIn(r.lastEnabledAt) : <span className="muted">-</span> },
                  { header: 'Muted', className: 'wide', cell: (r) => r.muted.length
                    ? <span className="report-chips">{r.muted.map((m) => <Badge key={m} tone="warn">{label[m] ?? m}</Badge>)}</span>
                    : <span className="muted">Nothing</span> },
                  { header: 'Last alert', className: 'nowrap', cell: (r) => r.lastSentAt ? formatLastSignIn(r.lastSentAt) : <span className="muted">Never</span> },
                ]} />
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag="Notifications" actions={actions} />
    </>
  );
}
