export const roleLabels = {
  admin: 'Administrator',
  ops: 'Operations',
  agent: 'Agent',
  broker: 'Broker',
  guest: 'Guest',
};

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function formatLastSignIn(value) {
  return value ? dateFormatter.format(new Date(value)) : 'Never';
}

export function initials(name) {
  return (name || '').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?';
}
