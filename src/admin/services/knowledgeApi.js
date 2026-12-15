// Kohda's knowledge (RAG): what it can search, how it was indexed, and what searches returned. Backend:
// /api/v1/assistant/admin/rag/* (admins) → Kohda /admin/rag/* (kohda/src/kohda/rag/routes.py).
import { adminApi } from './adminApi';

const base = '/assistant/admin/rag';

export const knowledgeApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['RagStatus', 'RagKbs', 'RagSources', 'RagDocs', 'RagDoc', 'RagJobs', 'RagRetrievals', 'RagMemories'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getRagStatus: builder.query({ query: (days = 30) => ({ url: `${base}/status`, params: { days } }), providesTags: ['RagStatus'] }),
      getRagKbs: builder.query({ query: () => ({ url: `${base}/knowledge-bases` }), providesTags: ['RagKbs'] }),
      getRagSources: builder.query({ query: () => ({ url: `${base}/sources` }), providesTags: ['RagSources'] }),
      getRagDocs: builder.query({ query: (params = {}) => ({ url: `${base}/documents`, params }), providesTags: ['RagDocs'] }),
      getRagDoc: builder.query({ query: (id) => ({ url: `${base}/documents/${id}` }), providesTags: (_r, _e, id) => [{ type: 'RagDoc', id }] }),
      getRagJobs: builder.query({ query: () => ({ url: `${base}/jobs` }), providesTags: ['RagJobs'] }),
      getRagRetrievals: builder.query({ query: () => ({ url: `${base}/retrievals` }), providesTags: ['RagRetrievals'] }),
      getMyMemories: builder.query({ query: () => ({ url: '/assistant/memories' }), providesTags: ['RagMemories'] }),

      addRagKb: builder.mutation({ query: (data) => ({ url: `${base}/knowledge-bases`, method: 'POST', data }), invalidatesTags: ['RagKbs', 'RagStatus'] }),
      patchRagKb: builder.mutation({ query: ({ id, ...data }) => ({ url: `${base}/knowledge-bases/${id}`, method: 'PATCH', data }), invalidatesTags: ['RagKbs'] }),
      patchRagSource: builder.mutation({ query: ({ id, ...data }) => ({ url: `${base}/sources/${id}`, method: 'PATCH', data }), invalidatesTags: ['RagSources'] }),
      syncRagSource: builder.mutation({ query: ({ id, ...data }) => ({ url: `${base}/sources/${id}/sync`, method: 'POST', data }), invalidatesTags: ['RagJobs', 'RagSources', 'RagStatus'] }),
      uploadRagDoc: builder.mutation({ query: (data) => ({ url: `${base}/documents/upload`, method: 'POST', data, timeout: 120_000 }), invalidatesTags: ['RagDocs', 'RagStatus', 'RagSources'] }),
      reindexRagDoc: builder.mutation({ query: (id) => ({ url: `${base}/documents/${id}/reindex`, method: 'POST' }), invalidatesTags: ['RagJobs'] }),
      removeRagDoc: builder.mutation({ query: (id) => ({ url: `${base}/documents/${id}`, method: 'DELETE' }), invalidatesTags: ['RagDocs', 'RagStatus'] }),
      addRagJob: builder.mutation({ query: (data) => ({ url: `${base}/jobs`, method: 'POST', data }), invalidatesTags: ['RagJobs', 'RagStatus'] }),
      retryRagJob: builder.mutation({ query: (id) => ({ url: `${base}/jobs/${id}/retry`, method: 'POST' }), invalidatesTags: ['RagJobs', 'RagStatus'] }),
      searchRag: builder.mutation({ query: (data) => ({ url: `${base}/search`, method: 'POST', data, timeout: 30_000 }) }),
      fixMemory: builder.mutation({ query: ({ id, ...data }) => ({ url: `/assistant/memories/${id}`, method: 'PATCH', data }), invalidatesTags: ['RagMemories'] }),
      forgetMemory: builder.mutation({ query: (id) => ({ url: `/assistant/memories/${id}`, method: 'DELETE' }), invalidatesTags: ['RagMemories'] }),
    }),
  });

export const {
  useGetRagStatusQuery, useGetRagKbsQuery, useGetRagSourcesQuery, useGetRagDocsQuery, useGetRagDocQuery, useGetRagJobsQuery,
  useGetRagRetrievalsQuery, useGetMyMemoriesQuery, useAddRagKbMutation, usePatchRagKbMutation, usePatchRagSourceMutation,
  useSyncRagSourceMutation, useUploadRagDocMutation, useReindexRagDocMutation, useRemoveRagDocMutation, useAddRagJobMutation,
  useRetryRagJobMutation, useSearchRagMutation, useFixMemoryMutation, useForgetMemoryMutation,
} = knowledgeApi;
