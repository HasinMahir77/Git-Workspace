use std::{fs, os::unix::ffi::OsStrExt, path::Path, process::Command};

use crate::{
    ChangedFile, Repository,
    repository::{batch_paths, decode_path},
};

const UNTRACKED: &str = "?";
const ADDED: &str = "A";
const RENAMED: &str = "R";

impl Repository {
    /// Throws away the changes to each file the way GitHub Desktop does: tracked files
    /// return to `HEAD`, and files that never existed in `HEAD` go to the freedesktop
    /// Trash at `trash`, so the user can still recover them.
    pub fn discard(&self, ids: &[String], trash: &Path) -> Result<(), String> {
        self.discard_with(ids, |path, should_keep| {
            move_to_trash(path, trash, should_keep)
        })
    }

    /// Discards changes using a platform Trash operation. For a tracked file the
    /// operation may keep the original in place or move it before Git restores it.
    pub fn discard_with(
        &self,
        ids: &[String],
        trash: impl Fn(&Path, bool) -> Result<(), String>,
    ) -> Result<(), String> {
        self.require_no_paused_operation()?;
        let (_, files) = self.changed_files(ids)?;
        if files.iter().any(|file| file.has_conflict) {
            return Err("Resolve the conflict before discarding this file.".into());
        }
        let (new_files, tracked): (Vec<_>, Vec<_>) = files.into_iter().partition(is_new);

        let staged_new: Vec<_> = new_files
            .iter()
            .filter(|file| file.staged != ".")
            .cloned()
            .collect();
        self.git_with_paths(
            &["--literal-pathspecs", "rm", "--cached", "-r", "-f", "--"],
            batch_paths(&staged_new, |_| false)?,
        )?;
        for file in &new_files {
            let path = self.root().join(decode_path(&file.id)?);
            if path.symlink_metadata().is_ok() {
                trash(&path, false)?;
            }
        }
        let originals = new_files
            .iter()
            .filter_map(|file| file.original_id.as_deref())
            .map(decode_path)
            .collect::<Result<_, _>>()?;
        self.git_with_paths(RESTORE_ARGUMENTS, originals)?;

        for file in &tracked {
            let path = self.root().join(decode_path(&file.id)?);
            if path.is_file() {
                trash(&path, true)?;
            }
        }
        self.git_with_paths(RESTORE_ARGUMENTS, batch_paths(&tracked, |_| false)?)
    }
}

const RESTORE_ARGUMENTS: &[&str] = &[
    "--literal-pathspecs",
    "restore",
    "--source=HEAD",
    "--staged",
    "--worktree",
    "--",
];

fn is_new(file: &ChangedFile) -> bool {
    file.unstaged == UNTRACKED
        || file.staged == ADDED
        || file.staged == RENAMED
        || file.unstaged == RENAMED
}

/// Moves `path` into the Trash, or leaves it in place and trashes a copy when `should_keep`.
fn move_to_trash(path: &Path, trash: &Path, should_keep: bool) -> Result<(), String> {
    let files = trash.join("files");
    let info = trash.join("info");
    fs::create_dir_all(&files)
        .and_then(|()| fs::create_dir_all(&info))
        .map_err(|error| format!("Could not open the Trash: {error}"))?;
    let name = path
        .file_name()
        .ok_or("This path cannot be moved to the Trash.")?;
    let (target, record) = (1..)
        .map(|attempt| {
            let mut candidate = name.to_os_string();
            if attempt > 1 {
                candidate.push(format!(" {attempt}"));
            }
            let mut record = candidate.clone();
            record.push(".trashinfo");
            (files.join(&candidate), info.join(record))
        })
        .find(|(target, record)| !target.exists() && !record.exists())
        .expect("an unused Trash name exists");
    let absolute = fs::canonicalize(path).map_err(|error| error.to_string())?;
    fs::write(
        &record,
        format!(
            "[Trash Info]\nPath={}\nDeletionDate={}\n",
            percent_encode(&absolute),
            deletion_date()
        ),
    )
    .map_err(|error| format!("Could not write the Trash record: {error}"))?;
    let moved = if should_keep {
        fs::copy(path, &target).map(|_| ())
    } else {
        fs::rename(path, &target)
    };
    moved.map_err(|error| {
        let _ = fs::remove_file(&record);
        format!(
            "Could not move {} to the Trash: {error}",
            name.to_string_lossy()
        )
    })
}

fn deletion_date() -> String {
    Command::new("date")
        .arg("+%Y-%m-%dT%H:%M:%S")
        .output()
        .ok()
        .and_then(|output| String::from_utf8(output.stdout).ok())
        .map(|date| date.trim().to_owned())
        .unwrap_or_else(|| "1970-01-01T00:00:00".into())
}

fn percent_encode(path: &Path) -> String {
    path.as_os_str()
        .as_bytes()
        .iter()
        .map(|byte| match byte {
            b'/' | b'.' | b'-' | b'_' | b'~' | b'0'..=b'9' | b'a'..=b'z' | b'A'..=b'Z' => {
                (*byte as char).to_string()
            }
            other => format!("%{other:02X}"),
        })
        .collect()
}
