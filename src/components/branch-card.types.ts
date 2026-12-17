import type { PlacedBranch } from "../git/branch-tree.types";

export type BranchCardProps = {
  placed: PlacedBranch;
  isSelected: boolean;
  age: string;
};

export type BranchDetailsProps = {
  placed: PlacedBranch;
  close: () => void;
};
