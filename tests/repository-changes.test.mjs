import assert from "node:assert/strict";
import { test } from "node:test";
import { shouldRefreshForChange } from "../src/git/repository-changes.helpers.ts";

test("refreshes when the selected repository changed and nothing is running", () => {
  assert.equal(shouldRefreshForChange({ changedRepo: "0", selectedRepo: "0", isRunning: false }), true);
});

test("ignores changes in a repository that is not selected", () => {
  assert.equal(shouldRefreshForChange({ changedRepo: "1", selectedRepo: "0", isRunning: false }), false);
  assert.equal(shouldRefreshForChange({ changedRepo: "0", selectedRepo: undefined, isRunning: false }), false);
});

test("leaves refreshing to the running operation, which refreshes when it finishes", () => {
  assert.equal(shouldRefreshForChange({ changedRepo: "0", selectedRepo: "0", isRunning: true }), false);
});
