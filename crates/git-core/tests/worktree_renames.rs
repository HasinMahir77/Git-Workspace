mod support;

use git_gui_core::Repository;
use support::{Checkout, commit_file};

const CONTENT: &str = "line one\nline two\nline three\nline four\nline five\n";

fn checkout_with_moved_file() -> Checkout {
    let checkout = Checkout::new();
    commit_file(&checkout, "old.txt", CONTENT, "add old");
    commit_file(&checkout, "keep.txt", "keep\n", "add keep");
    std::fs::rename(checkout.path().join("old.txt"), checkout.path().join("new.txt")).unwrap();
    checkout
}

#[test]
fn an_unstaged_move_shows_as_one_rename() {
    let checkout = checkout_with_moved_file();
    let repository = Repository::open(checkout.path()).unwrap();

    let files = repository.status().unwrap().files;

    assert_eq!(files.len(), 1, "{files:?}");
    assert_eq!(files[0].path, "new.txt");
    assert_eq!(files[0].original_path.as_deref(), Some("old.txt"));
    assert_eq!(files[0].unstaged, "R");
    assert_eq!(files[0].staged, ".");
}

#[test]
fn a_moved_file_with_edits_still_pairs_when_mostly_similar() {
    let checkout = checkout_with_moved_file();
    checkout.write("new.txt", &format!("{CONTENT}line six\n"));
    let repository = Repository::open(checkout.path()).unwrap();

    let files = repository.status().unwrap().files;

    assert_eq!(files.len(), 1, "{files:?}");
    assert_eq!(files[0].original_path.as_deref(), Some("old.txt"));
}

#[test]
fn an_unrelated_new_file_stays_untracked() {
    let checkout = checkout_with_moved_file();
    checkout.write("other.txt", "nothing in common\n");
    let repository = Repository::open(checkout.path()).unwrap();

    let files = repository.status().unwrap().files;

    assert!(files.iter().any(|file| file.path == "other.txt" && file.unstaged == "?"), "{files:?}");
}

#[test]
fn listing_a_move_leaves_the_real_index_untouched() {
    let checkout = checkout_with_moved_file();
    let repository = Repository::open(checkout.path()).unwrap();

    repository.status().unwrap();

    assert_eq!(checkout.git(&["ls-files"]), "keep.txt\nold.txt\n");
}

#[test]
fn the_diff_of_an_unstaged_move_names_both_paths() {
    let checkout = checkout_with_moved_file();
    let repository = Repository::open(checkout.path()).unwrap();
    let file = repository.status().unwrap().files.remove(0);

    let patch = repository.diff(&file.id, false).unwrap();

    assert!(patch.contains("rename from old.txt"), "{patch}");
    assert!(patch.contains("rename to new.txt"), "{patch}");
}

#[test]
fn staging_a_move_stages_both_paths() {
    let checkout = checkout_with_moved_file();
    let repository = Repository::open(checkout.path()).unwrap();
    let file = repository.status().unwrap().files.remove(0);

    repository.stage(&[file.id]).unwrap();

    let files = repository.status().unwrap().files;
    assert_eq!(files.len(), 1, "{files:?}");
    assert_eq!(files[0].staged, "R");
}
