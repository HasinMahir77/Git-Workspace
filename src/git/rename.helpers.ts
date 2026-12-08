import type { ChangedFile } from "./bindings";

/** Matches the ids Rust builds for changed files: the path bytes in hex. */
function pathId(path: string): string {
  return Array.from(new TextEncoder().encode(path), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** When Git merges a removed and an added file into one rename, the old id moves to the renamed entry. */
export function followRenames(files: ChangedFile[], ids: string[]): string[] {
  const followed = ids.map((id) => {
    if (files.some((file) => file.id === id)) return id;
    const renamed = files.find((file) => file.originalPath !== null && pathId(file.originalPath) === id);
    return renamed?.id ?? id;
  });
  return [...new Set(followed)];
}
