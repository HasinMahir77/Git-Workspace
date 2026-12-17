import type { BranchNode } from "./bindings";

export type BranchTreeNode = {
  branch: BranchNode;
  children: BranchTreeNode[];
};

export type PlacedBranch = {
  branch: BranchNode;
  parentName: string | null;
  depth: number;
  x: number;
  y: number;
  isOnCurrentPath: boolean;
  colorIndex: number;
};

export type BranchLayoutOptions = {
  nodeWidth: number;
  nodeHeight: number;
  gapX: number;
  gapY: number;
};

export type BranchLayout = {
  placed: PlacedBranch[];
  width: number;
  height: number;
};
