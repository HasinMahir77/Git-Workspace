export function isMacOS(platform = navigator.platform): boolean {
  return platform.startsWith("Mac");
}

export function formatShortcut(shortcut: string, platform = navigator.platform): string {
  return isMacOS(platform) ? shortcut.replace(/^Ctrl\+/, "⌘+") : shortcut;
}
