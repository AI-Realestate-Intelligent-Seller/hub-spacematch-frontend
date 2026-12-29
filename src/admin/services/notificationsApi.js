// Push notifications: who has them on, and staff "send a notification".
import { adminApi } from './adminApi';

export const notificationRequests = {
  overview: '/notifications/overview',
  send: '/notifications/send',
  remind: '/notifications/remind',
};

export const notificationsApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['Notifications'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getNotificationsOverview: builder.query({ query: () => ({ url: notificationRequests.overview }), providesTags: ['Notifications'] }),
    }),
  });

export const { useGetNotificationsOverviewQuery } = notificationsApi;
