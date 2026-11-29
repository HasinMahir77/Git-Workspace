mod support;

use git_gui_core::Repository;
use support::{Checkout, commit_file};

fn file_ids(repository: &Repository, paths: &[&str]) -> Vec<String> {
    let files = repository.status().unwrap().files;
    paths
        .iter()
        .map(|path| {
            files
                .iter()
                .find(|file| file.path == *path)
                .unwrap_or_else(|| panic!("{path} is not changed"))
                .id
                .clone()
        })
        .collect()
}

fn staged_paths(repository: &Repository) -> Vec<String> {
    repository
        .status()
        .unwrap()
        .files
        .into_iter()
        .filter(|file| file.staged != ".")
        .map(|file| file.path)
        .collect()
}

#[test]
fn staging_several_files_at_once_leaves_unselected_files_alone() {
    let checkout = Checkout::new();
    commit_file(&checkout, "tracked.txt", "one\n", "tracked");
    checkout.write("tracked.txt", "two\n");
    checkout.write("new[1].txt", "new\n");
    checkout.write("left.txt", "left\n");
    let repository = Repository::open(checkout.path()).unwrap();

    repository
        .stage(&file_ids(&repository, &["tracked.txt", "new[1].txt"]))
        .unwrap();

    assert_eq!(staged_paths(&repository), ["new[1].txt", "tracked.txt"]);
}

#[test]
fn unstaging_several_files_at_once_keeps_their_edits_in_the_working_tree() {
    let checkout = Checkout::new();
    commit_file(&checkout, "first.txt", "one\n", "first");
    commit_file(&checkout, "second.txt", "one\n", "second");
    commit_file(&checkout, "third.txt", "one\n", "third");
    for path in ["first.txt", "second.txt", "third.txt"] {
        checkout.write(path, "edited\n");
    }
    checkout.git(&["add", "."]);
    let repository = Repository::open(checkout.path()).unwrap();

    repository
        .unstage(&file_ids(&repository, &["first.txt", "second.txt"]))
        .unwrap();

    assert_eq!(staged_paths(&repository), ["third.txt"]);
    assert_eq!(
        std::fs::read_to_string(checkout.path().join("first.txt")).unwrap(),
        "edited\n"
    );
}

#[test]
fn discarding_tracked_and_untracked_files_at_once_keeps_every_copy_in_the_trash() {
    let checkout = Checkout::new();
    commit_file(&checkout, "notes.txt", "one\n", "notes");
    commit_file(&checkout, "kept.txt", "one\n", "kept");
    checkout.write("notes.txt", "edited\n");
    checkout.write("kept.txt", "kept edit\n");
    checkout.write("scratch.txt", "scratch\n");
    checkout.write("added.txt", "added\n");
    checkout.git(&["add", "added.txt"]);
    let repository = Repository::open(checkout.path()).unwrap();
    let trash = tempfile::TempDir::new().unwrap();

    repository
        .discard(
            &file_ids(&repository, &["notes.txt", "scratch.txt", "added.txt"]),
            trash.path(),
        )
        .unwrap();

    let remaining: Vec<_> = repository
        .status()
        .unwrap()
        .files
        .into_iter()
        .map(|file| file.path)
        .collect();
    assert_eq!(remaining, ["kept.txt"]);
    assert_eq!(
        std::fs::read_to_string(checkout.path().join("notes.txt")).unwrap(),
        "one\n"
    );
    for (name, content) in [
        ("notes.txt", "edited\n"),
        ("scratch.txt", "scratch\n"),
        ("added.txt", "added\n"),
    ] {
        assert_eq!(
            std::fs::read_to_string(trash.path().join("files").join(name)).unwrap(),
            content
        );
    }
}

#[test]
fn unstaging_fails_without_changing_anything_when_one_file_is_conflicted() {
    let checkout = support::diverged_checkout();
    commit_file(&checkout, "shared.txt", "main\n", "main shared");
    checkout.git(&["switch", "-c", "other", "HEAD~1"]);
    commit_file(&checkout, "shared.txt", "other\n", "other shared");
    let merge = std::process::Command::new("git")
        .current_dir(checkout.path())
        .args(["merge", "main"])
        .output()
        .unwrap();
    assert!(!merge.status.success());
    checkout.write("base.txt", "edited\n");
    checkout.git(&["add", "base.txt"]);
    let repository = Repository::open(checkout.path()).unwrap();

    let error = repository
        .unstage(&file_ids(&repository, &["base.txt", "shared.txt"]))
        .unwrap_err();

    assert!(error.contains("conflict"), "{error}");
    assert!(staged_paths(&repository).contains(&"base.txt".to_owned()));
}

#[test]
fn discarding_fails_without_changing_anything_when_a_file_is_no_longer_changed() {
    let checkout = Checkout::new();
    commit_file(&checkout, "notes.txt", "one\n", "notes");
    checkout.write("notes.txt", "edited\n");
    let repository = Repository::open(checkout.path()).unwrap();
    let mut ids = file_ids(&repository, &["notes.txt"]);
    ids.push("6d697373696e672e747874".into());
    let trash = tempfile::TempDir::new().unwrap();

    let error = repository.discard(&ids, trash.path()).unwrap_err();

    assert!(error.contains("no longer"), "{error}");
    assert_eq!(
        std::fs::read_to_string(checkout.path().join("notes.txt")).unwrap(),
        "edited\n"
    );
}
