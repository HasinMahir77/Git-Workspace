mod support;

use std::path::Path;

use git_gui_core::{UpdatePackage, Updater};
use serde_json::json;
use tempfile::TempDir;

const DOWNLOAD_PREFIX: &str = "file://";

#[test]
fn apple_silicon_updates_offer_the_arm64_disk_image() {
    let feed = ReleaseFeed::publishing(
        "v0.7.0",
        &[
            "Git.Workspace_0.7.0_amd64.deb",
            "Git.Workspace_0.7.0_x64.dmg",
            "Git.Workspace_0.7.0_aarch64.dmg",
        ],
    );
    let updater = feed.updater("0.6.1").with_package(UpdatePackage::AppleSilicon);
    assert_eq!(updater.check().unwrap().unwrap().version, "0.7.0");
    assert!(updater.download_url().unwrap().ends_with("_aarch64.dmg"));
}

struct ReleaseFeed {
    directory: TempDir,
}

impl ReleaseFeed {
    fn publishing(tag: &str, asset_names: &[&str]) -> Self {
        let directory = tempfile::tempdir().unwrap();
        let assets: Vec<_> = asset_names
            .iter()
            .map(|name| {
                let file = directory.path().join(name);
                std::fs::write(&file, format!("contents of {name}")).unwrap();
                json!({ "name": name, "browser_download_url": format!("{DOWNLOAD_PREFIX}{}", file.display()) })
            })
            .collect();
        let release =
            json!({ "tag_name": tag, "draft": false, "prerelease": false, "assets": assets });
        std::fs::write(directory.path().join("latest.json"), release.to_string()).unwrap();
        Self { directory }
    }

    fn updater(&self, current_version: &str) -> Updater {
        Updater::new(current_version).with_source(self.url(), DOWNLOAD_PREFIX)
    }

    fn url(&self) -> String {
        format!(
            "{DOWNLOAD_PREFIX}{}",
            self.directory.path().join("latest.json").display()
        )
    }

    fn path(&self) -> &Path {
        self.directory.path()
    }
}

#[test]
fn a_newer_release_is_offered() {
    let feed = ReleaseFeed::publishing("v0.7.0", &["Git.Workspace_0.7.0_amd64.deb"]);

    let update = feed.updater("0.6.1").check().unwrap().unwrap();

    assert_eq!(update.version, "0.7.0");
}

#[test]
fn the_same_release_is_not_offered() {
    let feed = ReleaseFeed::publishing("v0.6.1", &["Git.Workspace_0.6.1_amd64.deb"]);

    assert!(feed.updater("0.6.1").check().unwrap().is_none());
}

#[test]
fn an_older_release_is_not_offered() {
    let feed = ReleaseFeed::publishing("v0.5.0", &["Git.Workspace_0.5.0_amd64.deb"]);

    assert!(feed.updater("0.6.1").check().unwrap().is_none());
}

#[test]
fn versions_compare_by_number_not_by_text() {
    let feed = ReleaseFeed::publishing("v0.10.0", &["Git.Workspace_0.10.0_amd64.deb"]);

    assert!(feed.updater("0.9.0").check().unwrap().is_some());
}

#[test]
fn a_release_without_a_deb_is_not_offered() {
    let feed = ReleaseFeed::publishing("v0.7.0", &["Git.Workspace_0.7.0_amd64.AppImage"]);

    assert!(feed.updater("0.6.1").check().unwrap().is_none());
}

#[test]
fn an_unreadable_release_is_an_error() {
    let feed = ReleaseFeed::publishing("not-a-version", &["Git.Workspace_0.7.0_amd64.deb"]);

    assert!(feed.updater("0.6.1").check().is_err());
}

struct FakeInstaller {
    program: std::path::PathBuf,
    record: std::path::PathBuf,
}

impl FakeInstaller {
    fn new(directory: &Path, exit_code: i32) -> Self {
        use std::os::unix::fs::PermissionsExt;
        let program = directory.join("fake-pkexec");
        let record = directory.join("install-record");
        let script = format!(
            "#!/bin/sh\nfor argument in \"$@\"; do last=\"$argument\"; done\necho \"$@\" > '{record}'\ncat \"$last\" >> '{record}'\nexit {exit_code}\n",
            record = record.display()
        );
        std::fs::write(&program, script).unwrap();
        std::fs::set_permissions(&program, std::fs::Permissions::from_mode(0o755)).unwrap();
        Self { program, record }
    }

    fn record(&self) -> String {
        std::fs::read_to_string(&self.record).unwrap()
    }
}

#[test]
fn installing_hands_the_downloaded_deb_to_the_installer() {
    let feed = ReleaseFeed::publishing("v0.7.0", &["Git.Workspace_0.7.0_amd64.deb"]);
    let installer = FakeInstaller::new(feed.path(), 0);

    feed.updater("0.6.1")
        .with_installer(&installer.program)
        .install()
        .unwrap();

    let record = installer.record();
    assert!(record.contains("apt-get install -y"));
    assert!(record.contains("Git.Workspace_0.7.0_amd64.deb"));
    assert!(record.contains("contents of Git.Workspace_0.7.0_amd64.deb"));
}

#[test]
fn installing_does_nothing_when_the_app_is_up_to_date() {
    let feed = ReleaseFeed::publishing("v0.6.1", &["Git.Workspace_0.6.1_amd64.deb"]);
    let installer = FakeInstaller::new(feed.path(), 0);

    let result = feed
        .updater("0.6.1")
        .with_installer(&installer.program)
        .install();

    assert!(result.is_err());
    assert!(!installer.record.exists());
}

#[test]
fn installing_reports_a_failed_or_declined_install() {
    let feed = ReleaseFeed::publishing("v0.7.0", &["Git.Workspace_0.7.0_amd64.deb"]);
    let installer = FakeInstaller::new(feed.path(), 126);

    let result = feed
        .updater("0.6.1")
        .with_installer(&installer.program)
        .install();

    assert!(result.is_err());
}

#[test]
fn installing_refuses_a_download_from_outside_the_release_host() {
    let feed = ReleaseFeed::publishing("v0.7.0", &["Git.Workspace_0.7.0_amd64.deb"]);
    let installer = FakeInstaller::new(feed.path(), 0);
    let updater = Updater::new("0.6.1")
        .with_source(feed.url(), "https://github.com/someone-else/")
        .with_installer(&installer.program);

    assert!(updater.install().is_err());
    assert!(!installer.record.exists());
}
