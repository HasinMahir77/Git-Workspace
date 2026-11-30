mod support;

use git_gui_core::Repository;
use support::{Checkout, commit_file};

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
