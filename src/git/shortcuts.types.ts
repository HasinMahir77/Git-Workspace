export type TShortcut =
  "newRepository"
  | "addRepository"
  | "cloneRepository"
  | "options"
  | "switchRepository"
  | "showChanges"
  | "showHistory"
  | "focusSummary"
  | "branches"
  | "compareBranches"
  | "push"
  | "pull"
  | "fetch"
  | "openTerminal"
  | "showInFiles"
  | "openInEditor"
  | "viewOnGitHub"
  | "zoomIn"
  | "zoomOut"
  | "zoomReset"
  | "toggleFullscreen";

export type TShortcutKey = { keys: string[]; hasShift: boolean; isShiftIgnored?: boolean; isModified: boolean };

export type TShortcutMap = Record<TShortcut, TShortcutKey>;
