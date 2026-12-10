import PaginatedTable from '../components/common/PaginatedTable';
import { KeyRound } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import ActionMenu from '../components/common/ActionMenu';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetLoginsQuery } from '../services/adminApi';
import { managementRequests } from '../services/apiRequests';
import { openModal } from '../store/modalSlice';
import { formatLastSignIn } from '../utils/users';
import { linkResult } from '../components/common/linkResult';

function passwordAction(hasLogin) {
  const label = hasLogin ? 'Send new-password link' : 'Send invite';
  return {
    title: label + '?',
    label,
    describe: ({ email }) => hasLogin
      ? 'Email ' + email + ' a one-time link to choose a new password. Their current password works until they set the new one.'
      : 'Email ' + email + ' an invite link to choose their password and join the Hub.',
    request: ({ email }) => ({ url: managementRequests.resetLogin(email), method: 'POST' }),
    success: 'Link sent.',
    result: (response) => linkResult(response, response.created ? 'Invite' : 'New-password'),
  };
}

const actions = { create: passwordAction(false), reset: passwordAction(true) };

export default function AgentLoginsPage() {
  const dispatch = useDispatch();
  const query = useGetLoginsQuery();
  const currentEmail = useSelector((state) => state.auth.user.email);

  return (
    <>
      <ManagementList title="Agent logins" description="Review password setup, verification, and recent sign-ins." label="agent logins" query={query}>
        {({ rows }) => rows.length ? (
          <PaginatedTable label="Agent logins" rows={rows}>
            {(pageRows) => <table>
              <thead><tr><th>Team member</th><th>Password</th><th>Email</th><th>Last sign-in</th><th className="actions-column">Actions</th></tr></thead>
              <tbody>{pageRows.map((row) => (
                <tr key={row.email}>
                  <th scope="row"><strong>{row.name}</strong><p className="muted">{row.email}</p></th>
                  <td>{row.hasLogin ? 'Set' : 'Missing'}</td>
                  <td>{row.verified ? 'Verified' : 'Unverified'}</td>
                  <td>{formatLastSignIn(row.lastSignIn)}</td>
                  <td className="actions-column">{row.email === currentEmail ? <span className="muted">Your account</span> : (
                    <ActionMenu label={'Actions for ' + row.email}>{(close) => (
                      <button type="button" onClick={() => { close(); dispatch(openModal({ scope: 'logins', email: row.email, action: row.hasLogin ? 'reset' : 'create' })); }}>
                        <KeyRound size={16} />{row.hasLogin ? 'Send new-password link' : 'Send invite'}
                      </button>
                    )}</ActionMenu>
                  )}</td>
                </tr>
              ))}</tbody>
            </table>}
          </PaginatedTable>
        ) : <p className="request-state">No active team accounts found.</p>}
      </ManagementList>
      <ManagementDialog scope="logins" tag={['Logins', 'Users', 'Roster']} actions={actions} />
    </>
  );
}
