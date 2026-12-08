import { useDispatch, useSelector } from 'react-redux';
import { closeModal, completeModal } from '../../store/modalSlice';
import { useUpdateUserMutation } from '../../services/adminApi';
import { roleLabels } from '../../utils/users';
import Modal from '../common/Modal';
import { Spinner } from '../common/LoadingState';

const actions = {
  role: {
    title: 'Change user role',
    describe: (name) => 'Choose a new role for ' + name + '. Their permissions will update when you save.',
    label: 'Save role',
    success: (name) => 'Updated the role for ' + name + '.',
  },
  remove: {
    title: 'Remove account access?',
    describe: (name) => name + ' will be signed out and lose access until an administrator restores their account.',
    label: 'Remove access',
    success: (name) => 'Removed access for ' + name + '.',
  },
  restore: {
    title: 'Restore account access?',
    describe: (name) => name + ' will be able to sign in again with their existing role.',
    label: 'Restore access',
    success: (name) => 'Restored access for ' + name + '.',
  },
};

function UserActionForm({ target }) {
  const dispatch = useDispatch();
  const [updateUser, { isLoading, error }] = useUpdateUserMutation();
  const action = actions[target.action];
  const isRoleChange = target.action === 'role';
  const close = () => dispatch(closeModal());

  async function submit(event) {
    event.preventDefault();
    if (isLoading) return;
    const patch = isRoleChange
      ? { role: new FormData(event.currentTarget).get('role') }
      : { status: target.action === 'remove' ? 'removed' : 'active' };

    if (isRoleChange && patch.role === target.role) {
      close();
      return;
    }

    const result = await updateUser({ id: target.id, patch });
    if ('data' in result) dispatch(completeModal(action.success(target.name)));
  }

  return (
    <Modal title={action.title} description={action.describe(target.name)} busy={isLoading} onClose={close}>
      <form onSubmit={submit}>
        {isRoleChange && (
          <label>Role
            <select name="role" defaultValue={target.role} disabled={isLoading}>
              {Object.entries(roleLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        )}
        {error && <p className="error" role="alert">{error.message}</p>}
        <div className="dialog-actions">
          <button type="button" autoFocus disabled={isLoading} onClick={close}>Cancel</button>
          <button type="submit" disabled={isLoading} className={target.action === 'remove' ? 'danger' : 'primary'}>
            {isLoading && <Spinner />}
            {isLoading ? 'Saving…' : action.label}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function UserActionModal() {
  const target = useSelector((state) => state.modal.active);
  return target && !target.scope ? <UserActionForm key={target.id + ':' + target.action} target={target} /> : null;
}
