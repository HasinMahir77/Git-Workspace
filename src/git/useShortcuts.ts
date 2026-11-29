import { useEffect, useRef } from "react";
import { SHORTCUTS } from "./shortcuts.constants";
import { matchShortcut } from "./shortcuts.helpers";
import type { TShortcut } from "./shortcuts.types";

export function useShortcuts(run: (shortcut: TShortcut) => boolean) {
  const latest = useRef(run);
  useEffect(() => { latest.current = run; });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
      const shortcut = matchShortcut(event, SHORTCUTS);
      if (shortcut && latest.current(shortcut)) event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
