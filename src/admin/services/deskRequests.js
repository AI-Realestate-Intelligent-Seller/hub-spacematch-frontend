const leads = '/desk/leads';
const lead = (id) => leads + '/' + encodeURIComponent(id);
export const deskRequests = {
  board: '/desk/board',
  leads,
  lead,
  booking: (id) => lead(id) + '/book',
  outcome: (id) => lead(id) + '/outcome',
  state: (id) => lead(id) + '/state',
  agent: (email) => '/desk/agents/' + encodeURIComponent(email),
};
