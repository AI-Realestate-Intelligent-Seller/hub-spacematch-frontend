import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { adminApi } from '../services/adminApi';
import { authFinished, authReducer } from './authSlice';
import { modalReducer } from './modalSlice';

const sessionListener = createListenerMiddleware();
sessionListener.startListening({
  actionCreator: authFinished,
  effect({ payload }, { dispatch, getOriginalState }) {
    if (payload.user?.id !== getOriginalState().auth.user?.id || payload.status !== 'authenticated') {
      dispatch(adminApi.util.resetApiState());
    }
  },
});

export const store = configureStore({
  reducer: { auth: authReducer, modal: modalReducer, [adminApi.reducerPath]: adminApi.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware()
    .prepend(sessionListener.middleware)
    .concat(adminApi.middleware),
});

setupListeners(store.dispatch);
