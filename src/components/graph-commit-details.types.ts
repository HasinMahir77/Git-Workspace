import type { Commit } from "../git/bindings";

export type GraphCommitDetailsProps = {
  commit: Commit;
  isHead: boolean;
  close: () => void;
};
