import assert from "node:assert/strict";
import { test } from "node:test";
import { readShouldCheckForUpdates, serializeShouldCheckForUpdates } from "../src/git/update.helpers.ts";

test("checks for updates by default", () => {
  assert.equal(readShouldCheckForUpdates(null), true);
  assert.equal(readShouldCheckForUpdates(""), true);
  assert.equal(readShouldCheckForUpdates("garbage"), true);
});

test("remembers that the check was turned off", () => {
  assert.equal(readShouldCheckForUpdates(serializeShouldCheckForUpdates(false)), false);
});

test("remembers that the check was turned back on", () => {
  assert.equal(readShouldCheckForUpdates(serializeShouldCheckForUpdates(true)), true);
});
