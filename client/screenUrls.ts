/** Addresses another device can use to open a screen, the one this page was opened on first. */
export function screenUrls(
  hosts: string[],
  loc: { protocol: string; hostname: string; port: string },
  path: '/display' | '/admin',
): string[] {
  const ordered = hosts.length
    ? [...hosts].sort((a, b) => Number(b === loc.hostname) - Number(a === loc.hostname))
    : [loc.hostname];
  return ordered.map((host) => `${loc.protocol}//${host}${loc.port ? `:${loc.port}` : ''}${path}`);
}
