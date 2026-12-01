import type { AvailableUpdate } from "./bindings";

export type UpdateStatus = "available" | "installing" | "installed" | "downloadOpened" | "failed";

export type UpdateState = {
  update: AvailableUpdate;
  status: UpdateStatus;
  error: string;
};
