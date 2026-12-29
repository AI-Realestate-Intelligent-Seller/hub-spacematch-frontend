const users = '/users';

export const apiRequests = {
  signIn: '/auth/sign-in/email',
  signOut: '/auth/sign-out',
  currentUser: users + '/me',
  users,
  user: (id) => users + '/' + encodeURIComponent(id),
};

const announcements = '/announcements';
const feedback = '/feedback';
const invitations = users + '/invitations';
const help = '/help-requests';
const helpRequest = (id) => help + '/' + encodeURIComponent(id);
const roster = '/team/roster';
const rosterMember = (email) => roster + '/' + encodeURIComponent(email);

export const managementRequests = {
  invitations,
  invitation: (email) => invitations + '/' + encodeURIComponent(email),
  announcements,
  announcement: (id) => announcements + '/' + encodeURIComponent(id),
  announcementPin: (id) => announcements + '/' + encodeURIComponent(id) + '/pin',
  feedback,
  feedbackItem: (id) => feedback + '/' + encodeURIComponent(id),
  feedbackDecision: (id) => feedback + '/' + encodeURIComponent(id) + '/decision',
  adoption: '/team/adoption',
  help,
  helpStatus: (id) => helpRequest(id) + '/status',
  helpAssignee: (id) => helpRequest(id) + '/assignee',
  helpWhatsapp: help + '/whatsapp',
  helpWhatsappFor: (email) => help + '/whatsapp/' + encodeURIComponent(email),
  roster,
  rosterPhoto: (email) => rosterMember(email) + '/photo',
  rosterRemove: (email) => rosterMember(email) + '/remove',
  rosterRestore: (email) => rosterMember(email) + '/restore',
  rosterFolder: (email) => rosterMember(email) + '/folder',
  logins: '/team/logins',
  resetLogin: (email) => '/team/logins/' + encodeURIComponent(email) + '/reset',
};

export const cmaRequests = {
  list: '/cma',
  quota: '/cma/quota',
  // Listing CMAs from the CMA Builder (they can wait for approval too).
  builderList: '/cma-reports',
  builderApproval: (id) => '/cma-reports/' + encodeURIComponent(id) + '/approval',
  approval: (id) => '/cma/' + encodeURIComponent(id) + '/approval',
  update: (id) => '/cma/' + encodeURIComponent(id),
  uploads: '/cma/uploads',
};

const formsInbox = '/forms/inbox';
export const formRequests = {
  inbox: formsInbox,
  agents: '/forms/agents',
  submission: (id) => formsInbox + '/' + encodeURIComponent(id),
  assignee: (id) => formsInbox + '/' + encodeURIComponent(id) + '/agent',
};

export const settingsRequests = {
  permissions: '/settings/permissions',
  rolePermissions: (role) => '/settings/permissions/' + role,
  loginDomains: '/settings/login-domains', cmaLimits: '/settings/cma-limits',
};
