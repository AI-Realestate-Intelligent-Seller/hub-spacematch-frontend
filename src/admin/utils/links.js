export function webLink(value) {
  if (!value) return undefined;
  try {
    const link = new URL(value);
    return ['http:', 'https:'].includes(link.protocol) ? link.href : undefined;
  } catch {
    return undefined;
  }
}
