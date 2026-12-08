import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { apiError, sendRequest } from '../../services/api';
import { adminApi } from '../../services/adminApi';
import { checkSession } from '../../store/authSlice';
import { closeModal, completeModal } from '../../store/modalSlice';
import { Spinner } from './LoadingState';
import Modal from './Modal';

function ActionForm({ target, action, tag, onComplete }) {
  const dispatch = useDispatch();
  const [state, setState] = useState({});
  const close = () => dispatch(closeModal());

  async function submit(event) {
    event.preventDefault();
    if (state.pending || state.result) return;
    const form = new FormData(event.currentTarget);
    setState({ pending: true });
    try {
      const response = await sendRequest(await action.request(target, form));
      dispatch(adminApi.util.invalidateTags(Array.isArray(tag) ? tag : [tag]));
      const result = action.result?.(response, target);
      if (result) {
        setState({ result });
        return;
      }
      dispatch((send, getState) => {
        if (getState().modal.active !== target) return;
        send(completeModal(action.success));
        onComplete?.(target, response);
      });
    } catch (cause) {
      const error = cause instanceof Error && !('isAxiosError' in cause) ? { message: cause.message } : apiError(cause);
      if (error.status === 401 || error.status === 403) void dispatch(checkSession());
      setState({ error: error.message });
    }
  }

  return (
    <Modal title={state.result?.title || action.title} description={state.result?.description || action.describe(target)}
      busy={state.pending} onClose={close} wide={action.wide}>
      {state.result ? (
        <div className="management-stack dialog-result">
          {state.result.content}
          <div className="dialog-actions"><button className="primary" type="button" onClick={close}>Done</button></div>
        </div>
      ) : (
        <form className="management-form" onSubmit={submit}>
          {action.fields && <fieldset disabled={state.pending}>{action.fields(target)}</fieldset>}
          {state.error && <p className="error" role="alert">{state.error}</p>}
          <div className="dialog-actions">
            <button type="button" autoFocus={!action.fields} disabled={state.pending} onClick={close}>Cancel</button>
            <button type="submit" disabled={state.pending} className={action.danger ? 'danger' : 'primary'}>
              {state.pending && <Spinner />}
              {state.pending ? 'Saving…' : action.label}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default function ManagementDialog({ scope, tag, actions, onComplete }) {
  const target = useSelector((state) => state.modal.active);
  if (target?.scope !== scope) return null;
  return <ActionForm key={target.action} target={target} action={actions[target.action]} tag={tag} onComplete={onComplete} />;
}
