import { listen } from "@tauri-apps/api/event";
import { useEffect, useRef } from "react";
import { git } from "./client";
import { REPOSITORY_CHANGED_EVENT } from "./repository-changes.constants";
import { shouldRefreshForChange } from "./repository-changes.helpers";

export function useRepositoryChanges(repo: string | undefined, isRunning: { current: boolean }, refresh: () => void) {
  const latest = useRef({ repo, refresh });
  useEffect(() => { latest.current = { repo, refresh }; });

  useEffect(() => {
    let isCurrent = true;
    let stopListening: (() => void) | undefined;
    void listen<string>(REPOSITORY_CHANGED_EVENT, (event) => {
      const { repo: selectedRepo, refresh: refreshNow } = latest.current;
      if (shouldRefreshForChange({ changedRepo: event.payload, selectedRepo, isRunning: isRunning.current })) refreshNow();
    }).then((unlisten) => { if (isCurrent) stopListening = unlisten; else unlisten(); });
    return () => { isCurrent = false; stopListening?.(); };
  }, [isRunning]);

  useEffect(() => {
    if (repo) void git.watch(repo).catch(() => undefined);
  }, [repo]);
}
