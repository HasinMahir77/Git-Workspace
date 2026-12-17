use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct GitHubAccounts {
    pub accounts: Vec<GitHubAccount>,
    pub has_environment_token: bool,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct GitHubAccount {
    pub login: String,
    pub is_active: bool,
    pub is_authenticated: bool,
}

#[derive(Debug, Default, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub branch: Option<String>,
    pub upstream: Option<String>,
    pub is_unborn: bool,
    pub has_upstream_ref: bool,
    pub ahead: u32,
    pub behind: u32,
    pub files: Vec<ChangedFile>,
}

#[derive(Clone, Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct ChangedFile {
    pub id: String,
    pub path: String,
    pub original_path: Option<String>,
    #[serde(skip)]
    pub(crate) original_id: Option<String>,
    pub staged: String,
    pub unstaged: String,
    pub has_conflict: bool,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct PushTarget {
    pub remote: String,
    pub reference: String,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct CommitFile {
    pub path: String,
    pub original_path: Option<String>,
    pub status: String,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct Commit {
    pub id: String,
    pub summary: String,
    pub author: String,
    pub author_email: String,
    pub date: String,
    pub tags: Vec<String>,
    pub branches: Vec<String>,
    pub parents: Vec<String>,
    pub is_unpushed: bool,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct CommitGraph {
    pub head: Option<String>,
    pub commits: Vec<Commit>,
    pub is_truncated: bool,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct BranchNode {
    pub name: String,
    pub parent: Option<String>,
    pub tip: String,
    pub summary: String,
    pub author: String,
    pub date: String,
    pub upstream: Option<String>,
    pub is_current: bool,
    pub is_merged: bool,
    pub ahead: u32,
    pub behind: u32,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct BranchTree {
    pub root: Option<String>,
    pub branches: Vec<BranchNode>,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct SyncState {
    pub remotes: Vec<String>,
    pub fetch_remote: Option<String>,
    pub has_configured_upstream: bool,
    pub push_target: Option<PushTarget>,
    pub push_ahead: Option<u32>,
}

#[derive(Clone, Debug, Serialize, TS)]
pub struct RepositoryInfo {
    pub id: String,
    pub name: String,
    pub path: String,
}

#[derive(Debug, Deserialize, TS)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum Operation {
    Stage {
        ids: Vec<String>,
    },
    Unstage {
        ids: Vec<String>,
    },
    Commit {
        summary: String,
        body: String,
    },
    SwitchBranch {
        branch: String,
    },
    CreateBranch {
        branch: String,
        start: Option<String>,
    },
    Discard {
        ids: Vec<String>,
    },
    AddToGitignore {
        pattern: String,
    },
    RevertCommit {
        commit: String,
    },
    CheckoutCommit {
        commit: String,
    },
    Fetch {
        remote: String,
    },
    AddRemote {
        name: String,
        url: String,
    },
    Pull,
    Amend {
        summary: String,
        body: String,
    },
    UndoCommit,
    DeleteBranch {
        branch: String,
        should_force: bool,
    },
    RenameBranch {
        from: String,
        to: String,
    },
    Squash {
        commit: String,
        onto: String,
    },
    ResolveConflict {
        id: String,
        content: String,
    },
    Merge {
        other: String,
        expected_id: String,
    },
    Rebase {
        onto: String,
        expected_id: String,
    },
    CherryPick {
        commit: String,
        destination: Option<String>,
    },
    CheckoutRemote {
        remote_branch: String,
    },
    StashPush {
        should_include_untracked: bool,
    },
    StashApply {
        id: String,
    },
    StashDrop {
        id: String,
    },
    StageHunk {
        id: String,
        index: u32,
        header: String,
    },
    UnstageHunk {
        id: String,
        index: u32,
        header: String,
    },
    StageLines {
        id: String,
        index: u32,
        header: String,
        lines: Vec<u32>,
    },
    UnstageLines {
        id: String,
        index: u32,
        header: String,
        lines: Vec<u32>,
    },
    ContinueIntegration,
    AbortIntegration,
    SkipIntegration,
    Push {
        target: PushTarget,
    },
    Publish {
        remote: String,
    },
}

#[derive(Debug, Serialize, TS)]
pub struct ToolVersion {
    pub name: String,
    pub version: Option<String>,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct Comparison {
    pub current: String,
    pub current_id: String,
    pub other: String,
    pub other_id: String,
    pub merge_base: Option<String>,
    pub current_only: Vec<Commit>,
    pub other_only: Vec<Commit>,
    pub diff: String,
}

#[derive(Debug, Serialize, TS)]
pub struct BranchGroups {
    pub local: Vec<String>,
    pub remote: Vec<String>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub enum IntegrationKind {
    Merge,
    Rebase,
    CherryPick,
    Revert,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct Recovery {
    pub kind: Option<IntegrationKind>,
    pub unmerged: Vec<ChangedFile>,
}

impl IntegrationKind {
    pub fn label(self) -> &'static str {
        match self {
            Self::Merge => "Merge",
            Self::Rebase => "Rebase",
            Self::CherryPick => "Cherry-pick",
            Self::Revert => "Revert",
        }
    }
}

#[derive(Debug, Serialize, TS)]
pub struct StashEntry {
    pub id: String,
    pub message: String,
}

#[derive(Debug, Default, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct DiffOptions {
    pub should_ignore_whitespace: bool,
    pub context_lines: Option<u32>,
}

impl DiffOptions {
    /// Git flags for these options. Staging uses the default diff, so hunks stay stable.
    pub(crate) fn arguments(&self) -> Vec<String> {
        let mut arguments = Vec::new();
        if self.should_ignore_whitespace {
            arguments.push("-w".to_owned());
        }
        if let Some(lines) = self.context_lines {
            arguments.push(format!("-U{lines}"));
        }
        arguments
    }
}

#[derive(Debug, Serialize, TS)]
pub struct CommitMessage {
    pub summary: String,
    pub body: String,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct BlameLine {
    pub line: u32,
    pub commit: String,
    pub author: String,
    pub authored_at: u32,
    pub summary: String,
    pub text: String,
}

#[derive(Debug, Serialize, TS)]
pub struct ConflictSides {
    pub base: Option<String>,
    pub ours: Option<String>,
    pub theirs: Option<String>,
    pub working: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub enum CheckSummary {
    None,
    Pending,
    Failing,
    Passing,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
pub struct PullRequest {
    pub number: u32,
    pub title: String,
    pub state: String,
    pub url: String,
    pub is_draft: bool,
    pub checks: CheckSummary,
}

#[derive(Debug, Serialize, TS)]
pub struct AvailableUpdate {
    pub version: String,
}
