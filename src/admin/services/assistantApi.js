// Kohda: what people had it change, and what they used. Kohda keeps both (backend modules/kohda-connect).
import { adminApi } from './adminApi';

export const kohdaAdminApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['KohdaActivity'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getKohdaActivity: builder.query({ query: () => ({ url: '/kohda-connect/activity' }), providesTags: ['KohdaActivity'] }),
    }),
  });

export const { useGetKohdaActivityQuery } = kohdaAdminApi;
