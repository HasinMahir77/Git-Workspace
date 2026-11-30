mod support;

use std::{
    sync::mpsc::{Receiver, channel},
    time::Duration,
};

use git_gui_core::Repository;
use support::{Checkout, commit_file};

const CHANGE_TIMEOUT: Duration = Duration::from_secs(5);
const QUIET_PERIOD: Duration = Duration::from_millis(1500);

fn watched(checkout: &Checkout) -> (git_gui_core::RepositoryWatcher, Receiver<()>) {
    let repository = Repository::open(checkout.path()).unwrap();
    let (sender, receiver) = channel();
    let watcher = repository
        .watch(move || {
            let _ = sender.send(());
        })
        .unwrap();
    (watcher, receiver)
}

#[test]
fn a_commit_made_outside_the_app_is_reported() {
    let checkout = Checkout::new();
    commit_file(&checkout, "tracked.txt", "one\n", "first");
    let (_watcher, changes) = watched(&checkout);

    checkout.write("tracked.txt", "two\n");
    checkout.git(&["commit", "-am", "second"]);

    assert!(changes.recv_timeout(CHANGE_TIMEOUT).is_ok());
}

#[test]
fn a_commit_that_leaves_the_index_alone_is_reported() {
    let checkout = Checkout::new();
    commit_file(&checkout, "tracked.txt", "one\n", "first");
    let (_watcher, changes) = watched(&checkout);

    checkout.git(&["commit", "--allow-empty", "-m", "empty"]);

    assert!(changes.recv_timeout(CHANGE_TIMEOUT).is_ok());
}

#[test]
fn a_branch_created_outside_the_app_is_reported() {
    let checkout = Checkout::new();
    commit_file(&checkout, "tracked.txt", "one\n", "first");
    let (_watcher, changes) = watched(&checkout);

    checkout.git(&["branch", "feature/login"]);

    assert!(changes.recv_timeout(CHANGE_TIMEOUT).is_ok());
}

#[test]
fn a_quiet_repository_reports_nothing() {
    let checkout = Checkout::new();
    commit_file(&checkout, "tracked.txt", "one\n", "first");
    let (_watcher, changes) = watched(&checkout);

    assert!(changes.recv_timeout(QUIET_PERIOD).is_err());
}

#[test]
fn a_burst_of_git_activity_is_coalesced() {
    const COMMITS: usize = 8;
    let checkout = Checkout::new();
    commit_file(&checkout, "tracked.txt", "one\n", "first");
    let (_watcher, changes) = watched(&checkout);

    for number in 0..COMMITS {
        checkout.git(&["commit", "--allow-empty", "-m", &format!("commit {number}")]);
    }

    assert!(changes.recv_timeout(CHANGE_TIMEOUT).is_ok());
    let reports = 1 + changes.try_iter().count() + changes.recv_timeout(QUIET_PERIOD).iter().count();
    assert!(reports < COMMITS, "{reports} reports for {COMMITS} commits");
}

#[test]
fn a_commit_in_a_linked_worktree_is_reported() {
    let checkout = Checkout::new();
    commit_file(&checkout, "tracked.txt", "one\n", "first");
    let linked = checkout.path().join("linked");
    checkout.git(&["worktree", "add", linked.to_str().unwrap(), "-b", "other"]);
    let (_watcher, changes) = watched(&checkout);

    support::git(&linked, &["commit", "--allow-empty", "-m", "elsewhere"]);

    assert!(changes.recv_timeout(CHANGE_TIMEOUT).is_ok());
}
