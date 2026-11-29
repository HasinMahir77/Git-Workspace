import type { TShortcutMap } from "./shortcuts.types";

export const SHORTCUTS: TShortcutMap = {
  newRepository: { keys: ["n"], hasShift: false, isModified: true },
  addRepository: { keys: ["o"], hasShift: false, isModified: true },
  cloneRepository: { keys: ["o"], hasShift: true, isModified: true },
  options: { keys: [","], hasShift: false, isModified: true },
  switchRepository: { keys: ["k", "t"], hasShift: false, isModified: true },
  showChanges: { keys: ["1"], hasShift: false, isModified: true },
  showHistory: { keys: ["2"], hasShift: false, isModified: true },
  focusSummary: { keys: ["g"], hasShift: false, isModified: true },
  branches: { keys: ["b"], hasShift: false, isModified: true },
  compareBranches: { keys: ["b"], hasShift: true, isModified: true },
  push: { keys: ["p"], hasShift: false, isModified: true },
  pull: { keys: ["p"], hasShift: true, isModified: true },
  fetch: { keys: ["t"], hasShift: true, isModified: true },
  openTerminal: { keys: ["`"], hasShift: false, isModified: true },
  showInFiles: { keys: ["f"], hasShift: true, isModified: true },
  openInEditor: { keys: ["a"], hasShift: true, isModified: true },
  viewOnGitHub: { keys: ["g"], hasShift: true, isModified: true },
  zoomIn: { keys: ["=", "+"], hasShift: false, isShiftIgnored: true, isModified: true },
  zoomOut: { keys: ["-", "_"], hasShift: false, isShiftIgnored: true, isModified: true },
  zoomReset: { keys: ["0"], hasShift: false, isModified: true },
  toggleFullscreen: { keys: ["f11"], hasShift: false, isModified: false },
};

export const ZOOM_STEP = 0.1;
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 3;
export const ZOOM_DEFAULT = 1;
