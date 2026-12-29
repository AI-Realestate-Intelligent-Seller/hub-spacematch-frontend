import PaginatedTable from '../common/PaginatedTable';
import { Eye, Pencil, Trash2, UserMinus, UserRoundCheck } from 'lucide-react';
import { useState } from 'react';
import { useStartViewAsMutation } from '../../services/adminApi';
import { useDispatch } from 'react-redux';
import { openModal } from '../../store/modalSlice';
import { formatLastSignIn, initials, roleLabels } from '../../utils/users';
import ActionMenu from '../common/ActionMenu';

export default function UserTable({ users, currentUser }) {
  const dispatch = useDispatch();
  const isAdmin = currentUser.role === 'admin'; // deleting, View as and admin accounts are for admins only
  const [startViewAs] = useStartViewAsMutation();
  const [viewError, setViewError] = useState('');

  function showAction(action, user, close) {
    close();
    dispatch(openModal({ action, id: user.id, name: user.name || user.email, role: user.role, email: user.email, deletion: !!user.deletionRequestedAt }));
  }

  // Read-only look at the account in a new tab; the token lives only in that tab (closing it ends the view).
  async function viewAs(user, close) {
    close();
    setViewError('');
    const tab = window.open('', '_blank');
    const result = await startViewAs(user.id);
    if ('data' in result && tab) {
      tab.opener = null;
      tab.location.href = '/view-as#' + result.data.token;
    } else {
      tab?.close();
      setViewError(result.error?.message || 'Your browser blocked the new tab. Allow pop-ups for this site and try again.');
    }
  }

  return (
    <>
    {viewError && <div className="refresh-error" role="alert">{viewError}</div>}
    <PaginatedTable label="User accounts" rows={users}>
      {(pageRows) => <table>
        <thead>
          <tr>
            <th scope="col">User</th>
            <th scope="col">Role</th>
            <th scope="col">Status</th>
            <th scope="col">Last sign-in</th>
            <th className="actions-column" scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {pageRows.map((user) => (
            <tr key={user.id}>
              <th scope="row">
                <div className="identity">
                  <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
                  <div><strong>{user.name || user.email}</strong><span>{user.email}</span></div>
                </div>
              </th>
              <td>{roleLabels[user.role] || user.role}</td>
              <td>
                {user.deletionRequestedAt ? (
                  <>
                    <span className="status removed">Deletion requested</span>
                    <span className="muted" style={{ display: 'block', fontSize: 12 }}>
                      {formatLastSignIn(user.deletionRequestedAt)}{user.deletionReason ? ' · “' + user.deletionReason + '”' : ''}
                    </span>
                  </>
                ) : <span className={'status ' + user.status}>{user.status === 'active' ? 'Active' : 'Removed'}</span>}
              </td>
              <td>{formatLastSignIn(user.lastLoginAt)}</td>
              <td className="actions-column">
                {user.id === currentUser.id ? <span className="muted">Your account</span> : !isAdmin && user.role === 'admin' ? <span className="muted">Admins only</span> : (
                  <ActionMenu label={'Actions for ' + user.email}>
                    {(close) => (
                      <>
                        <button type="button" onClick={() => showAction('role', user, close)}>
                          <Pencil size={15} aria-hidden="true" /> Change role
                        </button>
                        {user.status === 'active' ? (
                          <button className="danger-text" type="button" onClick={() => showAction('remove', user, close)}>
                            <UserMinus size={15} aria-hidden="true" /> Remove access
                          </button>
                        ) : (
                          <button type="button" onClick={() => showAction('restore', user, close)}>
                            <UserRoundCheck size={15} aria-hidden="true" /> Restore access
                          </button>
                        )}
                        {isAdmin && user.deletionRequestedAt && user.role !== 'admin' && (
                          <button type="button" onClick={() => viewAs(user, close)}>
                            <Eye size={15} aria-hidden="true" /> View as user (read-only)
                          </button>
                        )}
                        {isAdmin && user.status === 'removed' && user.role !== 'admin' && (
                          <button className="danger-text" type="button" onClick={() => showAction('delete', user, close)}>
                            <Trash2 size={15} aria-hidden="true" /> Delete permanently
                          </button>
                        )}
                      </>
                    )}
                  </ActionMenu>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>}
    </PaginatedTable>
    </>
  );
}
