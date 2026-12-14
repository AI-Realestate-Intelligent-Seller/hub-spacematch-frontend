// Coding desk: coding tasks for the AI (backend/src/modules/coding). Opening a task also brings it up to date, which
// means asking Anthropic and GitHub, so these calls get more time than the others.
import { adminApi } from './adminApi';

export const SLOW = 150_000;
const task = (id) => '/coding/tasks/' + encodeURIComponent(id);
export const codingRequests = {
  create: (data) => ({ url: '/coding/tasks', method: 'POST', data, timeout: SLOW }),
  shot: (file) => ({ url: '/coding/shots', method: 'POST', data: file, headers: { 'Content-Type': file.type }, timeout: 60_000 }),
  act: (id, action, data = {}) => ({ url: task(id) + '/' + action, method: 'POST', data, timeout: SLOW }),
  plan: (data) => ({ url: '/coding/plans', method: 'POST', data, timeout: 60_000 }),
  planStatus: (session, file) => ({ url: '/coding/plans/' + encodeURIComponent(session), params: { file }, timeout: 30_000 }),
  planStop: (session) => ({ url: '/coding/plans/' + encodeURIComponent(session) + '/stop', method: 'POST', timeout: 15_000 }),
};

export const codingApi = adminApi.enhanceEndpoints({ addTagTypes: ['CodingTasks'] }).injectEndpoints({
  endpoints: (builder) => ({
    getCodingTasks: builder.query({ query: () => ({ url: '/coding/tasks' }), providesTags: ['CodingTasks'] }),
    getCodingTask: builder.query({ query: (id) => ({ url: task(id), timeout: SLOW }), providesTags: ['CodingTasks'] }),
  }),
});

export const { useGetCodingTasksQuery, useGetCodingTaskQuery } = codingApi;

export const TASK_STATUS = {
  working: ['AI is coding', 'info'], checking: ['Testing and building preview', 'info'], ready: ['Ready to preview', 'ok'],
  attention: ['Needs you', 'warn'], deploying: ['Going live', 'info'], live: ['Live', 'ok'], rejected: ['Rejected', 'neutral'],
};
export const dollars = (cents) => '$' + (cents / 100).toFixed(2);
const stamp = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const when = (value) => stamp.format(new Date(value));
