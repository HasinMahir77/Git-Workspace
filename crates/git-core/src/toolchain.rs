use std::{ffi::OsStr, process::Command};

#[cfg(target_os = "macos")]
const MACOS_TOOL_DIRECTORIES: [&str; 4] = [
    "/opt/homebrew/bin",
    "/opt/homebrew/sbin",
    "/usr/local/bin",
    "/usr/local/sbin",
];

pub fn tool_paths() -> Vec<std::path::PathBuf> {
    #[allow(unused_mut)]
    let mut paths = std::env::var_os("PATH")
        .map(|path| std::env::split_paths(&path).collect::<Vec<_>>())
        .unwrap_or_default();
    #[cfg(target_os = "macos")]
    for path in MACOS_TOOL_DIRECTORIES.map(std::path::PathBuf::from) {
        if !paths.contains(&path) {
            paths.push(path);
        }
    }
    paths
}

pub fn tool_command(program: impl AsRef<OsStr>) -> Command {
    #[allow(unused_mut)]
    let mut command = Command::new(program);
    #[cfg(target_os = "macos")]
    if let Ok(path) = std::env::join_paths(tool_paths()) {
        command.env("PATH", path);
    }
    command
}
