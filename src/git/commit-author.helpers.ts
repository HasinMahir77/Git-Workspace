const NOREPLY_EMAIL = /^(?:\d+\+)?([^@+]+)@users\.noreply\.github\.com$/i;

/** The GitHub login hidden in a `users.noreply.github.com` address, or null for any other email. */
export function githubLoginFromEmail(email: string): string | null {
  return NOREPLY_EMAIL.exec(email.trim())?.[1] ?? null;
}

const authorLogins = new Map<string, string>();
const listeners = new Set<() => void>();

function authorKey(repo: string, email: string): string {
  return JSON.stringify([repo, email.trim().toLowerCase()]);
}

export function knownAuthorLogin(repo: string, email: string): string | null {
  if (!email.trim()) return null;
  return authorLogins.get(authorKey(repo, email)) ?? null;
}

export function rememberAuthorLogin(repo: string, email: string, login: string): void {
  if (!email.trim() || !login || knownAuthorLogin(repo, email) === login) return;
  authorLogins.set(authorKey(repo, email), login);
  listeners.forEach((listener) => listener());
}

export function subscribeAuthorLogins(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
