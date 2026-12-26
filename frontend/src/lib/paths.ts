export const REPO_URL = 'https://github.com/N-Puneeth/AI-Data-Analyst';

/** The page to open after signing in. Only paths inside this app are accepted. */
export function safeNextPath(next: string | null): string {
  const fallback = '/dashboard';
  if (!next?.startsWith('/')) return fallback;
  try {
    const url = new URL(next, window.location.origin); // "//evil.com" and "/\evil.com" get another origin
    if (url.origin !== window.location.origin || /^\/(signin|signup|auth)?\/*$/.test(url.pathname)) return fallback;
    return url.pathname + url.search;
  } catch {
    return fallback;
  }
}

/** Link to another sign-in page without losing the page the user wanted. */
export function withNext(path: string, next: string | null): string {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}
