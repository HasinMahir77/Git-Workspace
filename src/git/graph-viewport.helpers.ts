import type { GraphPoint, GraphRowRange, GraphScaleLimits, GraphSize, GraphViewport } from "./graph-viewport.types";

export function clampScale(scale: number, limits: GraphScaleLimits): number {
  return Math.min(limits.max, Math.max(limits.min, scale));
}

export function zoomAt(viewport: GraphViewport, factor: number, anchor: GraphPoint, limits: GraphScaleLimits): GraphViewport {
  const scale = clampScale(viewport.scale * factor, limits);
  const ratio = scale / viewport.scale;
  return {
    scale,
    x: anchor.x - (anchor.x - viewport.x) * ratio,
    y: anchor.y - (anchor.y - viewport.y) * ratio,
  };
}

export function panBy(viewport: GraphViewport, deltaX: number, deltaY: number): GraphViewport {
  return { ...viewport, x: viewport.x + deltaX, y: viewport.y + deltaY };
}

export function centerOn(worldPoint: GraphPoint, size: GraphSize, scale: number): GraphViewport {
  return {
    scale,
    x: size.width / 2 - worldPoint.x * scale,
    y: size.height / 2 - worldPoint.y * scale,
  };
}

export function fitToContent(content: GraphSize, size: GraphSize, limits: GraphScaleLimits): GraphViewport {
  const scale = clampScale(Math.min(size.width / content.width, size.height / content.height), limits);
  return {
    scale,
    x: (size.width - content.width * scale) / 2,
    y: (size.height - content.height * scale) / 2,
  };
}

export function toWorld(viewport: GraphViewport, screenPoint: GraphPoint): GraphPoint {
  return {
    x: (screenPoint.x - viewport.x) / viewport.scale,
    y: (screenPoint.y - viewport.y) / viewport.scale,
  };
}

export function visibleRows(viewport: GraphViewport, viewportHeight: number, rowHeight: number, rowCount: number, overscan: number): GraphRowRange {
  const top = -viewport.y / viewport.scale;
  const bottom = (viewportHeight - viewport.y) / viewport.scale;
  const first = Math.max(0, Math.floor(top / rowHeight) - overscan);
  const last = Math.min(rowCount - 1, Math.ceil(bottom / rowHeight) + overscan);
  return { first, last };
}
