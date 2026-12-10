// Kohda, the Hub assistant: the log of every action it proposed, and what it costs.
import { adminApi } from './adminApi';

export const assistantAdminApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['AssistantActions', 'AssistantUsage', 'AssistantSettings'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getAssistantActions: builder.query({ query: () => ({ url: '/assistant/admin/actions' }), providesTags: ['AssistantActions'] }),
      getAssistantUsage: builder.query({ query: (days = 30) => ({ url: '/assistant/admin/usage', params: { days } }), providesTags: ['AssistantUsage'] }),
      getAssistantSettings: builder.query({ query: () => ({ url: '/assistant/admin/settings' }), providesTags: ['AssistantSettings'] }),
    }),
  });

export const { useGetAssistantActionsQuery, useGetAssistantUsageQuery, useGetAssistantSettingsQuery } = assistantAdminApi;
