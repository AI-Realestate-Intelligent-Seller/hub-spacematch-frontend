// API paths for the money workflows: ad orders, seller lists, Reel Studio and mailers.
const enc = encodeURIComponent;

const ads = '/ad-orders';
export const adOrderRequests = {
  config: ads + '/config',
  queue: ads + '/queue',
  pricing: ads + '/pricing',
  decision: (id) => ads + '/' + enc(id) + '/decision',
  status: (id) => ads + '/' + enc(id) + '/status',
  payment: (id) => ads + '/' + enc(id) + '/payment',
};

const lists = '/seller-lists';
export const sellerListRequests = {
  orders: lists + '/orders',
  lobMonth: lists + '/lob-month',
  payment: (id) => lists + '/' + enc(id) + '/payment',
  waive: (id) => lists + '/' + enc(id) + '/waive',
  adminCancel: (id) => lists + '/' + enc(id) + '/admin-cancel',
  retry: (id) => lists + '/' + enc(id) + '/retry',
  retryDrop: (id) => lists + '/' + enc(id) + '/retry-drop',
  mail: (id) => lists + '/' + enc(id) + '/mail',
};

const reels = '/reel-studio';
export const reelRequests = {
  queue: reels + '/queue',
  ledger: reels + '/ledger',
  action: (id) => reels + '/orders/' + enc(id) + '/actions',
};

const mailers = '/mailers';
export const mailerRequests = {
  all: mailers + '?scope=all',
  lob: mailers + '/lob',
  action: (id) => mailers + '/' + enc(id) + '/actions',
};
