import { useEffect, useMemo, useRef, useState } from "react";
import { git } from "../git/client";
import type { BranchTree as BranchTreeData } from "../git/bindings";
import { buildBranchTree, layoutBranchTree } from "../git/branch-tree.helpers";
import type { PlacedBranch } from "../git/branch-tree.types";
import { commitAge } from "../git/date.helpers";
import {
  BRANCH_CURRENT_LINK_WIDTH, BRANCH_FIT_MAX_SCALE, BRANCH_FIT_PADDING, BRANCH_GAP_X, BRANCH_GAP_Y, BRANCH_LINK_RADIUS, BRANCH_LINK_WIDTH,
  BRANCH_NODE_HEIGHT, BRANCH_NODE_WIDTH, GRAPH_DEFAULT_SCALE, GRAPH_MIN_SCALE, GRAPH_ZOOM_STEP,
} from "../git/graph.constants";
import { centerOn, fitToContent } from "../git/graph-viewport.helpers";
import type { GraphViewport } from "../git/graph-viewport.types";
import { messageOf } from "../git/workspace.helpers";
import { BranchCard } from "./BranchCard";
import { BranchDetails } from "./BranchDetails";
import type { BranchTreeProps } from "./branch-tree.types";
import { GraphControls } from "./GraphControls";
import { useGraphCanvas } from "./useGraphCanvas";

const LAYOUT_OPTIONS = { nodeWidth: BRANCH_NODE_WIDTH, nodeHeight: BRANCH_NODE_HEIGHT, gapX: BRANCH_GAP_X, gapY: BRANCH_GAP_Y };
const FIT_LIMITS = { min: GRAPH_MIN_SCALE, max: BRANCH_FIT_MAX_SCALE };

function linkPath(parent: PlacedBranch, child: PlacedBranch): string {
  const startX = parent.x + BRANCH_NODE_WIDTH / 2;
  const startY = parent.y + BRANCH_NODE_HEIGHT;
  const endX = child.x + BRANCH_NODE_WIDTH / 2;
  const endY = child.y;
  const middleY = startY + (endY - startY) / 2;
  if (startX === endX) return `M${startX} ${startY}V${endY}`;
  const direction = endX > startX ? 1 : -1;
  const radius = Math.min(BRANCH_LINK_RADIUS, Math.abs(endX - startX) / 2);
  return `M${startX} ${startY}V${middleY - radius}Q${startX} ${middleY} ${startX + direction * radius} ${middleY}H${endX - direction * radius}Q${endX} ${middleY} ${endX} ${middleY + radius}V${endY}`;
}

export function BranchTree({ repo, revision, close }: BranchTreeProps) {
  const [data, setData] = useState<BranchTreeData | null>(null);
  const [error, setError] = useState("");
  const [selected, select] = useState<string | null>(null);
  const fitted = useRef<GraphViewport | null>(null);
  const now = Date.now();

  const layout = useMemo(() => layoutBranchTree(buildBranchTree(data?.branches ?? [], data?.root ?? null), LAYOUT_OPTIONS), [data]);
  const byName = useMemo(() => new Map(layout.placed.map((entry) => [entry.branch.name, entry])), [layout]);
  const currentPlaced = layout.placed.find((entry) => entry.branch.isCurrent);
  const selectedPlaced = selected ? byName.get(selected) : undefined;

  function fitAll() {
    const content = { width: layout.width + BRANCH_FIT_PADDING * 2, height: layout.height + BRANCH_FIT_PADDING * 2 };
    const base = fitToContent(content, size, FIT_LIMITS);
    const next = { ...base, x: base.x + BRANCH_FIT_PADDING * base.scale, y: base.y + BRANCH_FIT_PADDING * base.scale };
    fitted.current = next;
    setViewport(next);
  }

  function centerOnCurrent() {
    const target = currentPlaced ?? layout.placed[0];
    if (!target) return;
    const centre = { x: target.x + BRANCH_NODE_WIDTH / 2, y: target.y + BRANCH_NODE_HEIGHT / 2 };
    setViewport((value: GraphViewport) => centerOn(centre, size, Math.max(value.scale, GRAPH_DEFAULT_SCALE)));
  }

  const { canvas, viewport, setViewport, size, isDragging, zoomFromCenter, handlers } = useGraphCanvas({
    onClickPoint: (world) => {
      const hit = layout.placed.find((entry) => world.x >= entry.x && world.x <= entry.x + BRANCH_NODE_WIDTH && world.y >= entry.y && world.y <= entry.y + BRANCH_NODE_HEIGHT);
      select(hit ? hit.branch.name : null);
    },
    extraKeys: { "0": centerOnCurrent, Escape: close },
  });

  useEffect(() => {
    let isCurrent = true;
    setError("");
    void git.branchTree(repo).then((result) => { if (isCurrent) setData(result); })
      .catch((reason: unknown) => { if (isCurrent) setError(messageOf(reason)); });
    return () => { isCurrent = false; };
  }, [repo, revision]);

  useEffect(() => {
    if (layout.placed.length === 0 || size.width === 0) return;
    const isStillFitted = fitted.current === null || viewport === fitted.current;
    if (isStillFitted) fitAll();
  }, [layout, size]);

  return (
    <div className="graph-body">
      <div ref={canvas} className={`graph-canvas${isDragging ? " is-dragging" : ""}`} tabIndex={0} role="application"
        aria-label="Branch tree. Drag to pan, scroll to zoom, arrow keys to move, plus and minus to zoom, 0 to return to the current branch."
        {...handlers}>
        {error && <div className="banner" role="alert"><p>{error}</p></div>}
        {data && layout.placed.length === 0 && !error ? <div className="empty">No branches yet</div> : null}
        <p className="graph-caption muted">
          {data ? `${layout.placed.length} ${layout.placed.length === 1 ? "branch" : "branches"}, grouped by the branch they forked from` : "Loading"}
        </p>
        <svg className="graph-svg" width={size.width} height={size.height}>
          <g transform={`translate(${viewport.x} ${viewport.y}) scale(${viewport.scale})`}>
            <g fill="none">
              {layout.placed.filter((entry) => !entry.isOnCurrentPath).map((child) => {
                const parent = child.parentName ? byName.get(child.parentName) : undefined;
                return parent ? <path key={`link-${child.branch.name}`} className="branch-link" d={linkPath(parent, child)} strokeWidth={BRANCH_LINK_WIDTH} /> : null;
              })}
              {layout.placed.filter((entry) => entry.isOnCurrentPath).map((child) => {
                const parent = child.parentName ? byName.get(child.parentName) : undefined;
                return parent ? <path key={`link-${child.branch.name}`} className="branch-link is-current" d={linkPath(parent, child)} strokeWidth={BRANCH_CURRENT_LINK_WIDTH} /> : null;
              })}
            </g>
            {layout.placed.map((entry) => (
              <BranchCard key={entry.branch.name} placed={entry} isSelected={entry.branch.name === selected} age={commitAge(entry.branch.date, now)} />
            ))}
          </g>
        </svg>
        <GraphControls scale={viewport.scale} centerLabel="Center on current branch" zoomIn={() => zoomFromCenter(GRAPH_ZOOM_STEP)}
          zoomOut={() => zoomFromCenter(1 / GRAPH_ZOOM_STEP)} center={centerOnCurrent} fit={fitAll} />
      </div>
      {selectedPlaced ? <BranchDetails placed={selectedPlaced} close={() => select(null)} /> : null}
    </div>
  );
}
