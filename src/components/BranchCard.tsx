import {
  BRANCH_CARD_PADDING, BRANCH_CHAR_WIDTH, BRANCH_NODE_HEIGHT, BRANCH_NODE_WIDTH, GRAPH_COLOR_COUNT,
} from "../git/graph.constants";
import { branchStatusText, truncateText } from "../git/branch-tree.helpers";
import type { BranchCardProps } from "./branch-card.types";

const CARD_RADIUS = 12;
const STRIPE_WIDTH = 6;
const CURRENT_BADGE_WIDTH = 66;
const TITLE_Y = 30;
const STATUS_Y = 52;
const SUMMARY_Y = 72;
const AUTHOR_Y = 88;

function maxCharacters(width: number): number {
  return Math.floor(width / BRANCH_CHAR_WIDTH);
}

export function BranchCard({ placed, isSelected, age }: BranchCardProps) {
  const { branch, x, y, colorIndex, isOnCurrentPath } = placed;
  const isRoot = branch.parent === null;
  const stripe = isRoot ? "var(--graph-current)" : `var(--graph-${colorIndex % GRAPH_COLOR_COUNT})`;
  const textX = x + STRIPE_WIDTH + BRANCH_CARD_PADDING;
  const textWidth = BRANCH_NODE_WIDTH - STRIPE_WIDTH - BRANCH_CARD_PADDING * 2;
  const titleWidth = branch.isCurrent ? textWidth - CURRENT_BADGE_WIDTH : textWidth;
  const classes = ["branch-card", isOnCurrentPath ? "is-current-path" : "", branch.isCurrent ? "is-current" : "", isSelected ? "is-selected" : "", branch.isMerged ? "is-merged" : ""];
  return (
    <g className={classes.filter(Boolean).join(" ")}>
      <title>{`${branch.name}\n${branch.summary}`}</title>
      <rect className="branch-card-body" x={x} y={y} width={BRANCH_NODE_WIDTH} height={BRANCH_NODE_HEIGHT} rx={CARD_RADIUS} />
      <path className="branch-card-stripe" fill={stripe}
        d={`M${x + CARD_RADIUS} ${y}H${x + STRIPE_WIDTH}V${y + BRANCH_NODE_HEIGHT}H${x + CARD_RADIUS}A${CARD_RADIUS} ${CARD_RADIUS} 0 0 1 ${x} ${y + BRANCH_NODE_HEIGHT - CARD_RADIUS}V${y + CARD_RADIUS}A${CARD_RADIUS} ${CARD_RADIUS} 0 0 1 ${x + CARD_RADIUS} ${y}Z`} />
      <text className="branch-name" x={textX} y={y + TITLE_Y}>{truncateText(branch.name, maxCharacters(titleWidth))}</text>
      {branch.isCurrent ? (
        <g className="branch-current-badge">
          <rect x={x + BRANCH_NODE_WIDTH - CURRENT_BADGE_WIDTH - BRANCH_CARD_PADDING + 6} y={y + 14} width={CURRENT_BADGE_WIDTH} height={22} rx={11} />
          <text x={x + BRANCH_NODE_WIDTH - BRANCH_CARD_PADDING - CURRENT_BADGE_WIDTH / 2 + 6} y={y + 29} textAnchor="middle">Current</text>
        </g>
      ) : null}
      <text className="branch-status" x={textX} y={y + STATUS_Y}>{truncateText(branchStatusText(branch), maxCharacters(textWidth))}</text>
      <text className="branch-summary" x={textX} y={y + SUMMARY_Y}>{truncateText(branch.summary, maxCharacters(textWidth))}</text>
      <text className="branch-author" x={textX} y={y + AUTHOR_Y}>{truncateText(`${branch.author}, ${age}`, maxCharacters(textWidth))}</text>
    </g>
  );
}
