// "Pay by card" (Stripe): every card payment the Hub opened, for the money pages.
import { adminApi } from './adminApi';

export const cardPaymentsApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['CardPayments'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getCardPayments: builder.query({ query: () => ({ url: '/card-payments/payments' }), providesTags: ['CardPayments'] }),
    }),
  });

export const { useGetCardPaymentsQuery } = cardPaymentsApi;
