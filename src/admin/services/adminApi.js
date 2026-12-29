import { createApi } from '@reduxjs/toolkit/query/react';
import { checkSession } from '../store/authSlice';
import { apiError, sendRequest } from './api';
import { apiRequests, cmaRequests, formRequests, managementRequests, settingsRequests } from './apiRequests';

import { deskRequests } from './deskRequests';

import { newLeadRequests } from './newLeadRequests';

import { listingRequests } from './listingRequests';

export const adminApi = createApi({
  reducerPath: 'adminApi',
  async baseQuery(config, { signal, dispatch }) {
    try {
      return { data: await sendRequest({ ...config, signal }) };
    } catch (cause) {
      const error = apiError(cause);
      if (!signal.aborted && (error.status === 401 || error.status === 403)) {
        void dispatch(checkSession());
      }
      return { error };
    }
  },
  tagTypes: ['Users', 'Invitations', 'Announcements', 'Feedback', 'Logins', 'Roster', 'Help', 'Desk', 'NewLeads', 'Listings', 'ShowingInbox', 'Cma', 'FormsInbox', 'LoginDomains', 'CmaLimits', 'Permissions'],
  refetchOnFocus: true,
  refetchOnReconnect: true,
  endpoints: (builder) => ({
    getLoginDomains: builder.query({
      query: () => ({ url: settingsRequests.loginDomains }),
      providesTags: ['LoginDomains'],
    }),
    updateLoginDomains: builder.mutation({
      query: (domains) => ({ url: settingsRequests.loginDomains, method: 'PUT', data: { domains } }),
      async onQueryStarted(_domains, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(adminApi.util.upsertQueryData('getLoginDomains', undefined, data));
        } catch {
          // The settings form displays the request error.
        }
      },
    }),
    getPermissions: builder.query({
      query: () => ({ url: settingsRequests.permissions }),
      providesTags: ['Permissions'],
    }),
    updateRolePermissions: builder.mutation({
      query: ({ role, permissions }) => ({ url: settingsRequests.rolePermissions(role), method: 'PUT', data: { permissions } }),
      async onQueryStarted(_input, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          await dispatch(adminApi.util.upsertQueryData('getPermissions', undefined, data));
        } catch {
          // The Permissions page displays the request error.
        }
      },
    }),
    getFormsInbox: builder.query({
      query: (status) => ({ url: formRequests.inbox, params: { status } }),
      providesTags: ['FormsInbox'],
    }),
    getFormAgents: builder.query({
      query: () => ({ url: formRequests.agents }),
      providesTags: ['Roster', 'Users'],
    }),
    getCmaRequests: builder.query({
      query: () => ({ url: cmaRequests.list }),
      providesTags: ['Cma'],
    }),
    getCmaBuilderRequests: builder.query({
      query: () => ({ url: cmaRequests.builderList }),
      providesTags: ['Cma'],
    }),
    getCmaQuota: builder.query({
      query: () => ({ url: cmaRequests.quota }),
      providesTags: ['Cma', 'CmaLimits'],
    }),
    // Admin › Listings › CMA limits: monthly limits on (approvals) or off (unlimited).
    getCmaLimits: builder.query({
      query: () => ({ url: settingsRequests.cmaLimits }),
      providesTags: ['CmaLimits'],
    }),
    updateCmaLimits: builder.mutation({
      query: (limits) => ({ url: settingsRequests.cmaLimits, method: 'PUT', data: limits }),
      // Turning limits off sends every waiting CMA into the queue: the request lists change too.
      invalidatesTags: (_r, error) => error ? [] : ['CmaLimits', 'Cma'],
    }),
    getListings: builder.query({
      query: () => ({ url: listingRequests.list, params: { scope: 'all' } }),
      providesTags: ['Listings'],
    }),
    getListingDetail: builder.query({
      query: (id) => ({ url: listingRequests.detail(id) }),
      providesTags: ['Listings'],
    }),
    getListingAgents: builder.query({
      query: () => ({ url: listingRequests.agents }),
      providesTags: ['Roster', 'Users'],
    }),
    getShowingInbox: builder.query({
      query: () => ({ url: listingRequests.inbox }),
      providesTags: ['ShowingInbox'],
    }),
    getNewLeads: builder.query({
      query: () => ({ url: newLeadRequests.board }),
      providesTags: ['NewLeads'],
    }),
    getDesk: builder.query({
      query: () => ({ url: deskRequests.board }),
      providesTags: ['Desk'],
    }),
    getInvitations: builder.query({
      query: () => ({ url: managementRequests.invitations }),
      providesTags: ['Invitations'],
    }),
    getAnnouncements: builder.query({
      query: () => ({ url: managementRequests.announcements }),
      providesTags: ['Announcements'],
    }),
    getFeedback: builder.query({
      query: () => ({ url: managementRequests.feedback }),
      providesTags: ['Feedback'],
    }),
    getLogins: builder.query({
      query: () => ({ url: managementRequests.logins }),
      providesTags: ['Logins'],
    }),
    getAdoption: builder.query({
      query: (week) => ({ url: managementRequests.adoption, params: { week } }),
    }),
    getHelpRequests: builder.query({
      query: () => ({ url: managementRequests.help }),
      providesTags: ['Help'],
    }),
    getHelpWhatsapp: builder.query({
      query: () => ({ url: managementRequests.helpWhatsapp }),
      providesTags: ['Help'],
    }),
    getRoster: builder.query({
      query: () => ({ url: managementRequests.roster }),
      providesTags: ['Roster'],
    }),
    getUsers: builder.query({
      query: () => ({ url: apiRequests.users }),
      providesTags: ['Users'],
    }),
    updateUser: builder.mutation({
      query: ({ id, patch }) => ({ url: apiRequests.user(id), method: 'PATCH', data: patch }),
      invalidatesTags: (_user, error) => error ? [] : ['Users', 'Roster', 'Logins'],
    }),
    deleteUser: builder.mutation({
      query: ({ id, confirmEmail }) => ({ url: apiRequests.user(id), method: 'DELETE', data: { confirmEmail } }),
      invalidatesTags: (_r, error) => error ? [] : ['Users', 'Roster', 'Logins'],
    }),
    startViewAs: builder.mutation({
      query: (id) => ({ url: apiRequests.user(id) + '/view-as', method: 'POST' }),
    }),
  }),
});

export const {
  useGetPermissionsQuery, useUpdateRolePermissionsMutation, useGetLoginDomainsQuery, useUpdateLoginDomainsMutation, useGetFormsInboxQuery, useGetFormAgentsQuery, useGetCmaRequestsQuery, useGetCmaBuilderRequestsQuery, useGetCmaLimitsQuery, useUpdateCmaLimitsMutation, useGetCmaQuotaQuery, useGetListingsQuery, useGetListingDetailQuery, useGetListingAgentsQuery, useGetShowingInboxQuery,
  useGetNewLeadsQuery, useGetDeskQuery, useGetUsersQuery, useUpdateUserMutation, useDeleteUserMutation, useStartViewAsMutation, useGetInvitationsQuery,
  useGetAnnouncementsQuery, useGetFeedbackQuery, useGetAdoptionQuery, useGetLoginsQuery, useGetRosterQuery, useGetHelpRequestsQuery, useGetHelpWhatsappQuery,
} = adminApi;
