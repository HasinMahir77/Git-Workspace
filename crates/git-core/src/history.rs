use crate::{
    Commit, CommitFile, CommitGraph, DiffOptions, Execution, Repository,
    git::{git, text},
};
use std::collections::HashSet;

pub const HISTORY_PAGE_SIZE: u32 = 30;
pub const GRAPH_COMMIT_LIMIT: u32 = 1000;

impl Repository {
    pub fn history(&self, offset: u32) -> Result<Vec<Commit>, String> {
        self.history_for(offset, HISTORY_PAGE_SIZE, &["HEAD"])
    }

    /// Lists the newest commits from every branch, tag, and HEAD, children before parents.
    pub fn commit_graph(&self) -> Result<CommitGraph, String> {
        let mut commits = self.history_for(
            0,
            GRAPH_COMMIT_LIMIT + 1,
            &["--topo-order", "--branches", "--remotes", "--tags", "HEAD"],
        )?;
        let is_truncated = commits.len() > GRAPH_COMMIT_LIMIT as usize;
        commits.truncate(GRAPH_COMMIT_LIMIT as usize);
        let head = if commits.is_empty() {
            None
        } else {
            Some(text(&git(self.root(), ["rev-parse", "HEAD"])?).trim().to_string())
        };
        Ok(CommitGraph {
            head,
            commits,
            is_truncated,
        })
    }

    fn history_for(
        &self,
        offset: u32,
        limit: u32,
        revisions: &[&str],
    ) -> Result<Vec<Commit>, String> {
        let status = self.status()?;
        if status.is_unborn {
            return Ok(Vec::new());
        }
        let max_count = format!("--max-count={limit}");
        let skip = format!("--skip={offset}");
        let mut log_arguments = vec!["log", "-z", COMMIT_FORMAT, &max_count, &skip];
        log_arguments.extend(revisions);
        log_arguments.push("--");
        let output = git(self.root(), log_arguments)?;
        let mut commits = parse_commits(&output)?;
        if status.branch.is_some() {
            let arguments = if status.has_upstream_ref {
                vec!["rev-list", "HEAD", "--not", "@{upstream}", "--"]
            } else {
                vec!["rev-list", "HEAD", "--not", "--remotes", "--"]
            };
            let unpushed = git(self.root(), arguments)?;
            let unpushed = text(&unpushed);
            let ids: HashSet<&str> = unpushed.lines().collect();
            for commit in &mut commits {
                commit.is_unpushed = ids.contains(commit.id.as_str());
            }
        }
        Ok(commits)
    }

    pub fn commit_diff(&self, id: &str, paths: &[String]) -> Result<String, String> {
        self.commit_diff_with(id, paths, &DiffOptions::default())
    }

    pub fn commit_diff_with(
        &self,
        id: &str,
        paths: &[String],
        options: &DiffOptions,
    ) -> Result<String, String> {
        require_commit_id(id)?;
        let option_arguments = options.arguments();
        let mut arguments: Vec<&str> = vec![
            "--literal-pathspecs",
            "show",
            "--format=",
            "--root",
            "--diff-merges=first-parent",
            "--no-ext-diff",
            "--no-textconv",
            "--no-color",
            "--find-renames",
        ];
        arguments.extend(option_arguments.iter().map(String::as_str));
        arguments.extend([id, "--"]);
        arguments.extend(paths.iter().map(String::as_str));
        Ok(text(&git(self.root(), arguments)?))
    }

    /// Lists the files one commit changed, compared with its first parent.
    pub fn commit_files(&self, id: &str) -> Result<Vec<CommitFile>, String> {
        require_commit_id(id)?;
        let output = git(
            self.root(),
            [
                "show",
                "--format=",
                "--root",
                "--diff-merges=first-parent",
                "--name-status",
                "-z",
                "--find-renames",
                id,
                "--",
            ],
        )?;
        let mut fields = output
            .split(|byte| *byte == 0)
            .filter(|field| !field.is_empty());
        let mut files = Vec::new();
        while let Some(status) = fields.next() {
            let status = text(status);
            let letter = status.chars().next().unwrap_or('M');
            let is_pair = matches!(letter, 'R' | 'C');
            let first = text(fields.next().ok_or("Git listed a file without a path.")?);
            let (path, original_path) = if is_pair {
                (
                    text(fields.next().ok_or("Git listed a rename without a path.")?),
                    Some(first),
                )
            } else {
                (first, None)
            };
            files.push(CommitFile {
                path,
                original_path,
                status: letter.to_string(),
            });
        }
        Ok(files)
    }

    pub fn branches(&self) -> Result<Vec<String>, String> {
        self.lines(&["for-each-ref", "--format=%(refname:strip=2)", "refs/heads/"])
    }

    pub fn switch(
        &self,
        branch: &str,
        should_create: bool,
        execution: &Execution<'_>,
    ) -> Result<(), String> {
        self.require_no_paused_operation()?;
        if should_create {
            if branch.starts_with('-') || branch.starts_with('@') {
                return Err("Enter a valid branch name.".into());
            }
            git(
                self.root(),
                ["check-ref-format", &format!("refs/heads/{branch}")],
            )?;
            crate::git::stream_git(self.root(), &["switch", "--create", branch], execution)
        } else if self.branches()?.iter().any(|name| name == branch) {
            crate::git::stream_git(
                self.root(),
                &["switch", "--no-guess", "--", branch],
                execution,
            )
        } else {
            Err("That local branch is no longer available.".into())
        }
    }
}

pub(crate) const COMMIT_FORMAT: &str = "--format=%H%x00%an%x00%aI%x00%s%x00%ae%x00%D%x00%P";

pub(crate) fn parse_commits(output: &[u8]) -> Result<Vec<Commit>, String> {
    let output = output.strip_suffix(&[0]).unwrap_or(output);
    if output.is_empty() {
        return Ok(Vec::new());
    }
    let fields: Vec<_> = output.split(|byte| *byte == 0).collect();
    fields
        .chunks(7)
        .map(|fields| {
            let [id, author, date, summary, author_email, refs, parents] = fields else {
                return Err("Invalid Git history record".into());
            };
            Ok(Commit {
                id: text(id),
                author: text(author),
                date: text(date),
                summary: text(summary),
                author_email: text(author_email),
                tags: tags_in(&text(refs)),
                branches: branches_in(&text(refs)),
                parents: text(parents).split_whitespace().map(str::to_string).collect(),
                is_unpushed: false,
            })
        })
        .collect()
}

fn tags_in(refs: &str) -> Vec<String> {
    refs.split(", ")
        .filter_map(|name| name.strip_prefix("tag: "))
        .map(str::to_string)
        .collect()
}

fn branches_in(refs: &str) -> Vec<String> {
    refs.split(", ")
        .filter(|name| !name.is_empty() && !name.starts_with("tag: ") && !name.ends_with("/HEAD"))
        .map(|name| name.strip_prefix("HEAD -> ").unwrap_or(name))
        .filter(|name| *name != "HEAD")
        .map(str::to_string)
        .collect()
}

fn require_commit_id(id: &str) -> Result<(), String> {
    if matches!(id.len(), 40 | 64) && id.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        Ok(())
    } else {
        Err("Invalid commit ID".into())
    }
}
