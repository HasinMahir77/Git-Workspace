import {
  GRAPH_CHIP_CHAR_WIDTH, GRAPH_CHIP_GAP, GRAPH_CHIP_HEIGHT, GRAPH_CHIP_PADDING, GRAPH_COLOR_COUNT, GRAPH_CURRENT_EDGE_WIDTH,
  GRAPH_EDGE_WIDTH, GRAPH_FONT_SIZE, GRAPH_HEAD_RADIUS, GRAPH_NODE_RADIUS, GRAPH_ROW_SPACING, GRAPH_SMALL_FONT_SIZE,
} from "../git/graph.constants";
import { chipWidth, incomingPath, labelX, laneX, outgoingPath, passPath, rowMiddle, rowTop } from "../git/graph-geometry.helpers";
import { edgeKey } from "../git/graph.helpers";
import type { GraphLine } from "../git/graph.types";
import type { GraphRowShapeProps } from "./graph-row-shape.types";

const CURRENT_COLOR = "var(--graph-current)";
const SELECTION_SPAN = 100000;

function laneColor(color: number): string {
  return `var(--graph-${color % GRAPH_COLOR_COUNT})`;
}

type Chip = { text: string; kind: "current" | "branch" | "tag" };

export function GraphRowShape({ row, index, commit, laneCount, isHead, isSelected, hasLabels, currentEdges, isOnCurrentBranch, currentBranch, age, dateTitle }: GraphRowShapeProps) {
  const middle = rowMiddle(index);
  const nodeX = laneX(row.lane);
  const isCurrentLine = (line: GraphLine) => currentEdges.has(edgeKey(line.sourceId, line.targetId));
  const lines = [
    ...row.passes.map((line) => ({ line, path: passPath(line.lane, index), key: `pass-${line.lane}` })),
    ...row.incoming.map((line) => ({ line, path: incomingPath(row, line.lane, index), key: `in-${line.lane}` })),
    ...row.outgoing.map((line) => ({ line, path: outgoingPath(row, line.lane, index), key: `out-${line.lane}` })),
  ];
  const chips: Chip[] = [
    ...commit.branches.map((name): Chip => ({ text: name, kind: name === currentBranch ? "current" : "branch" })),
    ...commit.tags.map((name): Chip => ({ text: name, kind: "tag" })),
  ];

  let cursor = labelX(laneCount);
  const placedChips = chips.map((chip) => {
    const width = chipWidth(chip.text, GRAPH_CHIP_CHAR_WIDTH, GRAPH_CHIP_PADDING);
    const placed = { ...chip, x: cursor, width };
    cursor += width + GRAPH_CHIP_GAP;
    return placed;
  });

  return (
    <g className={`graph-row${isOnCurrentBranch ? " is-current" : ""}`}>
      <title>{`${commit.summary}\n${commit.author}, ${dateTitle}`}</title>
      {isSelected ? <rect className="graph-selection" x={-SELECTION_SPAN} y={rowTop(index)} width={SELECTION_SPAN * 2} height={GRAPH_ROW_SPACING} /> : null}
      <g fill="none">
        {lines.filter(({ line }) => !isCurrentLine(line)).map(({ line, path, key }) => (
          <path key={key} className="graph-edge" d={path} stroke={laneColor(line.color)} strokeWidth={GRAPH_EDGE_WIDTH} />
        ))}
        {lines.filter(({ line }) => isCurrentLine(line)).map(({ line, path, key }) => (
          <path key={key} className="graph-edge-current" d={path} stroke={CURRENT_COLOR} strokeWidth={GRAPH_CURRENT_EDGE_WIDTH} />
        ))}
      </g>
      {isHead ? <circle className="graph-head-ring" cx={nodeX} cy={middle} r={GRAPH_HEAD_RADIUS} /> : null}
      <circle className="graph-node" cx={nodeX} cy={middle} r={GRAPH_NODE_RADIUS} fill={isOnCurrentBranch ? CURRENT_COLOR : laneColor(row.color)} />
      {hasLabels ? (
        <g className="graph-labels">
          {placedChips.map((chip) => (
            <g key={`${chip.kind}-${chip.text}`} className={`graph-chip is-${chip.kind}`}>
              <rect x={chip.x} y={middle - GRAPH_CHIP_HEIGHT / 2} width={chip.width} height={GRAPH_CHIP_HEIGHT} rx={GRAPH_CHIP_HEIGHT / 2} />
              <text x={chip.x + chip.width / 2} y={middle + GRAPH_SMALL_FONT_SIZE / 3} textAnchor="middle" fontSize={GRAPH_SMALL_FONT_SIZE}>{chip.text}</text>
            </g>
          ))}
          <text className="graph-summary" x={cursor} y={middle + GRAPH_FONT_SIZE / 3} fontSize={GRAPH_FONT_SIZE}>
            {commit.summary}
            <tspan className="graph-meta" dx={GRAPH_CHIP_GAP * 2} fontSize={GRAPH_SMALL_FONT_SIZE}>{`${commit.author}, ${age}`}</tspan>
          </text>
        </g>
      ) : null}
    </g>
  );
}
