const root = '/listings';
const inbox = root + '/showing-inbox';

export const listingRequests = {
  list: root,
  agents: root + '/agents',
  detail: (id) => root + '/' + encodeURIComponent(id),
  inbox,
  assign: (id) => inbox + '/' + encodeURIComponent(id) + '/assign',
};
