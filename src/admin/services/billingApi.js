// Money workflows, added to the shared admin API (kept in their own file so adminApi.js stays small).
// Actions go through ManagementDialog, which invalidates these tags after a change.
import { adminApi } from './adminApi';
import { adOrderRequests, mailerRequests, reelRequests, sellerListRequests } from './billingRequests';

export const billingApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['AdOrders', 'AdPricing', 'SellerLists', 'Reels', 'Mailers'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getAdOrders: builder.query({
        query: () => ({ url: adOrderRequests.queue }),
        providesTags: ['AdOrders'],
      }),
      getAdConfig: builder.query({
        query: () => ({ url: adOrderRequests.config }),
        providesTags: ['AdPricing', 'AdOrders'],
      }),
      getSellerListOrders: builder.query({
        query: () => ({ url: sellerListRequests.orders }),
        providesTags: ['SellerLists'],
      }),
      getLobMonth: builder.query({
        query: () => ({ url: sellerListRequests.lobMonth }),
        providesTags: ['SellerLists'],
      }),
      getReelQueue: builder.query({
        query: () => ({ url: reelRequests.queue }),
        providesTags: ['Reels'],
      }),
      getReelLedger: builder.query({
        query: () => ({ url: reelRequests.ledger }),
        providesTags: ['Reels'],
      }),
      getMailers: builder.query({
        query: () => ({ url: mailerRequests.all }),
        providesTags: ['Mailers'],
      }),
      getMailerLob: builder.query({
        query: () => ({ url: mailerRequests.lob }),
        providesTags: ['Mailers'],
      }),
    }),
  });

export const {
  useGetAdOrdersQuery, useGetAdConfigQuery, useGetSellerListOrdersQuery, useGetLobMonthQuery,
  useGetReelQueueQuery, useGetReelLedgerQuery, useGetMailersQuery, useGetMailerLobQuery,
} = billingApi;
