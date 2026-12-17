// Team directories the office moderates: vendors ("Trusted Local Pros") and commission rental buildings.
import { adminApi } from './adminApi';

const enc = encodeURIComponent;
export const vendorRequests = {
  list: '/vendors',
  one: (id) => '/vendors/' + enc(id),
  moderation: (id) => '/vendors/' + enc(id) + '/moderation',
  notes: (id) => '/vendors/' + enc(id) + '/notes',
};
export const buildingRequests = {
  list: '/commission-buildings',
  one: (id) => '/commission-buildings/' + enc(id),
  verification: (id) => '/commission-buildings/' + enc(id) + '/verification',
  moderation: (id) => '/commission-buildings/' + enc(id) + '/moderation',
};

export const directoryApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['Vendors', 'Buildings'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getVendors: builder.query({ query: () => ({ url: vendorRequests.list }), providesTags: ['Vendors'] }),
      getBuildings: builder.query({ query: () => ({ url: buildingRequests.list }), providesTags: ['Buildings'] }),
    }),
  });

export const { useGetVendorsQuery, useGetBuildingsQuery } = directoryApi;
