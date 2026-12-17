mod support;

use git_gui_core::Repository;
use support::{Checkout, commit_file, diverged_checkout};

#[test]
fn history_lists_author_email_and_release_tags_per_commit() {
    let checkout = Checkout::new();
    commit_file(&checkout, "notes.txt", "one\n", "first");
    checkout.git(&["tag", "v1.0.0"]);
    checkout.git(&["tag", "-a", "v1.0.1", "-m", "patch"]);
    commit_file(&checkout, "notes.txt", "two\n", "second");
    let repository = Repository::open(checkout.path()).unwrap();

    let commits = repository.history(0).unwrap();
    let mut tags = commits[1].tags.clone();
    tags.sort();

    assert_eq!(commits[0].summary, "second");
    assert!(commits[0].tags.is_empty());
    assert_eq!(commits[1].author_email, "fixture@example.test");
    assert_eq!(tags, vec!["v1.0.0", "v1.0.1"]);
}

#[test]
fn history_marks_commits_not_reachable_from_upstream() {
    let checkout = Checkout::new();
    commit_file(&checkout, "notes.txt", "one\n", "shared");
    checkout.git(&["update-ref", "refs/remotes/origin/main", "HEAD"]);
    checkout.git(&["config", "branch.main.remote", "origin"]);
    checkout.git(&["config", "branch.main.merge", "refs/heads/main"]);
    commit_file(&checkout, "notes.txt", "two\n", "local");
    let repository = Repository::open(checkout.path()).unwrap();

    let commits = repository.history(0).unwrap();
    assert!(commits[0].is_unpushed);
    assert!(!commits[1].is_unpushed);
}

#[test]
fn history_without_upstream_excludes_commits_reachable_from_remote_branches() {
    let checkout = Checkout::new();
    commit_file(&checkout, "notes.txt", "one\n", "shared");
    checkout.git(&["update-ref", "refs/remotes/origin/main", "HEAD"]);
    commit_file(&checkout, "notes.txt", "two\n", "local");
    let repository = Repository::open(checkout.path()).unwrap();

    let commits = repository.history(0).unwrap();
    assert!(commits[0].is_unpushed);
    assert!(!commits[1].is_unpushed);
}

#[test]
fn history_marks_unpushed_commits_on_later_pages() {
    let checkout = Checkout::new();
    commit_file(&checkout, "notes.txt", "one\n", "shared");
    checkout.git(&["update-ref", "refs/remotes/origin/main", "HEAD"]);
    for _ in 0..31 {
        checkout.git(&["commit", "--allow-empty", "-m", "local"]);
    }
    let repository = Repository::open(checkout.path()).unwrap();

    let commits = repository.history(30).unwrap();
    assert!(commits[0].is_unpushed);
    assert!(!commits[1].is_unpushed);
}

#[test]
fn commit_graph_lists_commits_from_every_branch_with_parents_and_branch_names() {
    let checkout = Checkout::new();
    commit_file(&checkout, "notes.txt", "one\n", "base");
    checkout.git(&["switch", "-c", "feature"]);
    commit_file(&checkout, "feature.txt", "feature\n", "feature work");
    checkout.git(&["switch", "main"]);
    commit_file(&checkout, "notes.txt", "two\n", "main work");
    let repository = Repository::open(checkout.path()).unwrap();

    let commits = repository.commit_graph().unwrap().commits;
    let summaries: Vec<_> = commits.iter().map(|commit| commit.summary.as_str()).collect();
    let base = commits.iter().find(|commit| commit.summary == "base").unwrap();
    let feature = commits.iter().find(|commit| commit.summary == "feature work").unwrap();
    let main = commits.iter().find(|commit| commit.summary == "main work").unwrap();

    assert_eq!(commits.len(), 3);
    assert_eq!(summaries.last(), Some(&"base"));
    assert_eq!(feature.parents, vec![base.id.clone()]);
    assert_eq!(main.parents, vec![base.id.clone()]);
    assert_eq!(feature.branches, vec!["feature"]);
    assert_eq!(main.branches, vec!["main"]);
}

#[test]
fn commit_graph_keeps_both_parents_of_a_merge_and_labels_remote_branches() {
    let checkout = diverged_checkout();
    checkout.git(&["merge", "--no-ff", "feature", "-m", "merge feature"]);
    checkout.git(&["update-ref", "refs/remotes/origin/main", "HEAD"]);
    checkout.git(&["symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main"]);
    let repository = Repository::open(checkout.path()).unwrap();

    let commits = repository.commit_graph().unwrap().commits;

    assert_eq!(commits[0].summary, "merge feature");
    assert_eq!(commits[0].parents.len(), 2);
    assert_eq!(commits[0].branches, vec!["main", "origin/main"]);
}

#[test]
fn commit_graph_reports_the_checked_out_commit_as_head() {
    let checkout = diverged_checkout();
    let repository = Repository::open(checkout.path()).unwrap();

    let graph = repository.commit_graph().unwrap();

    assert_eq!(graph.head, Some(checkout.git(&["rev-parse", "HEAD"]).trim().to_string()));
    assert!(!graph.is_truncated);
}

#[test]
fn commit_graph_of_an_empty_repository_has_no_head() {
    let checkout = Checkout::new();
    let repository = Repository::open(checkout.path()).unwrap();

    let graph = repository.commit_graph().unwrap();

    assert!(graph.commits.is_empty());
    assert_eq!(graph.head, None);
}
