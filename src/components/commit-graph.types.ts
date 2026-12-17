export type CommitGraphProps = {
  repo: string;
  revision: number;
  current: string | null;
  close: () => void;
};
