use std::{
    ffi::{OsStr, OsString},
    os::unix::ffi::{OsStrExt, OsStringExt},
    path::{Path, PathBuf},
};

use crate::{
    ChangedFile, DiffOptions, Execution, Status,
    git::{git, git_allow_one, git_with_index_file, parse_status, stream_git, text},
};

#[derive(Clone)]
pub struct Repository {
    root: PathBuf,
    common_directory: PathBuf,
    git_directory: PathBuf,
}

impl Repository {
    pub fn init_into(parent: &Path, name: &str) -> Result<Self, String> {
        validate_folder_name(name)?;
        let directory = parent.join(name);
        std::fs::create_dir(&directory).map_err(|error| {
            if error.kind() == std::io::ErrorKind::AlreadyExists {
                "That destination already exists. Choose a new folder name.".to_owned()
            } else {
                format!("Could not create the repository folder: {error}")
            }
        })?;
        if let Err(error) = git(&directory, ["init"]) {
            let _ = std::fs::remove_dir(&directory);
            return Err(error);
        }
        Self::open(&directory)
    }

    pub fn clone_into(
        parent: &Path,
        name: &str,
        source: &str,
        execution: &Execution<'_>,
    ) -> Result<Self, String> {
        validate_folder_name(name)?;
        if source.trim().is_empty() {
            return Err("Enter a repository URL or local path.".into());
        }
        stream_git(
            parent,
            &[
                "-c",
                "protocol.ext.allow=never",
                "clone",
                "--progress",
                "--",
                source,
                name,
            ],
            execution,
        )?;
        Self::open(&parent.join(name))
    }

