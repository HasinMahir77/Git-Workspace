import assert from "node:assert/strict";
import { test } from "node:test";
import { currentBranchChain, currentBranchEdges, layoutGraph } from "../src/git/graph.helpers.ts";

function commit(id, ...parents) {
  return { id, parents };
}

test("keeps a linear history in one lane", () => {
  const rows = layoutGraph([commit("c", "b"), commit("b", "a"), commit("a")]);

  assert.deepEqual(rows.map((row) => row.lane), [0, 0, 0]);
  assert.deepEqual(rows.map((row) => row.laneCount), [1, 1, 1]);
  assert.equal(rows[0].incoming.length, 0);
  assert.equal(rows[0].outgoing.length, 1);
  assert.equal(rows[2].incoming.length, 1);
  assert.equal(rows[2].outgoing.length, 0);
});

test("opens a second lane for a branch and closes it where the branches meet", () => {
  const rows = layoutGraph([commit("feature", "base"), commit("main", "base"), commit("base")]);

  assert.deepEqual(rows.map((row) => row.lane), [0, 1, 0]);
  assert.deepEqual(rows[1].passes.map((line) => line.lane), [0]);
  assert.deepEqual(rows[2].incoming.map((line) => line.lane).sort(), [0, 1]);
});

test("draws a merge commit with a line to each parent", () => {
  const rows = layoutGraph([commit("merge", "main", "feature"), commit("main", "base"), commit("feature", "base"), commit("base")]);

  assert.deepEqual(rows[0].outgoing.map((line) => line.lane), [0, 1]);
  assert.deepEqual(rows.map((row) => row.lane), [0, 0, 1, 0]);
});

test("reuses a lane that was freed", () => {
  const rows = layoutGraph([commit("x", "base"), commit("y", "base"), commit("base"), commit("z")]);

  assert.equal(rows[3].lane, 0);
});

test("gives each lane its own colour and keeps it down the lane", () => {
  const rows = layoutGraph([commit("feature", "base"), commit("main", "base"), commit("base")]);

  assert.notEqual(rows[0].color, rows[1].color);
  assert.equal(rows[1].passes[0].color, rows[0].outgoing[0].color);
});

test("follows the first parent from HEAD to mark the current branch", () => {
  const commits = [commit("merge", "main", "feature"), commit("main", "base"), commit("feature", "base"), commit("base")];

  const edges = currentBranchEdges(commits, "merge");

  assert.deepEqual([...edges], ["merge>main", "main>base"]);
});

test("marks no current branch edges when HEAD is unknown or a root", () => {
  assert.equal(currentBranchEdges([commit("a")], null).size, 0);
  assert.equal(currentBranchEdges([commit("a")], "a").size, 0);
});

test("tags each line with the commits it connects", () => {
  const rows = layoutGraph([commit("child", "parent"), commit("parent")]);

  assert.equal(rows[0].outgoing[0].sourceId, "child");
  assert.equal(rows[0].outgoing[0].targetId, "parent");
  assert.equal(rows[1].incoming[0].sourceId, "child");
});

test("lists the commits on the current branch from HEAD down", () => {
  const commits = [commit("merge", "main", "feature"), commit("main", "base"), commit("feature", "base"), commit("base")];

  assert.deepEqual(currentBranchChain(commits, "merge"), ["merge", "main", "base"]);
  assert.deepEqual(currentBranchChain(commits, "feature"), ["feature", "base"]);
});
