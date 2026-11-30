export function readShouldCheckForUpdates(saved: string | null): boolean {
  try {
    return JSON.parse(saved ?? "null") !== false;
  } catch {
    return true;
  }
}

export function serializeShouldCheckForUpdates(shouldCheck: boolean): string {
  return JSON.stringify(shouldCheck);
}
