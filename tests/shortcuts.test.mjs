import assert from "node:assert/strict";
import { test } from "node:test";
import { SHORTCUTS } from "../src/git/shortcuts.constants.ts";
import { formatShortcut } from "../src/git/platform.helpers.ts";
import { matchShortcut } from "../src/git/shortcuts.helpers.ts";

const press = (key, overrides = {}) => matchShortcut({ key, ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, ...overrides }, SHORTCUTS);

test("matches GitHub Desktop shortcuts by key and shift state", () => {
  assert.equal(press("o"), "addRepository");
  assert.equal(press("O", { shiftKey: true }), "cloneRepository");
  assert.equal(press("p"), "push");
  assert.equal(press("P", { shiftKey: true }), "pull");
  assert.equal(press("1"), "showChanges");
  assert.equal(press("2"), "showHistory");
  assert.equal(press("`"), "openTerminal");
});

test("accepts meta as the modifier and F11 without one", () => {
  assert.equal(press("b", { ctrlKey: false, metaKey: true }), "branches");
  assert.equal(press("F11", { ctrlKey: false }), "toggleFullscreen");
});

test("shows Command on macOS and Ctrl on Linux", () => {
  assert.equal(formatShortcut("Ctrl+Shift+O", "MacIntel"), "⌘+Shift+O");
  assert.equal(formatShortcut("Ctrl+Shift+O", "Linux x86_64"), "Ctrl+Shift+O");
});

test("accepts zoom keys with or without shift", () => {
  assert.equal(press("="), "zoomIn");
  assert.equal(press("+", { shiftKey: true }), "zoomIn");
  assert.equal(press("-"), "zoomOut");
});

test("ignores unbound keys, select all, and alt combinations", () => {
  assert.equal(press("a"), null);
  assert.equal(press("o", { altKey: true }), null);
  assert.equal(press("o", { ctrlKey: false }), null);
});
