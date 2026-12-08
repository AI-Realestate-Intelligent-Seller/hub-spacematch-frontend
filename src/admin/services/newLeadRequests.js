const root = '/new-leads';
const lead = (id) => root + '/' + encodeURIComponent(id);

export const newLeadRequests = {
  board: root + '/board',
  sync: root + '/sync',
  call: (id) => lead(id) + '/call',
  handled: (id) => lead(id) + '/handled',
  desk: (id) => lead(id) + '/desk',
};
