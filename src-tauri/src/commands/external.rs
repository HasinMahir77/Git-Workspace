use std::{
    ffi::OsStr,
    os::unix::fs::PermissionsExt,
    path::{Component, Path, PathBuf},
};

use git_gui_core::tool_paths;
use tauri::State;

use crate::repositories::Repositories;

use super::{
    blocking,
    desktop::{open_target, spawn_detached},
};

const EDITORS: [(&str, &str); 6] = [
    ("code", "Visual Studio Code"),
    ("codium", "VSCodium"),
    ("subl", "Sublime Text"),
    ("zed", "Zed"),
    ("gedit", "Text Editor"),
    ("kate", "Kate"),
];

/// Files that would run something when opened by their default handler.
const UNSAFE_EXTENSIONS: [&str; 12] = [
    "sh", "bash", "run", "appimage", "desktop", "bin", "exe", "bat", "cmd", "com", "jar", "scr",
];

#[cfg(target_os = "macos")]
const UNSAFE_MACOS_EXTENSIONS: &[&str] = &[
    "command", "tool", "pkg", "mpkg", "dmg", "workflow", "scpt", "scptd", "terminal", "webloc",
    "inetloc", "url",
];

/// Resolves a repository-relative path without letting it leave the checkout.
/// A path that no longer exists resolves to its nearest existing parent.
fn inside_checkout(root: &Path, relative: Option<&str>) -> Result<PathBuf, String> {
    let root = root.canonicalize().map_err(|error| error.to_string())?;
    let Some(relative) = relative else {
        return Ok(root);
    };
    let relative = Path::new(relative);
    if relative
        .components()
        .any(|part| !matches!(part, Component::Normal(_) | Component::CurDir))
    {
        return Err("That path is outside the repository.".into());
    }
    let mut path = root.join(relative);
    while !path.exists() {
        if !path.pop() {
            return Ok(root);
        }
    }
    let path = path.canonicalize().map_err(|error| error.to_string())?;
    if path.starts_with(&root) {
        Ok(path)
    } else {
        Err("That path is outside the repository.".into())
    }
}

fn find_editor() -> Option<(&'static str, &'static str)> {
    let paths = tool_paths();
    EDITORS.into_iter().find(|(program, label)| {
        if paths
            .iter()
            .any(|directory| directory.join(program).is_file())
        {
            return true;
        }
        #[cfg(target_os = "macos")]
        return editor_bundle(label).is_some();
        #[cfg(target_os = "linux")]
        {
            let _ = label;
            false
        }
    })
}

#[cfg(target_os = "macos")]
fn editor_bundle(label: &str) -> Option<PathBuf> {
    let name = format!("{label}.app");
    let user_applications =
        std::env::var_os("HOME").map(|home| PathBuf::from(home).join("Applications"));
    user_applications
        .into_iter()
        .chain([PathBuf::from("/Applications")])
        .map(|directory| directory.join(&name))
        .find(|bundle| bundle.is_dir())
}

#[tauri::command]
pub fn external_editor() -> Option<String> {
    find_editor().map(|(_, label)| label.into())
}

#[tauri::command]
pub async fn reveal_in_file_manager(
    repo: String,
    path: Option<String>,
    state: State<'_, Repositories>,
) -> Result<(), String> {
    let entry = state.get(&repo)?;
    blocking(move || {
        let target = inside_checkout(entry.repository.root(), path.as_deref())?;
        #[cfg(target_os = "macos")]
        return super::desktop::open_checked(&[OsStr::new("-R"), target.as_os_str()]);
        #[cfg(target_os = "linux")]
        {
            let folder = if target.is_dir() {
                target
            } else {
                target.parent().map(Path::to_path_buf).unwrap_or(target)
            };
            open_target(folder.as_os_str())
        }
    })
    .await
}

#[tauri::command]
pub async fn open_in_editor(
    repo: String,
    path: Option<String>,
    state: State<'_, Repositories>,
) -> Result<(), String> {
    let entry = state.get(&repo)?;
    blocking(move || {
        let (program, _label) = find_editor().ok_or("No supported code editor was found.")?;
        let target = inside_checkout(entry.repository.root(), path.as_deref())?;
        #[cfg(target_os = "macos")]
        if let Some(bundle) = editor_bundle(_label) {
            return super::desktop::open_checked(&[
                OsStr::new("-a"),
                bundle.as_os_str(),
                target.as_os_str(),
            ]);
        }
        spawn_detached(program, &[target.as_os_str()])
    })
    .await
}

#[tauri::command]
pub async fn open_with_default_program(
    repo: String,
    path: String,
    state: State<'_, Repositories>,
) -> Result<(), String> {
    let entry = state.get(&repo)?;
    blocking(move || {
        let target = inside_checkout(entry.repository.root(), Some(&path))?;
        let extension = target
            .extension()
            .and_then(OsStr::to_str)
            .map(str::to_lowercase)
            .unwrap_or_default();
        let is_executable = target
            .metadata()
            .map(|meta| meta.is_file() && meta.permissions().mode() & 0o111 != 0)
            .unwrap_or(false);
        let is_unsafe_extension = UNSAFE_EXTENSIONS.contains(&extension.as_str());
        #[cfg(target_os = "macos")]
        let is_unsafe_extension =
            is_unsafe_extension || UNSAFE_MACOS_EXTENSIONS.contains(&extension.as_str());
        if !target.is_file() || is_executable || is_unsafe_extension {
            return Err("This file type is not opened from here. Use your editor instead.".into());
        }
        open_target(target.as_os_str())
    })
    .await
}

#[tauri::command]
pub async fn open_on_github(
    repo: String,
    commit: Option<String>,
    state: State<'_, Repositories>,
) -> Result<(), String> {
    let entry = state.get(&repo)?;
    blocking(move || {
        let url = entry
            .repository
            .github_url(commit.as_deref())?
            .ok_or("This repository does not have a github.com remote.")?;
        open_target(OsStr::new(&url))
    })
    .await
}

/// Opens a pull request page, or the page that starts one for the current branch.
#[tauri::command]
pub async fn open_pull_request(
    repo: String,
    url: Option<String>,
    state: State<'_, Repositories>,
) -> Result<(), String> {
    let entry = state.get(&repo)?;
    blocking(move || {
        let url = match url {
            Some(url) if url.starts_with("https://github.com/") => url,
            Some(_) => return Err("That is not a github.com pull request.".to_owned()),
            None => entry
                .repository
                .github_compare_url()?
                .ok_or("This repository does not have a github.com remote.")?,
        };
        open_target(OsStr::new(&url))
    })
    .await
}

#[tauri::command]
pub async fn has_github_remote(
    repo: String,
    state: State<'_, Repositories>,
) -> Result<bool, String> {
    let entry = state.get(&repo)?;
    blocking(move || Ok(entry.repository.github_url(None)?.is_some())).await
}
