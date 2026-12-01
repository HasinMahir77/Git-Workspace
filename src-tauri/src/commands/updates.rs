use git_gui_core::{AvailableUpdate, Updater};
use tauri::AppHandle;

use crate::commands::blocking;

fn updater(app: &AppHandle) -> Updater {
    let updater = Updater::new(&app.package_info().version.to_string());
    #[cfg(target_os = "macos")]
    let updater = updater.with_package(git_gui_core::UpdatePackage::AppleSilicon);
    updater
}

#[tauri::command]
pub async fn check_for_update(app: AppHandle) -> Result<Option<AvailableUpdate>, String> {
    let updater = updater(&app);
    blocking(move || updater.check()).await
}

#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
    let updater = updater(&app);
    #[cfg(target_os = "macos")]
    return blocking(move || {
        let url = updater.download_url()?;
        super::desktop::open_target(std::ffi::OsStr::new(&url))
    })
    .await;
    #[cfg(target_os = "linux")]
    blocking(move || updater.install()).await
}

#[tauri::command]
pub fn restart_after_update(app: AppHandle) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    if std::env::var_os("APPIMAGE").is_some() {
        std::process::Command::new("/usr/bin/git-workspace")
            .spawn()
            .map_err(|error| format!("Could not restart Git Workspace: {error}"))?;
        app.exit(0);
        return Ok(());
    }
    app.request_restart();
    Ok(())
}
