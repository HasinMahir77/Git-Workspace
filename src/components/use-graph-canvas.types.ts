import type { GraphPoint } from "../git/graph-viewport.types";

export type GraphCanvasOptions = {
  onClickPoint: (worldPoint: GraphPoint) => void;
  extraKeys: Record<string, () => void>;
};
