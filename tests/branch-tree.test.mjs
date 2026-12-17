import assert from "node:assert/strict";
import { test } from "node:test";
import { branchStatusText, buildBranchTree, layoutBranchTree, truncateText } from "../src/git/branch-tree.helpers.ts";

const options = { nodeWidth: 100, nodeHeight: 40, gapX: 20, gapY: 30 };

function branch(name, parent = null, overrides = {}) {
  return {
    name, parent, tip: `${name}-tip`, summary: `${name} work`, author: "Ada", date: "2026-01-01T00:00:00Z",
    upstream: null, isCurrent: false, isMerged: false, ahead: 1, behind: 0, ...overrides,
  };
}

function placedBy(layout, name) {
  return layout.placed.find((entry) => entry.branch.name === name);
}

test("builds the tree from each branch's parent, with the root on top", () => {
  const root = buildBranchTree([branch("main"), branch("feature", "main"), branch("part-two", "feature")], "main");

  assert.equal(root.branch.name, "main");
  assert.deepEqual(root.children.map((child) => child.branch.name), ["feature"]);
  assert.deepEqual(root.children[0].children.map((child) => child.branch.name), ["part-two"]);
});

test("lists unmerged branches before merged ones, then by name", () => {
  const root = buildBranchTree([
    branch("main"), branch("zeta", "main"), branch("alpha", "main", { isMerged: true }), branch("beta", "main"),
  ], "main");

  assert.deepEqual(root.children.map((child) => child.branch.name), ["beta", "zeta", "alpha"]);
});

test("returns nothing when there is no root", () => {
  assert.equal(buildBranchTree([], null), null);
});

test("places the root alone at the top centre", () => {
  const layout = layoutBranchTree(buildBranchTree([branch("main")], "main"), options);

  assert.deepEqual(layout.placed.map((entry) => [entry.branch.name, entry.x, entry.y]), [["main", 0, 0]]);
  assert.equal(layout.width, 100);
  assert.equal(layout.height, 40);
});

test("lays siblings out in a row below the parent, centred under it", () => {
  const root = buildBranchTree([branch("main"), branch("a", "main"), branch("b", "main")], "main");

  const layout = layoutBranchTree(root, options);

  assert.equal(placedBy(layout, "a").y, 70);
  assert.equal(placedBy(layout, "b").y, 70);
  assert.equal(placedBy(layout, "b").x - placedBy(layout, "a").x, 120);
  assert.equal(placedBy(layout, "main").x, (placedBy(layout, "a").x + placedBy(layout, "b").x) / 2);
  assert.equal(layout.width, 220);
  assert.equal(layout.height, 110);
});

test("gives a branch with children the width of its subtree so neighbours do not overlap", () => {
  const root = buildBranchTree([
    branch("main"), branch("a", "main"), branch("a1", "a"), branch("a2", "a"), branch("b", "main"),
  ], "main");

  const layout = layoutBranchTree(root, options);

  assert.ok(placedBy(layout, "b").x - placedBy(layout, "a2").x >= 120);
  assert.equal(placedBy(layout, "a").x, (placedBy(layout, "a1").x + placedBy(layout, "a2").x) / 2);
  assert.equal(placedBy(layout, "a1").y, 140);
});

test("marks the path from the root to the current branch", () => {
  const root = buildBranchTree([
    branch("main"), branch("a", "main"), branch("a1", "a", { isCurrent: true }), branch("b", "main"),
  ], "main");

  const layout = layoutBranchTree(root, options);

  assert.deepEqual(layout.placed.filter((entry) => entry.isOnCurrentPath).map((entry) => entry.branch.name).sort(), ["a", "a1", "main"]);
});

test("shortens long text with an ellipsis", () => {
  assert.equal(truncateText("short", 10), "short");
  assert.equal(truncateText("feature/a-very-long-branch-name", 12), "feature/a-v…");
});

test("colours each top-level branch separately and keeps the colour for the branches under it", () => {
  const root = buildBranchTree([branch("main"), branch("a", "main"), branch("a1", "a"), branch("b", "main")], "main");

  const layout = layoutBranchTree(root, options);

  assert.equal(placedBy(layout, "a").colorIndex, 0);
  assert.equal(placedBy(layout, "a1").colorIndex, 0);
  assert.equal(placedBy(layout, "b").colorIndex, 1);
});

test("describes how a branch relates to its parent", () => {
  assert.equal(branchStatusText(branch("main")), "Default branch");
  assert.equal(branchStatusText(branch("a", "main", { ahead: 1 })), "1 commit ahead of main");
  assert.equal(branchStatusText(branch("a", "main", { ahead: 3, behind: 2 })), "3 commits ahead of main, 2 behind");
  assert.equal(branchStatusText(branch("a", "main", { ahead: 0, behind: 4, isMerged: true })), "Merged into main");
  assert.equal(branchStatusText(branch("a", "main", { ahead: 0, behind: 0 })), "Same commit as main");
});
