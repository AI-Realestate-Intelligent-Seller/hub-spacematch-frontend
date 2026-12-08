// Team content the office reviews: email templates (and the mortgage rate the rate-drop emails quote).
import { adminApi } from './adminApi';

const enc = encodeURIComponent;
export const emailTemplateRequests = {
  overview: '/email-templates',
  rate: '/email-templates/rate',
  one: (id) => '/email-templates/' + enc(id),
  review: (id) => '/email-templates/' + enc(id) + '/review',
};

export const contentApi = adminApi
  .enhanceEndpoints({ addTagTypes: ['EmailTemplates'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getEmailTemplates: builder.query({
        query: () => ({ url: emailTemplateRequests.overview }),
        providesTags: ['EmailTemplates'],
      }),
    }),
  });

export const { useGetEmailTemplatesQuery } = contentApi;
