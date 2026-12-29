import { createSlice } from '@reduxjs/toolkit';
import { apiError, sendRequest } from '../services/api';
import { can } from '@/lib/permissions';
import { apiRequests } from '../services/apiRequests';

const initialState = { status: 'checking', pending: null, user: null, error: null };
const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    started(state, { payload }) {
      state.pending = payload;
      state.error = null;
    },
    finished(_state, { payload }) {
      return { ...initialState, ...payload };
    },
  },
});

const { started, finished } = authSlice.actions;
export const authReducer = authSlice.reducer;
export const authFinished = finished;

async function loadAdmin() {
  const user = await sendRequest({ url: apiRequests.currentUser });
  if (user?.status === 'active' && can(user, 'admin_panel.open')) {
    return { status: 'authenticated', user };
  }
  return { status: 'denied' };
}

export const checkSession = () => async (dispatch, getState) => {
  if (getState().auth.pending) return;
  dispatch(started('check'));
  try {
    dispatch(finished(await loadAdmin()));
  } catch (cause) {
    const error = apiError(cause);
    dispatch(finished(error.status === 401
      ? { status: 'signedOut' }
      : { status: 'unavailable', error: error.message }));
  }
};

// Sign-in and sign-out belong to the Hub (frontend/src/auth/session.tsx); this only reads the role.
