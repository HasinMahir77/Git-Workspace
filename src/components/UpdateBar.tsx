import { Download, X } from "lucide-react";
import type { UpdateBarProps } from "./update-bar.types";

export function UpdateBar({ state, install, dismiss }: UpdateBarProps) {
  const { update, status, error } = state;
  const isInstalling = status === "installing";
  return (
    <section className="update-bar row" aria-label="Update available">
      <Download size={16} aria-hidden="true" />
      {status === "installed" ? (
        <strong>Git Workspace {update.version} is installed. Restart the app to use it.</strong>
      ) : (
        <>
          <strong>Git Workspace {update.version} is available.</strong>
          {status === "failed" && <span role="alert" className="update-error">{error}</span>}
          <span className="spacer" />
          <button className="button primary" disabled={isInstalling} onClick={install}>
            {isInstalling ? "Installing…" : status === "failed" ? "Try again" : `Update to ${update.version}`}
          </button>
        </>
      )}
      <button className="button icon subtle" aria-label="Dismiss update" disabled={isInstalling} onClick={dismiss}><X size={15} /></button>
    </section>
  );
}
