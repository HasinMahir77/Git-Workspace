import { useEffect, useRef, useState } from "react";
import { git } from "./client";
import { isMacOS } from "./platform.helpers";
import { UPDATE_CHECK_KEY } from "./update.constants";
import { readShouldCheckForUpdates, serializeShouldCheckForUpdates } from "./update.helpers";
import type { UpdateState } from "./update.types";
import { messageOf } from "./workspace.helpers";

export function useUpdates() {
  const [shouldCheck, setShouldCheck] = useState(() => readShouldCheckForUpdates(localStorage.getItem(UPDATE_CHECK_KEY)));
  const [state, setState] = useState<UpdateState | null>(null);
  const isCheckedOnStartup = useRef(shouldCheck);

  useEffect(() => {
    if (!isCheckedOnStartup.current) return;
    let isCurrent = true;
    void git.checkForUpdate().then((update) => {
      if (isCurrent && update) setState({ update, status: "available", error: "" });
    }).catch(() => undefined);
    return () => { isCurrent = false; };
  }, []);

  function changeShouldCheck(next: boolean) {
    localStorage.setItem(UPDATE_CHECK_KEY, serializeShouldCheckForUpdates(next));
    setShouldCheck(next);
  }

  async function install() {
    if (!state) return;
    setState({ ...state, status: "installing", error: "" });
    try {
      await git.installUpdate();
      setState((current) => current && { ...current, status: isMacOS() ? "downloadOpened" : "installed" });
    } catch (reason: unknown) {
      setState((current) => current && { ...current, status: "failed", error: messageOf(reason) });
    }
  }

  async function restart() {
    try {
      await git.restartAfterUpdate();
    } catch (reason: unknown) {
      setState((current) => current && { ...current, error: messageOf(reason) });
    }
  }

  return { shouldCheck, changeShouldCheck, state, install, restart, dismiss: () => setState(null) };
}
