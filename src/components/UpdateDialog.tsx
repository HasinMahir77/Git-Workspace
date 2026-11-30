import { Modal } from "./Modal";
import type { UpdateDialogProps } from "./update-dialog.types";

export function UpdateDialog({ state, install, dismiss }: UpdateDialogProps) {
  const { update, status, error } = state;
  const isInstalling = status === "installing";
  const isInstalled = status === "installed";
  const close = () => { if (!isInstalling) dismiss(); };

  return (
    <Modal title="Update available" close={close}>
      <div className="dialog-form">
        {isInstalled ? (
          <p>Git Workspace {update.version} is installed. Restart the app to use it.</p>
        ) : (
          <p>Git Workspace {update.version} is available.</p>
        )}
        {status === "failed" && <p role="alert" className="update-error">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button" disabled={isInstalling} onClick={close}>{isInstalled ? "Close" : "Later"}</button>
          {!isInstalled && (
            <button type="button" className="button primary" autoFocus disabled={isInstalling} onClick={install}>
              {isInstalling ? "Installing…" : status === "failed" ? "Try again" : `Update to ${update.version}`}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
