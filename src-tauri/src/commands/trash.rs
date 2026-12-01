use git_gui_core::Repository;

#[cfg(target_os = "linux")]
pub(super) fn discard(repository: &Repository, ids: &[String]) -> Result<(), String> {
    use std::path::PathBuf;

    let data = std::env::var_os("XDG_DATA_HOME")
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
        .or_else(|| std::env::var_os("HOME").map(|home| PathBuf::from(home).join(".local/share")))
        .ok_or("Could not find your Trash folder.")?;
    repository.discard(ids, &data.join("Trash"))
}

#[cfg(target_os = "macos")]
pub(super) fn discard(repository: &Repository, ids: &[String]) -> Result<(), String> {
    use objc2::rc::autoreleasepool;
    use objc2_foundation::{NSFileManager, NSURL};

    autoreleasepool(|_| {
        let manager = NSFileManager::defaultManager();
        repository.discard_with(ids, |path, _| {
            let url =
                NSURL::from_file_path(path).ok_or("This path cannot be moved to the Trash.")?;
            manager
                .trashItemAtURL_resultingItemURL_error(&url, None)
                .map_err(|error| format!("Could not move {} to the Trash: {error}", path.display()))
        })
    })
}
