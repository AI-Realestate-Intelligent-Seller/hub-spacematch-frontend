import { useDispatch, useSelector } from 'react-redux';
import { closeModal, completeModal } from '../../store/modalSlice';
import { useDeleteUserMutation, useUpdateUserMutation } from '../../services/adminApi';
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
    describe: (name, target) => name + ' will be able to sign in again with their existing role.'
      + (target?.deletion ? ' Their deletion request is cancelled.' : ''),
    label: 'Restore access',
    success: (name) => 'Restored access for ' + name + '.',
  },
  delete: {
    title: 'Delete this account permanently?',
    describe: (name) => name + '’s login, profile, headshot, notification settings and personal connections (Follow Up Boss, dotloop, own Drive, Google Calendar, past clients) are deleted, along with their files in storage (photos, chat uploads, documents, Reel Studio photos, clips and voice recordings, personal name-bar videos) and their cloned voice. This can’t be undone. Team records they worked on (listings, CMAs, leads, orders) stay.',
    label: 'Delete permanently',
    success: (name) => 'Deleted ' + name + '’s account.',
  },
};

function UserActionForm({ target }) {
  const dispatch = useDispatch();
  const [updateUser, update] = useUpdateUserMutation();
  const [deleteUser, removal] = useDeleteUserMutation();
  const isAdmin = useSelector((state) => state.auth.user?.role === 'admin');
  const isDelete = target.action === 'delete';
  const { isLoading, error } = isDelete ? removal : update;
  const action = actions[target.action];
  const isRoleChange = target.action === 'role';
  const close = () => dispatch(closeModal());

  async function submit(event) {
    event.preventDefault();
    if (isLoading) return;
    if (isDelete) {
      const confirmEmail = String(new FormData(event.currentTarget).get('confirmEmail') || '');
      const done = await deleteUser({ id: target.id, confirmEmail });
      if ('data' in done) dispatch(completeModal(action.success(target.name)));
      return;
    }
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
    <Modal title={action.title} description={action.describe(target.name, target)} busy={isLoading} onClose={close}>
      <form onSubmit={submit}>
        {isRoleChange && (
          <label>Role
            <select name="role" defaultValue={target.role} disabled={isLoading}>
              {Object.entries(roleLabels).filter(([key]) => isAdmin || key !== 'admin').map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        )}
        {isDelete && (
          <label>Type <b>{target.email}</b> to confirm
            <input name="confirmEmail" type="email" autoComplete="off" required disabled={isLoading} />
          </label>
        )}
        {error && <p className="error" role="alert">{error.message}</p>}
        <div className="dialog-actions">
          <button type="button" autoFocus disabled={isLoading} onClick={close}>Cancel</button>
          <button type="submit" disabled={isLoading} className={target.action === 'remove' || isDelete ? 'danger' : 'primary'}>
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
