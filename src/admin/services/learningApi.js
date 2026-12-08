// SpaceMatch Academy (training tracks) and the 90-day plan: team progress for staff.
import { adminApi } from './adminApi';

export const learningRequests = {
  academy: '/learning/academy/team',
  growth: '/learning/growth/team',
  certify: '/learning/academy/certify',
};

export const learningApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['Learning'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getAcademyTeam: builder.query({ query: () => ({ url: learningRequests.academy }), providesTags: ['Learning'] }),
      getPlanTeam: builder.query({ query: () => ({ url: learningRequests.growth }), providesTags: ['Learning'] }),
    }),
  });

export const { useGetAcademyTeamQuery, useGetPlanTeamQuery } = learningApi;
