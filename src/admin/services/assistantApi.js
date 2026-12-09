// Kohda, the Hub assistant: the log of every action it proposed, and what it costs.
import { adminApi } from './adminApi';

export const assistantAdminApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['AssistantActions', 'AssistantUsage'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getAssistantActions: builder.query({ query: () => ({ url: '/assistant/admin/actions' }), providesTags: ['AssistantActions'] }),
      getAssistantUsage: builder.query({ query: (days = 30) => ({ url: '/assistant/admin/usage', params: { days } }), providesTags: ['AssistantUsage'] }),
    }),
  });

export const { useGetAssistantActionsQuery, useGetAssistantUsageQuery } = assistantAdminApi;
