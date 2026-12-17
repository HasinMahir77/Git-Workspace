import type { BranchNode } from "./bindings";
import type { BranchLayout, BranchLayoutOptions, BranchTreeNode, PlacedBranch } from "./branch-tree.types";

export function buildBranchTree(branches: BranchNode[], rootName: string | null): BranchTreeNode | null {
  const root = branches.find((branch) => branch.name === rootName);
  if (!root) return null;
  const childrenOf = new Map<string, BranchNode[]>();
  branches.forEach((branch) => {
    if (branch.parent === null) return;
    childrenOf.set(branch.parent, [...(childrenOf.get(branch.parent) ?? []), branch]);
  });

  function build(branch: BranchNode): BranchTreeNode {
    const children = (childrenOf.get(branch.name) ?? []).sort(compareBranches).map(build);
    return { branch, children };
  }
  return build(root);
}

function compareBranches(first: BranchNode, second: BranchNode): number {
  if (first.isMerged !== second.isMerged) return first.isMerged ? 1 : -1;
  return first.name.localeCompare(second.name);
}

export function layoutBranchTree(root: BranchTreeNode | null, options: BranchLayoutOptions): BranchLayout {
  if (!root) return { placed: [], width: 0, height: 0 };
  const placed: PlacedBranch[] = [];
  const rowHeight = options.nodeHeight + options.gapY;

  function childrenWidth(node: BranchTreeNode): number {
    const widths = node.children.map(subtreeWidth);
    return widths.reduce((total, width) => total + width, 0) + options.gapX * Math.max(0, widths.length - 1);
  }

  function subtreeWidth(node: BranchTreeNode): number {
    return Math.max(options.nodeWidth, childrenWidth(node));
  }

  function place(node: BranchTreeNode, left: number, depth: number, parentName: string | null, colorIndex: number): PlacedBranch {
    const entry: PlacedBranch = { branch: node.branch, parentName, depth, x: 0, y: depth * rowHeight, isOnCurrentPath: node.branch.isCurrent, colorIndex };
    placed.push(entry);
    let childLeft = left + (subtreeWidth(node) - childrenWidth(node)) / 2;
    const children = node.children.map((child, index) => {
      const childColor = depth === 0 ? index : colorIndex;
      const placedChild = place(child, childLeft, depth + 1, node.branch.name, childColor);
      childLeft += subtreeWidth(child) + options.gapX;
      return placedChild;
    });
    const firstChild = children[0];
    const lastChild = children[children.length - 1];
    entry.x = firstChild && lastChild ? (firstChild.x + lastChild.x) / 2 : left + (subtreeWidth(node) - options.nodeWidth) / 2;
    entry.isOnCurrentPath = entry.isOnCurrentPath || children.some((child) => child.isOnCurrentPath);
    return entry;
  }

  place(root, 0, 0, null, 0);
  const deepest = Math.max(...placed.map((entry) => entry.depth));
  const rightmost = Math.max(...placed.map((entry) => entry.x));
  return { placed, width: rightmost + options.nodeWidth, height: deepest * rowHeight + options.nodeHeight };
}

export function truncateText(text: string, maxCharacters: number): string {
  if (text.length <= maxCharacters) return text;
  return `${text.slice(0, maxCharacters - 1)}…`;
}

export function branchStatusText(branch: BranchNode): string {
  if (branch.parent === null) return "Default branch";
  if (branch.isMerged) return `Merged into ${branch.parent}`;
  if (branch.ahead === 0 && branch.behind === 0) return `Same commit as ${branch.parent}`;
  const ahead = `${branch.ahead} ${branch.ahead === 1 ? "commit" : "commits"} ahead of ${branch.parent}`;
  return branch.behind > 0 ? `${ahead}, ${branch.behind} behind` : ahead;
}