    pub fn open(directory: &Path) -> Result<Self, String> {
        let root = path_output(&git(directory, ["rev-parse", "--show-toplevel"])?);
        let common_directory = path_output(&git(
            &root,
            ["rev-parse", "--path-format=absolute", "--git-common-dir"],
        )?)
        .canonicalize()
        .map_err(|error| error.to_string())?;
        let git_directory = path_output(&git(&root, ["rev-parse", "--absolute-git-dir"])?)
            .canonicalize()
            .map_err(|error| error.to_string())?;
        Ok(Self {
            root,
            common_directory,
            git_directory,
        })
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    pub fn common_directory(&self) -> &Path {
        &self.common_directory
    }

    pub(crate) fn git_directory(&self) -> &Path {
        &self.git_directory
    }

    pub fn status(&self) -> Result<Status, String> {
        let mut status = parse_status(&git(
            self.root(),
            [
                "--no-optional-locks",
                "status",
                "--porcelain=v2",
                "--branch",
                "-z",
                "--untracked-files=all",
            ],
        )?)?;
        self.pair_worktree_renames(&mut status)?;
        Ok(status)
    }

    pub fn commit(
        &self,
        summary: &str,
        body: &str,
        execution: &Execution<'_>,
    ) -> Result<(), String> {
        if summary.trim().is_empty() || summary.contains(['\r', '\n']) {
            return Err("Enter a one-line commit summary.".into());
        }
        let mut arguments = vec!["commit", "-m", summary.trim()];
        if !body.trim().is_empty() {
            arguments.extend(["-m", body]);
        }
        stream_git(self.root(), &arguments, execution)
    }

    pub fn stage(&self, ids: &[String]) -> Result<(), String> {
        let (_, files) = self.changed_files(ids)?;
        let paths = batch_paths(&files, |file| file.unstaged == "R")?;
        self.git_with_paths(&["--literal-pathspecs", "add", "--"], paths)?;
        Ok(())
    }

    pub fn diff(&self, id: &str, is_staged: bool) -> Result<String, String> {
        self.diff_with(id, is_staged, &DiffOptions::default())
    }

    pub fn diff_with(
        &self,
        id: &str,
        is_staged: bool,
        options: &DiffOptions,
    ) -> Result<String, String> {
        let (_, file) = self.changed_file(id)?;
        let scratch_index = if !is_staged && file.unstaged == "R" {
            Some(self.scratch_index(&[decode_path(&file.id)?])?)
        } else {
            None
        };
        let output = if !is_staged && file.unstaged == "?" {
            let mut path = OsString::from("./");
            path.push(decode_path(id)?);
            git_allow_one(
                self.root(),
                [
                    OsString::from("diff"),
                    "--no-index".into(),
                    "--no-ext-diff".into(),
                    "--no-textconv".into(),
                ]
                .into_iter()
                .chain(options.arguments().into_iter().map(OsString::from))
                .chain(["--".into(), "/dev/null".into(), path]),
            )?
        } else {
            let mut arguments = vec![
                "--literal-pathspecs",
                "diff",
                "--no-ext-diff",
                "--no-textconv",
                "--find-renames",
            ];
            let option_arguments = options.arguments();
            arguments.extend(option_arguments.iter().map(String::as_str));
            if is_staged {
                arguments.push("--cached");
            }
            arguments.push("--");
            match &scratch_index {
                Some(index) => self.with_path_in_index(&arguments, &file, index.file())?,
                None => self.with_path(&arguments, &file, true)?,
            }
        };
        Ok(text(&output))
    }

    pub fn unstage(&self, ids: &[String]) -> Result<(), String> {
        let (is_unborn, files) = self.changed_files(ids)?;
        if files.iter().any(|file| file.has_conflict) {
            return Err("Resolve the conflict before unstaging this file.".into());
        }
        let arguments: &[&str] = if is_unborn {
            &["--literal-pathspecs", "rm", "--cached", "--"]
        } else {
            &["--literal-pathspecs", "restore", "--staged", "--"]
        };
        let paths = batch_paths(&files, |file| file.staged == "R")?;
        self.git_with_paths(arguments, paths)
    }

    pub(crate) fn changed_file(&self, id: &str) -> Result<(bool, ChangedFile), String> {
        let status = self.status()?;
        let file = status
            .files
            .into_iter()
            .find(|file| file.id == id)
            .ok_or("This file is no longer in the change list. Refresh and try again.")?;
        Ok((status.is_unborn, file))
    }

    pub(crate) fn changed_files(&self, ids: &[String]) -> Result<(bool, Vec<ChangedFile>), String> {
        let status = self.status()?;
        let files = ids
            .iter()
            .map(|id| {
                status
                    .files
                    .iter()
                    .find(|file| &file.id == id)
                    .cloned()
                    .ok_or(
                        "A file is no longer in the change list. Refresh and try again.".to_owned(),
                    )
            })
            .collect::<Result<_, _>>()?;
        Ok((status.is_unborn, files))
    }

    pub(crate) fn git_with_paths(
        &self,
        arguments: &[&str],
        paths: Vec<OsString>,
    ) -> Result<(), String> {
        if paths.is_empty() {
            return Ok(());
        }
        let mut arguments: Vec<OsString> = arguments.iter().map(OsString::from).collect();
        arguments.extend(paths);
        git(self.root(), arguments).map(|_| ())
    }

    pub(crate) fn with_path(
        &self,
        arguments: &[&str],
        file: &ChangedFile,
        has_original: bool,
    ) -> Result<Vec<u8>, String> {
        git(self.root(), path_arguments(arguments, file, has_original)?)
    }

    fn with_path_in_index(
        &self,
        arguments: &[&str],
        file: &ChangedFile,
        index_file: &Path,
    ) -> Result<Vec<u8>, String> {
        git_with_index_file(self.root(), index_file, path_arguments(arguments, file, true)?)
    }
}

fn path_arguments(
    arguments: &[&str],
    file: &ChangedFile,
    has_original: bool,
) -> Result<Vec<OsString>, String> {
    let mut arguments: Vec<OsString> = arguments.iter().map(OsString::from).collect();
    arguments.push(decode_path(&file.id)?);
    if let Some(original) = file.original_id.as_deref().filter(|_| has_original) {
        arguments.push(decode_path(original)?);
    }
    Ok(arguments)
}

pub(crate) fn batch_paths(
    files: &[ChangedFile],
    has_original: impl Fn(&ChangedFile) -> bool,
) -> Result<Vec<OsString>, String> {
    let mut paths = Vec::new();
    for file in files {
        paths.push(decode_path(&file.id)?);
        if let Some(original) = file.original_id.as_deref().filter(|_| has_original(file)) {
            paths.push(decode_path(original)?);
        }
    }
    Ok(paths)
}

fn validate_folder_name(name: &str) -> Result<(), String> {
    if name.trim().is_empty() || name.contains(['/', '\0']) || name == "." || name == ".." {
        return Err("Enter a single folder name for the checkout.".into());
    }
    Ok(())
}

fn path_output(bytes: &[u8]) -> PathBuf {
    OsStr::from_bytes(bytes.strip_suffix(b"\n").unwrap_or(bytes)).into()
}

pub(crate) fn decode_path(id: &str) -> Result<OsString, String> {
    let bytes = id
        .as_bytes()
        .chunks(2)
        .map(|pair| {
            std::str::from_utf8(pair)
                .ok()
                .and_then(|value| u8::from_str_radix(value, 16).ok())
        })
        .collect::<Option<Vec<_>>>()
        .ok_or("Invalid file ID")?;
    Ok(OsString::from_vec(bytes))
}
