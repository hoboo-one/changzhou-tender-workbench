/** 同源页面可在扣子预览 iframe 内正常发起请求。缺少 Fetch Metadata 的浏览器改用来源校验。 */
export function isSameOriginRequest(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site === 'same-origin') return true;
  if (site && site !== 'none') return false;

  const source = request.headers.get('origin') ?? request.headers.get('referer');
  if (!source) return false;
  try {
    const origin = new URL(source);
    const destination = new URL(request.url);
    return origin.origin === destination.origin;
  } catch {
    return false;
  }
}

export function safeReturnPath(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') ||
      value.includes('\\') || Array.from(value).some((char) => char.charCodeAt(0) < 32)) return '/';
  const root = 'https://workbench.invalid';
  const url = new URL(value, root);
  return url.origin === root && !url.pathname.startsWith('//') ? url.pathname + url.search + url.hash : '/';
}
