import assert from "node:assert/strict";
import { test } from "node:test";
import { centerOn, fitToContent, panBy, toWorld, visibleRows, zoomAt } from "../src/git/graph-viewport.helpers.ts";

const limits = { min: 0.5, max: 2 };

test("zooming keeps the world point under the cursor still", () => {
  const viewport = { x: 10, y: 20, scale: 1 };
  const anchor = { x: 200, y: 150 };
  const before = toWorld(viewport, anchor);

  const zoomed = zoomAt(viewport, 1.5, anchor, limits);

  assert.equal(zoomed.scale, 1.5);
  assert.deepEqual(toWorld(zoomed, anchor), before);
});

test("zooming stops at the scale limits", () => {
  const viewport = { x: 0, y: 0, scale: 1.9 };

  assert.equal(zoomAt(viewport, 3, { x: 0, y: 0 }, limits).scale, 2);
  assert.equal(zoomAt(viewport, 0.01, { x: 0, y: 0 }, limits).scale, 0.5);
});

test("panning moves the viewport without changing the scale", () => {
  assert.deepEqual(panBy({ x: 5, y: 5, scale: 2 }, 10, -3), { x: 15, y: 2, scale: 2 });
});

test("centering puts the world point in the middle of the window", () => {
  const viewport = centerOn({ x: 100, y: 400 }, { width: 800, height: 600 }, 2);

  assert.deepEqual({ x: viewport.x + 100 * 2, y: viewport.y + 400 * 2 }, { x: 400, y: 300 });
});

test("fitting shows the whole content centred, within the scale limits", () => {
  const viewport = fitToContent({ width: 1000, height: 200 }, { width: 500, height: 500 }, limits);

  assert.equal(viewport.scale, 0.5);
  assert.equal(viewport.x, 0);
  assert.equal(viewport.y, 200);
});

test("only the rows in view, plus a margin, are drawn", () => {
  const range = visibleRows({ x: 0, y: -1000, scale: 1 }, 400, 50, 100, 2);

  assert.deepEqual(range, { first: 18, last: 30 });
});

test("the visible rows never run past the ends of the list", () => {
  assert.deepEqual(visibleRows({ x: 0, y: 500, scale: 1 }, 400, 50, 3, 5), { first: 0, last: 2 });
});
