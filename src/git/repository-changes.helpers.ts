import type { ChangeCheck } from "./repository-changes.types";

export function shouldRefreshForChange({ changedRepo, selectedRepo, isRunning }: ChangeCheck): boolean {
  return changedRepo === selectedRepo && !isRunning;
}
