import type { TShortcut, TShortcutMap } from "./shortcuts.types";

const EDITABLE_SELECTOR = "input, textarea, select, [contenteditable=''], [contenteditable='true']";

export function matchShortcut(event: KeyboardEvent, shortcuts: TShortcutMap): TShortcut | null {
  const hasModifier = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();
  if (event.altKey) return null;
  const match = (Object.entries(shortcuts) as [TShortcut, TShortcutMap[TShortcut]][]).find(([, shortcut]) => {
    if (shortcut.isModified !== hasModifier || !shortcut.keys.includes(key)) return false;
    return shortcut.isShiftIgnored === true || shortcut.hasShift === event.shiftKey;
  });
  return match?.[0] ?? null;
}

export function isEditableTarget(target: EventTarget | null) {
  return target instanceof Element && target.closest(EDITABLE_SELECTOR) !== null;
}

export function isInsideDiff(target: EventTarget | null) {
  return target instanceof Element && target.closest(".diff-panel, [role='dialog']") !== null;
}

export function clampZoom(value: number, min: number, max: number) {
  return Math.round(Math.min(max, Math.max(min, value)) * 100) / 100;
}
