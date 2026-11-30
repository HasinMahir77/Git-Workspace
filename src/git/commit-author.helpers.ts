const NOREPLY_EMAIL = /^(?:\d+\+)?([^@+]+)@users\.noreply\.github\.com$/i;

/** The GitHub login hidden in a `users.noreply.github.com` address, or null for any other email. */
export function githubLoginFromEmail(email: string): string | null {
  return NOREPLY_EMAIL.exec(email.trim())?.[1] ?? null;
}
