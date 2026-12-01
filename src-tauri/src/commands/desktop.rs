use std::{ffi::OsStr, process::Stdio};

use git_gui_core::tool_command;

#[cfg(target_os = "linux")]
const OPENER: &str = "xdg-open";
#[cfg(target_os = "macos")]
const OPENER: &str = "/usr/bin/open";

pub(super) fn open_target(target: &OsStr) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    return spawn_detached(OPENER, &[target]);
    #[cfg(target_os = "macos")]
    return open_checked(&[target]);
}

pub(super) fn open_checked(arguments: &[&OsStr]) -> Result<(), String> {
    let status = tool_command(OPENER)
        .args(arguments)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map_err(|error| format!("Could not start {OPENER}: {error}"))?;
    status
        .success()
        .then_some(())
        .ok_or_else(|| "Could not open the requested item.".into())
}

pub(super) fn spawn_detached(
    program: impl AsRef<OsStr>,
    arguments: &[&OsStr],
) -> Result<(), String> {
    let program = program.as_ref();
    let mut child = tool_command(program)
        .args(arguments)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("Could not start {}: {error}", program.to_string_lossy()))?;
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}
