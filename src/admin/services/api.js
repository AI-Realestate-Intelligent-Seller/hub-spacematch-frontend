import axios from 'axios';

const apiOrigin = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') || '';
const client = axios.create({
  baseURL: apiOrigin + '/api/v1',
  withCredentials: true,
  timeout: 15_000,
  // No X-SpaceMatch-Client header: inside the Hub the admin panel uses the Hub session cookie.
  headers: { Accept: 'application/json' },
});

export async function sendRequest(config) {
  const response = await client.request(config);
  return response.data;
}

export function apiError(error) {
  const body = error.response?.data;
  const status = error.response?.status;
  return {
    status: status ?? 0,
    message: status === 429
      ? 'Too many attempts. Wait a minute and try again.'
      : body?.error?.message || body?.message ||
        (status ? 'The request failed. Please try again.' : 'The server could not be reached. Please try again.'),
  };
}
