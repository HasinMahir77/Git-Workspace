import assert from "node:assert/strict";
import { test } from "node:test";
import { isPureRename } from "../src/git/diff.helpers.ts";
import { followRenames } from "../src/git/rename.helpers.ts";

const idOf = (path) => Buffer.from(path).toString("hex");
const createPath = () => `${crypto.randomUUID()} é.txt`;

function createChangedFile(overrides = {}) {
  const path = overrides.path ?? createPath();
  return { id: idOf(path), path, originalPath: null, staged: "M", unstaged: ".", hasConflict: false, ...overrides };
}

function createRenamePatch(...extraLines) {
  const from = createPath();
  const to = createPath();
  return [`diff --git a/${from} b/${to}`, ...extraLines, "similarity index 100%", `rename from ${from}`, `rename to ${to}`, ""].join("\n");
}

test("recognises a rename without content changes", () => {
  assert.equal(isPureRename(createRenamePatch()), true);
});

test("keeps the patch when a rename also changes the file mode or content", () => {
  assert.equal(isPureRename(createRenamePatch("old mode 100644", "new mode 100755")), false);
  assert.equal(isPureRename(createRenamePatch().replace("100%", "80%")), false);
  assert.equal(isPureRename(""), false);
});

test("follows a selected old path to the renamed entry", () => {
  const oldPath = createPath();
  const renamed = createChangedFile({ originalPath: oldPath, staged: "R" });

  assert.deepEqual(followRenames([renamed], [idOf(oldPath)]), [renamed.id]);
  assert.deepEqual(followRenames([renamed], [idOf(oldPath), renamed.id]), [renamed.id]);
});

test("keeps ids that are still listed or have no rename", () => {
  const original = createChangedFile();
  const copy = createChangedFile({ originalPath: original.path, staged: "C" });
  const missingId = idOf(createPath());

  assert.deepEqual(followRenames([original, copy], [original.id, missingId]), [original.id, missingId]);
});
