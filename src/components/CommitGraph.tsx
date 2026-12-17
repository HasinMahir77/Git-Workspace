import { useEffect, useMemo, useRef, useState } from "react";
import { git } from "../git/client";
import type { Commit, CommitGraph as CommitGraphData } from "../git/bindings";
import { commitAge, commitDateTitle } from "../git/date.helpers";
import { messageOf } from "../git/workspace.helpers";
import { GRAPH_DEFAULT_SCALE, GRAPH_OVERSCAN_ROWS, GRAPH_PADDING, GRAPH_ROW_SPACING, GRAPH_SCALE_LIMITS, GRAPH_LABEL_MIN_SCALE, GRAPH_ZOOM_STEP } from "../git/graph.constants";
import { labelX, laneX, rowMiddle } from "../git/graph-geometry.helpers";
import { currentBranchChain, currentBranchEdges, graphWidth, layoutGraph } from "../git/graph.helpers";
import { centerOn, fitToContent, visibleRows } from "../git/graph-viewport.helpers";
import type { GraphSize } from "../git/graph-viewport.types";
import type { CommitGraphProps } from "./commit-graph.types";
import { GraphCommitDetails } from "./GraphCommitDetails";
import { GraphControls } from "./GraphControls";
import { GraphRowShape } from "./GraphRowShape";
import { useGraphCanvas } from "./useGraphCanvas";

export function CommitGraph({ repo, revision, current, close }: CommitGraphProps) {
  const [graph, setGraph] = useState<CommitGraphData | null>(null);
  const [error, setError] = useState("");
  const [selected, select] = useState<string | null>(null);
  const hasCentered = useRef(false);
  const now = Date.now();

  const commits = graph?.commits ?? [];
  const rows = useMemo(() => layoutGraph(commits), [graph]);
  const laneCount = graphWidth(rows);
  const currentEdges = useMemo(() => currentBranchEdges(commits, graph?.head ?? null), [graph]);
  const currentIds = useMemo(() => new Set(currentBranchChain(commits, graph?.head ?? null)), [graph]);
  const headIndex = commits.findIndex((commit) => commit.id === graph?.head);
  const selectedCommit: Commit | undefined = commits.find((commit) => commit.id === selected);
  const contentSize: GraphSize = { width: labelX(laneCount) + GRAPH_PADDING * 20, height: commits.length * GRAPH_ROW_SPACING };

  function centerOnCurrent(scale: number) {
    const index = headIndex === -1 ? 0 : headIndex;
    const lane = rows[index]?.lane ?? 0;
    setViewport(centerOn({ x: laneX(lane) + (labelX(laneCount) - laneX(lane)) / 2, y: rowMiddle(index) }, size, scale));
  }

  const { canvas, viewport, setViewport, size, isDragging, zoomFromCenter, handlers } = useGraphCanvas({
    onClickPoint: (world) => select(commits[Math.floor(world.y / GRAPH_ROW_SPACING)]?.id ?? null),
    extraKeys: { "0": () => centerOnCurrent(GRAPH_DEFAULT_SCALE), Escape: close },
  });
  const range = visibleRows(viewport, size.height, GRAPH_ROW_SPACING, commits.length, GRAPH_OVERSCAN_ROWS);
  const hasLabels = viewport.scale >= GRAPH_LABEL_MIN_SCALE;

  useEffect(() => {
    let isCurrent = true;
    setError("");
    void git.commitGraph(repo).then((result) => { if (isCurrent) setGraph(result); })
      .catch((reason: unknown) => { if (isCurrent) setError(messageOf(reason)); });
    return () => { isCurrent = false; };
  }, [repo, revision]);

  useEffect(() => {
    if (hasCentered.current || !graph || size.width === 0) return;
    hasCentered.current = true;
    centerOnCurrent(GRAPH_DEFAULT_SCALE);
  }, [graph, size]);

  const visible = rows.slice(range.first, range.last + 1);
  return (
    <div className="graph-body">
      <div ref={canvas} className={`graph-canvas${isDragging ? " is-dragging" : ""}`} tabIndex={0} role="application"
        aria-label="Commit graph. Drag to pan, scroll to zoom, arrow keys to move, plus and minus to zoom, 0 to return to the current branch."
        {...handlers}>
        {error && <div className="banner" role="alert"><p>{error}</p></div>}
        {graph && commits.length === 0 && !error ? <div className="empty">No commits yet</div> : null}
        <p className="graph-caption muted">
          {graph ? `${commits.length} ${commits.length === 1 ? "commit" : "commits"} across all branches${graph.isTruncated ? ", newest only" : ""}` : "Loading"}
        </p>
        <svg className="graph-svg" width={size.width} height={size.height}>
          <g transform={`translate(${viewport.x} ${viewport.y}) scale(${viewport.scale})`}>
            {visible.map((row, offset) => {
              const index = range.first + offset;
              const commit = commits[index];
              if (!commit) return null;
              return <GraphRowShape key={commit.id} row={row} index={index} commit={commit} laneCount={laneCount}
                isHead={commit.id === graph?.head} isSelected={commit.id === selected} hasLabels={hasLabels}
                currentEdges={currentEdges} isOnCurrentBranch={currentIds.has(commit.id)} currentBranch={current}
                age={commitAge(commit.date, now)} dateTitle={commitDateTitle(commit.date)} />;
            })}
          </g>
        </svg>
        <GraphControls scale={viewport.scale} centerLabel="Center on current branch" zoomIn={() => zoomFromCenter(GRAPH_ZOOM_STEP)}
          zoomOut={() => zoomFromCenter(1 / GRAPH_ZOOM_STEP)} center={() => centerOnCurrent(GRAPH_DEFAULT_SCALE)}
          fit={() => setViewport(fitToContent(contentSize, size, GRAPH_SCALE_LIMITS))} />
      </div>
      {selectedCommit ? <GraphCommitDetails commit={selectedCommit} isHead={selectedCommit.id === graph?.head} close={() => select(null)} /> : null}
    </div>
  );
}
