// Kohda's knowledge (RAG): index status, sources and syncing them, documents and uploads. Backend:
// /api/v1/assistant/admin/rag/* (admins) → Kohda /admin/rag/* (kohda/src/kohda/rag/routes.py).
import { adminApi } from './adminApi';

const base = '/assistant/admin/rag';

export const knowledgeApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['RagStatus', 'RagSources', 'RagDocs', 'RagMemories'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getRagStatus: builder.query({ query: (days = 30) => ({ url: `${base}/status`, params: { days } }), providesTags: ['RagStatus'] }),
      getRagSources: builder.query({ query: () => ({ url: `${base}/sources` }), providesTags: ['RagSources'] }),
      getRagDocs: builder.query({ query: (params = {}) => ({ url: `${base}/documents`, params }), providesTags: ['RagDocs'] }),
      getMyMemories: builder.query({ query: () => ({ url: '/assistant/memories' }), providesTags: ['RagMemories'] }),

      syncRagSource: builder.mutation({ query: ({ id, ...data }) => ({ url: `${base}/sources/${id}/sync`, method: 'POST', data }), invalidatesTags: ['RagSources', 'RagStatus'] }),
      uploadRagDoc: builder.mutation({ query: (data) => ({ url: `${base}/documents/upload`, method: 'POST', data, timeout: 120_000 }), invalidatesTags: ['RagDocs', 'RagStatus', 'RagSources'] }),
      removeRagDoc: builder.mutation({ query: (id) => ({ url: `${base}/documents/${id}`, method: 'DELETE' }), invalidatesTags: ['RagDocs', 'RagStatus'] }),
      fixMemory: builder.mutation({ query: ({ id, ...data }) => ({ url: `/assistant/memories/${id}`, method: 'PATCH', data }), invalidatesTags: ['RagMemories'] }),
      forgetMemory: builder.mutation({ query: (id) => ({ url: `/assistant/memories/${id}`, method: 'DELETE' }), invalidatesTags: ['RagMemories'] }),
    }),
  });

export const {
  useGetRagStatusQuery, useGetRagSourcesQuery, useGetRagDocsQuery, useGetMyMemoriesQuery, useSyncRagSourceMutation,
  useUploadRagDocMutation, useRemoveRagDocMutation, useFixMemoryMutation, useForgetMemoryMutation,
} = knowledgeApi;
