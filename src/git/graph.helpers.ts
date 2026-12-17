import type { GraphCommit, GraphLane, GraphLine, GraphRow } from "./graph.types";

export function layoutGraph(commits: GraphCommit[]): GraphRow[] {
  const lanes: (GraphLane | null)[] = [];
  let nextColor = 0;

  function takeColor(): number {
    const color = nextColor;
    nextColor += 1;
    return color;
  }

  function firstFreeLane(): number {
    const free = lanes.indexOf(null);
    return free === -1 ? lanes.length : free;
  }

  return commits.map((commit) => {
    const incoming: GraphLine[] = [];
    const passes: GraphLine[] = [];
    lanes.forEach((entry, index) => {
      if (entry === null) return;
      const line = { lane: index, color: entry.color, sourceId: entry.sourceId, targetId: entry.commitId };
      if (entry.commitId === commit.id) incoming.push(line);
      else passes.push(line);
    });

    const firstIncoming = incoming[0];
    const lane = firstIncoming ? firstIncoming.lane : firstFreeLane();
    const color = firstIncoming ? firstIncoming.color : takeColor();
    incoming.forEach((line) => { lanes[line.lane] = null; });

    const outgoing: GraphLine[] = [];
    commit.parents.forEach((parentId, parentIndex) => {
      if (parentIndex === 0) {
        lanes[lane] = { sourceId: commit.id, commitId: parentId, color };
        outgoing.push({ lane, color, sourceId: commit.id, targetId: parentId });
        return;
      }
      const existingIndex = lanes.findIndex((entry) => entry?.commitId === parentId);
      const existing = lanes[existingIndex];
      if (existing) {
        outgoing.push({ lane: existingIndex, color: existing.color, sourceId: commit.id, targetId: parentId });
        return;
      }
      const parentLane = firstFreeLane();
      const parentColor = takeColor();
      lanes[parentLane] = { sourceId: commit.id, commitId: parentId, color: parentColor };
      outgoing.push({ lane: parentLane, color: parentColor, sourceId: commit.id, targetId: parentId });
    });

    while (lanes.length > 0 && lanes[lanes.length - 1] === null) lanes.pop();

    const usedLanes = [lane, ...[...incoming, ...passes, ...outgoing].map((line) => line.lane)];
    return { lane, color, laneCount: Math.max(...usedLanes) + 1, incoming, passes, outgoing };
  });
}

export function graphWidth(rows: GraphRow[]): number {
  return Math.max(0, ...rows.map((row) => row.laneCount));
}

export function currentBranchChain(commits: GraphCommit[], headId: string | null): string[] {
  if (headId === null) return [];
  const byId = new Map(commits.map((commit) => [commit.id, commit]));
  const chain: string[] = [];
  let current = byId.get(headId);
  while (current) {
    chain.push(current.id);
    const firstParent = current.parents[0];
    current = firstParent === undefined ? undefined : byId.get(firstParent);
  }
  return chain;
}

export function currentBranchEdges(commits: GraphCommit[], headId: string | null): Set<string> {
  const chain = currentBranchChain(commits, headId);
  const edges = new Set<string>();
  chain.forEach((sourceId, index) => {
    const targetId = chain[index + 1];
    if (targetId !== undefined) edges.add(edgeKey(sourceId, targetId));
  });
  return edges;
}

export function edgeKey(sourceId: string, targetId: string): string {
  return `${sourceId}>${targetId}`;
}
