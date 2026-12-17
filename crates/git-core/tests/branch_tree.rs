mod support;

use git_gui_core::{BranchNode, Repository};
use support::{Checkout, commit_file};

fn node<'a>(branches: &'a [BranchNode], name: &str) -> &'a BranchNode {
    branches.iter().find(|branch| branch.name == name).unwrap()
}

fn branch_off(checkout: &Checkout, name: &str, from: &str, files: &[&str]) {
    checkout.git(&["switch", "-c", name, from]);
    for file in files {
        commit_file(checkout, file, &format!("{file}\n"), &format!("work on {file}"));
    }
}

#[test]
fn branch_tree_puts_branches_that_fork_from_main_directly_under_it() {
    let checkout = Checkout::new();
    commit_file(&checkout, "base.txt", "base\n", "base");
    branch_off(&checkout, "feature-a", "main", &["a1.txt", "a2.txt"]);
    branch_off(&checkout, "feature-b", "main", &["b1.txt"]);
    checkout.git(&["switch", "main"]);
    commit_file(&checkout, "main.txt", "main\n", "main moves on");
    let repository = Repository::open(checkout.path()).unwrap();

    let tree = repository.branch_tree().unwrap();

    assert_eq!(tree.root.as_deref(), Some("main"));
    assert_eq!(node(&tree.branches, "main").parent, None);
    assert_eq!(node(&tree.branches, "feature-a").parent.as_deref(), Some("main"));
    assert_eq!(node(&tree.branches, "feature-a").ahead, 2);
    assert_eq!(node(&tree.branches, "feature-a").behind, 1);
    assert_eq!(node(&tree.branches, "feature-b").ahead, 1);
    assert!(node(&tree.branches, "main").is_current);
}

#[test]
fn branch_tree_nests_a_branch_under_the_unmerged_branch_it_forked_from() {
    let checkout = Checkout::new();
    commit_file(&checkout, "base.txt", "base\n", "base");
    branch_off(&checkout, "feature", "main", &["f1.txt", "f2.txt"]);
    branch_off(&checkout, "feature-part-two", "feature", &["g1.txt"]);
    checkout.git(&["switch", "feature"]);
    commit_file(&checkout, "f3.txt", "f3\n", "feature keeps going");
    checkout.git(&["switch", "main"]);
    let repository = Repository::open(checkout.path()).unwrap();

    let tree = repository.branch_tree().unwrap();

    assert_eq!(node(&tree.branches, "feature").parent.as_deref(), Some("main"));
    let nested = node(&tree.branches, "feature-part-two");
    assert_eq!(nested.parent.as_deref(), Some("feature"));
    assert_eq!(nested.ahead, 1);
    assert_eq!(nested.behind, 1);
}

#[test]
fn branch_tree_keeps_a_branch_merged_into_main_under_main_and_marks_it_merged() {
    let checkout = Checkout::new();
    commit_file(&checkout, "base.txt", "base\n", "base");
    branch_off(&checkout, "feature", "main", &["f1.txt"]);
    checkout.git(&["switch", "main"]);
    commit_file(&checkout, "main.txt", "main\n", "main moves on");
    checkout.git(&["merge", "--no-ff", "feature", "-m", "merge feature"]);
    let repository = Repository::open(checkout.path()).unwrap();

    let tree = repository.branch_tree().unwrap();

    let feature = node(&tree.branches, "feature");
    assert_eq!(feature.parent.as_deref(), Some("main"));
    assert_eq!(feature.ahead, 0);
    assert!(feature.is_merged);
    assert!(!node(&tree.branches, "main").is_merged);
}

#[test]
fn branch_tree_nests_a_hotfix_merged_into_its_release_branch_under_the_release() {
    let checkout = Checkout::new();
    commit_file(&checkout, "base.txt", "base\n", "base");
    branch_off(&checkout, "release", "main", &["bump.txt"]);
    branch_off(&checkout, "hotfix", "release", &["fix.txt"]);
    checkout.git(&["switch", "release"]);
    checkout.git(&["merge", "--no-ff", "hotfix", "-m", "merge hotfix"]);
    checkout.git(&["switch", "main"]);
    let repository = Repository::open(checkout.path()).unwrap();

    let tree = repository.branch_tree().unwrap();

    assert_eq!(node(&tree.branches, "release").parent.as_deref(), Some("main"));
    assert_eq!(node(&tree.branches, "hotfix").parent.as_deref(), Some("release"));
    assert!(node(&tree.branches, "hotfix").is_merged);
}

#[test]
fn branch_tree_uses_the_remote_default_branch_as_the_root() {
    let checkout = Checkout::new();
    commit_file(&checkout, "base.txt", "base\n", "base");
    checkout.git(&["branch", "-m", "main", "trunk"]);
    checkout.git(&["update-ref", "refs/remotes/origin/trunk", "HEAD"]);
    checkout.git(&["symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/trunk"]);
    branch_off(&checkout, "feature", "trunk", &["f1.txt"]);
    let repository = Repository::open(checkout.path()).unwrap();

    let tree = repository.branch_tree().unwrap();

    assert_eq!(tree.root.as_deref(), Some("trunk"));
    assert_eq!(node(&tree.branches, "feature").parent.as_deref(), Some("trunk"));
    assert!(node(&tree.branches, "feature").is_current);
}

#[test]
fn branch_tree_of_an_empty_repository_has_no_branches() {
    let checkout = Checkout::new();
    let repository = Repository::open(checkout.path()).unwrap();

    let tree = repository.branch_tree().unwrap();

    assert_eq!(tree.root, None);
    assert!(tree.branches.is_empty());
}
