import type { UpdateState } from "../git/update.types";

export type UpdateBarProps = {
  state: UpdateState;
  install: () => void;
  dismiss: () => void;
};
