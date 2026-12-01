use std::{
    ffi::OsString,
    process::{Command, Stdio},
};

use serde::Deserialize;

use crate::AvailableUpdate;

const RELEASES_URL: &str =
    "https://api.github.com/repos/HasinMahir77/Git-Workspace/releases/latest";
const DOWNLOAD_PREFIX: &str = "https://github.com/HasinMahir77/Git-Workspace/releases/download/";
const INSTALLER: &str = "pkexec";

#[derive(Clone, Copy)]
pub enum UpdatePackage {
    Debian,
    AppleSilicon,
}

impl UpdatePackage {
    fn suffix(self) -> &'static str {
        match self {
            Self::Debian => "_amd64.deb",
            Self::AppleSilicon => "_aarch64.dmg",
        }
    }
}

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    assets: Vec<Asset>,
}

#[derive(Deserialize)]
struct Asset {
    name: String,
    browser_download_url: String,
}

fn parse_version(text: &str) -> Option<[u64; 3]> {
    let mut parts = text.trim_start_matches('v').split('.');
    let version = [
        parts.next()?.parse().ok()?,
        parts.next()?.parse().ok()?,
        parts.next()?.parse().ok()?,
    ];
    parts.next().is_none().then_some(version)
}

pub struct Updater {
    current_version: String,
    releases_url: String,
    download_prefix: String,
    installer: OsString,
    package: UpdatePackage,
}

impl Updater {
    pub fn new(current_version: &str) -> Self {
        Self {
            current_version: current_version.to_owned(),
            releases_url: RELEASES_URL.to_owned(),
            download_prefix: DOWNLOAD_PREFIX.to_owned(),
            installer: INSTALLER.into(),
            package: UpdatePackage::Debian,
        }
    }

    pub fn with_source(mut self, releases_url: String, download_prefix: &str) -> Self {
        self.releases_url = releases_url;
        self.download_prefix = download_prefix.to_owned();
        self
    }

    pub fn with_installer(mut self, program: impl Into<OsString>) -> Self {
        self.installer = program.into();
        self
    }

    pub fn with_package(mut self, package: UpdatePackage) -> Self {
        self.package = package;
        self
    }

    pub fn install(&self) -> Result<(), String> {
        if matches!(self.package, UpdatePackage::AppleSilicon) {
            return Err("Install the update from its disk image.".into());
        }
        let asset = self.download_asset()?;
        let directory = tempfile::tempdir().map_err(|error| error.to_string())?;
        let package = directory.path().join(&asset.name);
        run(
            Command::new("curl")
                .args([
                    "--fail",
                    "--silent",
                    "--show-error",
                    "--location",
                    "--output",
                ])
                .arg(&package)
                .arg(&asset.browser_download_url),
            "Could not download the update.",
        )?;
        run(
            Command::new(&self.installer)
                .args([
                    "env",
                    "DEBIAN_FRONTEND=noninteractive",
                    "apt-get",
                    "install",
                    "-y",
                ])
                .arg(&package),
            "The update was not installed.",
        )
    }

    pub fn download_url(&self) -> Result<String, String> {
        Ok(self.download_asset()?.browser_download_url)
    }

    fn download_asset(&self) -> Result<Asset, String> {
        let (_, asset) = self
            .newer_release()?
            .ok_or("Git Workspace is already up to date.")?;
        if !asset
            .browser_download_url
            .starts_with(&self.download_prefix)
        {
            return Err("The update is not hosted where this app expects it.".into());
        }
        Ok(asset)
    }

    pub fn check(&self) -> Result<Option<AvailableUpdate>, String> {
        Ok(self.newer_release()?.map(|(update, _)| update))
    }

    fn newer_release(&self) -> Result<Option<(AvailableUpdate, Asset)>, String> {
        let release = self.latest_release()?;
        let latest = parse_version(&release.tag_name)
            .ok_or("GitHub returned a release version this app could not read.")?;
        let current =
            parse_version(&self.current_version).ok_or("This app's version could not be read.")?;
        let version = release.tag_name.trim_start_matches('v').to_owned();
        let asset = release
            .assets
            .into_iter()
            .find(|asset| asset.name.ends_with(self.package.suffix()));
        Ok(asset
            .filter(|_| latest > current)
            .map(|asset| (AvailableUpdate { version }, asset)))
    }

    fn latest_release(&self) -> Result<Release, String> {
        let output = Command::new("curl")
            .args([
                "--fail",
                "--silent",
                "--show-error",
                "--location",
                &self.releases_url,
            ])
            .output()
            .map_err(|_| "Could not check for updates because curl is unavailable.")?;
        if !output.status.success() {
            return Err("Could not reach GitHub to check for updates.".into());
        }
        serde_json::from_slice(&output.stdout)
            .map_err(|_| "GitHub returned a release this app could not read.".into())
    }
}

fn run(command: &mut Command, failure: &str) -> Result<(), String> {
    let status = command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map_err(|_| failure.to_owned())?;
    status
        .success()
        .then_some(())
        .ok_or_else(|| failure.to_owned())
}
