import PaginatedTable from '../components/common/PaginatedTable';
import { MailPlus, Send, X } from 'lucide-react';
import { linkResult } from '../components/common/linkResult';
import { useDispatch } from 'react-redux';
import ActionMenu from '../components/common/ActionMenu';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetInvitationsQuery } from '../services/adminApi';
import { managementRequests } from '../services/apiRequests';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn, roleLabels } from '../utils/users';
import { useEffect, useState } from 'react';
import { brokerLabel, usersApi } from '@/lib/authApi';

// Agents can be invited straight into a broker's brokerage.
function BrokerField() {
  const [brokers, setBrokers] = useState([]);
  useEffect(() => { usersApi.brokers().then(setBrokers).catch(() => {}); }, []);
  if (!brokers.length) return null;
  return (
    <label>Broker (agents only)<select name="brokerId" defaultValue="">
      <option value="">No broker</option>
      {brokers.map((b) => <option key={b.id} value={b.id}>{brokerLabel(b)}</option>)}
    </select></label>
  );
}

const scope = 'invitations';
const actions = {
  invite: {
    title: 'Create an invitation',
    label: 'Create invitation',
    describe: () => 'We email them a one-time link to choose their password and join the Hub with this role.',
    success: 'Invitation sent.',
    fields: () => (
      <>
        <label>Full name<input autoFocus name="name" maxLength={120} placeholder="Used in the welcome email" /></label>
        <label>Work email<input name="email" type="email" maxLength={254} required /></label>
        <label>Role<select name="role" defaultValue="agent">
          {Object.entries(roleLabels).map(([role, label]) => <option key={role} value={role}>{label}</option>)}
        </select></label>
        <BrokerField />
        <label>Note <textarea name="note" maxLength={500} rows={3} /></label>
      </>
    ),
    request: (_target, form) => ({
      url: managementRequests.invitations, method: 'POST',
      data: {
        email: form.get('email').trim().toLowerCase(), role: form.get('role'), name: form.get('name').trim() || undefined, note: form.get('note').trim(),
        ...(form.get('role') === 'agent' && form.get('brokerId') ? { brokerId: form.get('brokerId') } : {}),
      },
    }),
    result: (response) => linkResult(response),
  },
  resend: {
    title: 'Resend invitation?',
    label: 'Resend invitation',
    describe: ({ email }) => 'Email ' + email + ' a new invite link. The previous link stops working.',
    success: 'Invitation sent again.',
    request: ({ email }) => ({ url: managementRequests.invitation(email) + '/resend', method: 'POST' }),
    result: (response, target) => linkResult({ ...response, email: target.email }),
  },
  revoke: {
    title: 'Revoke invitation?',
    label: 'Revoke invitation',
    danger: true,
    describe: ({ email }) => 'This removes the role reserved for ' + email + ' and their invite link stops working.',
    success: 'Invitation revoked.',
    request: ({ email }) => ({ url: managementRequests.invitation(email), method: 'DELETE' }),
  },
};

export default function InvitationsPage() {
  const dispatch = useDispatch();
  const query = useGetInvitationsQuery();
  const open = (action, email) => dispatch(openModal({ scope, action, email }));

  return (
    <>
      <ManagementList title="Invitations" description="Email people a link to join the Hub. They choose their own password, add their details and get a short tour." label="invitations" query={query}
        primaryAction={<button className="primary" type="button" onClick={() => open('invite')}><MailPlus size={17} /> Invite user</button>}>
        {({ items }) => items.length ? (
          <PaginatedTable label="Invitation list" rows={items}>
            {(pageRows) => <table>
              <thead><tr><th>Email</th><th>Role</th><th>Status</th><th>Created</th><th className="actions-column">Actions</th></tr></thead>
              <tbody>{pageRows.map((item) => (
                <tr key={item.email}>
                  <th scope="row"><strong>{item.name || item.email}</strong>{item.name && <p className="muted">{item.email}</p>}{item.note && <p className="muted">{item.note}</p>}</th>
                  <td>{roleLabels[item.role]}</td>
                  <td>{item.revokedAt ? 'Revoked' : item.acceptedAt ? 'Accepted' : 'Pending'}</td>
                  <td>{formatLastSignIn(item.createdAt)}</td>
                  <td className="actions-column">{!item.revokedAt && !item.acceptedAt && (
                    <ActionMenu label={'Actions for ' + item.email}>{(close) => (<>
                      <button type="button" onClick={() => { close(); open('resend', item.email); }}>
                        <Send size={16} /> Resend invitation
                      </button>
                      <button type="button" className="danger-text" onClick={() => { close(); open('revoke', item.email); }}>
                        <X size={16} /> Revoke invitation
                      </button>
                    </>)}</ActionMenu>
                  )}</td>
                </tr>
              ))}</tbody>
            </table>}
          </PaginatedTable>
        ) : <p className="request-state">No invitations yet.</p>}
      </ManagementList>
      <ManagementDialog scope={scope} tag="Invitations" actions={actions} />
    </>
  );
}
