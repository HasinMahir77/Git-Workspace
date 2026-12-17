import type { Commit } from "../git/bindings";
import type { GraphRow } from "../git/graph.types";

export type GraphRowShapeProps = {
  row: GraphRow;
  index: number;
  commit: Commit;
  laneCount: number;
  isHead: boolean;
  isSelected: boolean;
  hasLabels: boolean;
  currentEdges: Set<string>;
  isOnCurrentBranch: boolean;
  currentBranch: string | null;
  age: string;
  dateTitle: string;
};
