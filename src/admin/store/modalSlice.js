import { createSlice } from '@reduxjs/toolkit';
import { authFinished } from './authSlice';

const modalSlice = createSlice({
  name: 'modal',
  initialState: { active: null, notice: null },
  reducers: {
    openModal(state, { payload }) {
      state.active = payload;
      state.notice = null;
    },
    closeModal(state) {
      state.active = null;
    },
    completeModal(state, { payload }) {
      state.active = null;
      state.notice = payload;
    },
    dismissNotice(state) {
      state.notice = null;
    },
  },
  extraReducers(builder) {
    builder.addCase(authFinished, (state, { payload }) => {
      if (payload.status !== 'authenticated') {
        state.active = null;
        state.notice = null;
      }
    });
  },
});

export const { openModal, closeModal, completeModal, dismissNotice } = modalSlice.actions;
export const modalReducer = modalSlice.reducer;
