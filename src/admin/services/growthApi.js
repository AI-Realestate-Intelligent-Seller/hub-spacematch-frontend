// Growth Score (online presence score): staff ranking, one agent's card, and staff fixes.
import { adminApi } from './adminApi';

export const growthRequests = {
  team: '/growth-score/team',
  card: (email) => '/growth-score/card?agentEmail=' + encodeURIComponent(email),
  recheck: '/growth-score/recheck',
  staff: '/growth-score/staff',
};

export const growthApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['Growth'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getGrowthTeam: builder.query({ query: () => ({ url: growthRequests.team }), providesTags: ['Growth'] }),
      getGrowthCard: builder.query({ query: (email) => ({ url: growthRequests.card(email) }), providesTags: ['Growth'] }),
    }),
  });

export const { useGetGrowthTeamQuery, useGetGrowthCardQuery } = growthApi;
