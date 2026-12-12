export function portalUrl(path = '/', origin = window.location.origin): string {
  const base = new URL(process.env.NEXT_PUBLIC_PORTAL_URL || origin);
  if (!process.env.NEXT_PUBLIC_PORTAL_URL) base.port = '3000';
  return new URL(path.replace(/^\//, ''), base.href.replace(/\/?$/, '/')).href;
}
