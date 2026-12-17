import { GRAPH_CURVE_HEIGHT, GRAPH_LANE_SPACING, GRAPH_PADDING, GRAPH_ROW_SPACING } from "./graph.constants";
import type { GraphRow } from "./graph.types";

export function laneX(lane: number): number {
  return GRAPH_PADDING + lane * GRAPH_LANE_SPACING + GRAPH_LANE_SPACING / 2;
}

export function rowTop(index: number): number {
  return index * GRAPH_ROW_SPACING;
}

export function rowMiddle(index: number): number {
  return rowTop(index) + GRAPH_ROW_SPACING / 2;
}

export function labelX(laneCount: number): number {
  return GRAPH_PADDING + laneCount * GRAPH_LANE_SPACING + GRAPH_LANE_SPACING;
}

export function passPath(lane: number, index: number): string {
  return `M${laneX(lane)} ${rowTop(index)}V${rowTop(index + 1)}`;
}

export function incomingPath(row: GraphRow, lane: number, index: number): string {
  const nodeX = laneX(row.lane);
  const middle = rowMiddle(index);
  if (lane === row.lane) return `M${nodeX} ${rowTop(index)}V${middle}`;
  const startX = laneX(lane);
  return `M${startX} ${rowTop(index)}V${middle - GRAPH_CURVE_HEIGHT}C${startX} ${middle} ${nodeX} ${middle - GRAPH_CURVE_HEIGHT} ${nodeX} ${middle}`;
}

export function outgoingPath(row: GraphRow, lane: number, index: number): string {
  const nodeX = laneX(row.lane);
  const middle = rowMiddle(index);
  if (lane === row.lane) return `M${nodeX} ${middle}V${rowTop(index + 1)}`;
  const endX = laneX(lane);
  return `M${nodeX} ${middle}C${nodeX} ${middle + GRAPH_CURVE_HEIGHT} ${endX} ${middle} ${endX} ${middle + GRAPH_CURVE_HEIGHT}V${rowTop(index + 1)}`;
}

export function chipWidth(text: string, charWidth: number, padding: number): number {
  return text.length * charWidth + padding;
}
