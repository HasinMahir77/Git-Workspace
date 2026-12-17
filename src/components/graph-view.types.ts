export type GraphViewProps = {
  repo: string;
  revision: number;
  current: string | null;
  close: () => void;
};

export type GraphMode = "branches" | "commits";
