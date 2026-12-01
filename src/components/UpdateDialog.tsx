import { Modal } from "./Modal";
import { isMacOS } from "../git/platform.helpers";
import type { UpdateDialogProps } from "./update-dialog.types";

export function UpdateDialog({ state, install, restart, dismiss }: UpdateDialogProps) {
  const { update, status, error } = state;
  const isInstalling = status === "installing";
  const isInstalled = status === "installed";
  const hasOpenedDownload = status === "downloadOpened";
  const isFinished = isInstalled || hasOpenedDownload;
  const shouldOpenDownload = isMacOS();
  let actionLabel = `Update to ${update.version}`;
  if (shouldOpenDownload) actionLabel = `Download ${update.version}`;
  if (status === "failed") actionLabel = "Try again";
  if (isInstalling) actionLabel = shouldOpenDownload ? "Opening browser…" : "Installing…";
  const close = () => { if (!isInstalling) dismiss(); };

  return (
    <Modal title="Update available" close={close}>
      <div className="dialog-form">
        {isInstalled ? (
          <p>Git Workspace {update.version} is installed. Restart the app to use it.</p>
        ) : (
          <p>Git Workspace {update.version} is available.</p>
        )}
        {hasOpenedDownload && <p>Once the download finishes, quit Git Workspace, open the disk image, and replace the app in Applications.</p>}
        {error && <p role="alert" className="update-error">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button" disabled={isInstalling} onClick={close}>{isFinished ? "Close" : "Later"}</button>
          {isInstalled && <button type="button" className="button primary" autoFocus onClick={restart}>Restart now</button>}
          {!isFinished && (
            <button type="button" className="button primary" autoFocus disabled={isInstalling} onClick={install}>
              {actionLabel}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
