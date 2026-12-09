use std::{ffi::OsString, fs, path::PathBuf};

use tempfile::TempDir;

use crate::{
    ChangedFile, Repository, Status,
    git::{git_with_index_file, text},
    repository::decode_path,
};

const PATHS_PER_COMMAND: usize = 500;
const RENAMED: &str = "R";
const DELETED: &str = "D";
const UNTRACKED: &str = "?";
const UNCHANGED: &str = ".";

/// A copy of the index that lives only as long as this value, so Git can be asked
/// questions that need staged state without changing what the user has staged.
pub(crate) struct ScratchIndex {
    _directory: TempDir,
    file: PathBuf,
}

impl ScratchIndex {
    pub(crate) fn file(&self) -> &std::path::Path {
        &self.file
    }
}

impl Repository {
    /// Copies the index and marks `new_paths` as intent-to-add, which lets `git diff -M`
    /// pair them with files that were deleted from the working tree.
    pub(crate) fn scratch_index(&self, new_paths: &[OsString]) -> Result<ScratchIndex, String> {
        let directory = tempfile::tempdir().map_err(|error| error.to_string())?;
        let file = directory.path().join("index");
        let real_index = self.git_directory().join("index");
        if real_index.exists() {
            fs::copy(&real_index, &file).map_err(|error| error.to_string())?;
        }
        for chunk in new_paths.chunks(PATHS_PER_COMMAND) {
            let mut arguments: Vec<OsString> = ["--literal-pathspecs", "add", "--intent-to-add", "--"]
                .into_iter()
                .map(OsString::from)
                .collect();
            arguments.extend_from_slice(chunk);
            git_with_index_file(self.root(), &file, arguments)?;
        }
        Ok(ScratchIndex { _directory: directory, file })
    }

    /// `git status` only pairs a removed and an added file once both are staged. This
    /// pairs them in the working tree too, the way GitHub Desktop shows a moved file.
    pub(crate) fn pair_worktree_renames(&self, status: &mut Status) -> Result<(), String> {
        let has_deleted = status.files.iter().any(is_unstaged_delete);
        let new_ids: Vec<&str> = status
            .files
            .iter()
            .filter(|file| file.unstaged == UNTRACKED)
            .map(|file| file.id.as_str())
            .collect();
        if !has_deleted || new_ids.is_empty() {
            return Ok(());
        }
        let new_paths = new_ids.into_iter().map(decode_path).collect::<Result<Vec<_>, _>>()?;
        let index = self.scratch_index(&new_paths)?;
        let output = git_with_index_file(
            self.root(),
            index.file(),
            ["diff", "--name-status", "--find-renames", "--no-ext-diff", "-z"],
        )?;

        let mut fields = output.split(|byte| *byte == 0).filter(|field| !field.is_empty());
        while let Some(code) = fields.next() {
            let is_rename = code.starts_with(RENAMED.as_bytes());
            let Some(first) = fields.next() else { break };
            if !is_rename {
                continue;
            }
            let Some(second) = fields.next() else { break };
            merge_rename(status, &text(first), &text(second));
        }
        Ok(())
    }
}

fn is_unstaged_delete(file: &ChangedFile) -> bool {
    file.staged == UNCHANGED && file.unstaged == DELETED
}

fn merge_rename(status: &mut Status, original_path: &str, path: &str) {
    let old_position = status
        .files
        .iter()
        .position(|file| file.path == original_path && is_unstaged_delete(file));
    let new_position = status
        .files
        .iter()
        .position(|file| file.path == path && file.unstaged == UNTRACKED);
    let (Some(old_position), Some(new_position)) = (old_position, new_position) else {
        return;
    };
    let old_file = status.files[old_position].clone();
    let new_file = &mut status.files[new_position];
    new_file.original_path = Some(old_file.path);
    new_file.original_id = Some(old_file.id);
    new_file.unstaged = RENAMED.into();
    status.files.remove(old_position);
}
