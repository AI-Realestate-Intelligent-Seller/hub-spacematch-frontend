import { Pencil, UserMinus, UserRoundCheck } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { openModal } from '../../store/modalSlice';
import { formatLastSignIn, initials, roleLabels } from '../../utils/users';
import ActionMenu from '../common/ActionMenu';

export default function UserTable({ users, currentUserId }) {
  const dispatch = useDispatch();

  function showAction(action, user, close) {
    close();
    dispatch(openModal({ action, id: user.id, name: user.name || user.email, role: user.role }));
  }

  return (
    <div className="table-scroll" role="region" aria-label="User accounts" tabIndex={0}>
      <table>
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
          {users.map((user) => (
            <tr key={user.id}>
              <th scope="row">
                <div className="identity">
                  <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
                  <div><strong>{user.name || user.email}</strong><span>{user.email}</span></div>
                </div>
              </th>
              <td>{roleLabels[user.role] || user.role}</td>
              <td><span className={'status ' + user.status}>{user.status === 'active' ? 'Active' : 'Removed'}</span></td>
              <td>{formatLastSignIn(user.lastLoginAt)}</td>
              <td className="actions-column">
                {user.id === currentUserId ? <span className="muted">Your account</span> : (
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
                      </>
                    )}
                  </ActionMenu>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
