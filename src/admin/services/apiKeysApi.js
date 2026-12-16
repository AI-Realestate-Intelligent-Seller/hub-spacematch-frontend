// Admin › Settings › API keys: the AI services' keys (last 4 characters only), usage, plans and billing links.
// Backend: GET /api/v1/settings/api-keys (admins; kept 5 minutes, ?fresh=1 reads again). Refetched when the tab
// regains focus (adminApi's refetchOnFocus), so coming back from a billing page shows the new numbers.
import { adminApi } from './adminApi';

export const apiKeysApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['ApiKeys'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getApiKeys: builder.query({
        query: (fresh = 0) => ({ url: '/settings/api-keys', params: fresh ? { fresh: 1, n: fresh } : undefined }),
        providesTags: ['ApiKeys'],
      }),
    }),
  });

export const { useGetApiKeysQuery } = apiKeysApi;
