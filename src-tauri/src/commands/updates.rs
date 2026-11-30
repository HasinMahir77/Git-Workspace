use git_gui_core::{AvailableUpdate, Updater};
use tauri::AppHandle;

use crate::commands::blocking;

fn updater(app: &AppHandle) -> Updater {
    Updater::new(&app.package_info().version.to_string())
}

#[tauri::command]
pub async fn check_for_update(app: AppHandle) -> Result<Option<AvailableUpdate>, String> {
    let updater = updater(&app);
    blocking(move || updater.check()).await
}

#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
    let updater = updater(&app);
    blocking(move || updater.install()).await
}
