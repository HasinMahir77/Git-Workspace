import type { UpdateState } from "../git/update.types";

export type UpdateDialogProps = {
  state: UpdateState;
  install: () => void;
  restart: () => void;
  dismiss: () => void;
};
