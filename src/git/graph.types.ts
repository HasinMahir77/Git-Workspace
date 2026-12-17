export type GraphCommit = {
  id: string;
  parents: string[];
};

export type GraphLine = {
  lane: number;
  color: number;
  sourceId: string;
  targetId: string;
};

export type GraphRow = {
  lane: number;
  color: number;
  laneCount: number;
  incoming: GraphLine[];
  passes: GraphLine[];
  outgoing: GraphLine[];
};

export type GraphLane = {
  sourceId: string;
  commitId: string;
  color: number;
};
