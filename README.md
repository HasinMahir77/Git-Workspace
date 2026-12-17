# Git Workspace

A desktop Git client for Ubuntu and Apple Silicon Macs. It runs your installed Git and uses your existing Git config, credential helpers, SSH agent and hooks.

## Download

Get the Ubuntu x64 `.deb` or `.AppImage`, or the Apple Silicon `_aarch64.dmg`, from the [Releases page](https://github.com/HasinMahir77/Git-Workspace/releases/latest). Pushing a tag like `v1.2.0` builds and publishes the bundles.

## Install on Ubuntu

Install the generated `.deb` with Ubuntu's package installer or run:

```sh
sudo apt install "./src-tauri/target/release/bundle/deb/Git Workspace_1.2.0_amd64.deb"
```

Open **Git Workspace** in the app launcher. If your shell sets up tools for a repo's hooks, you can also launch the app by running `git-workspace` from that terminal.

## Install on macOS

Install Git with `xcode-select --install` or Homebrew, then open the Apple Silicon disk image and drag **Git Workspace** into **Applications**. The app includes the standard Homebrew paths when launched from Finder. Install GitHub CLI with `brew install gh` if you use GitHub accounts or pull request status.

If your hooks need tools from a shell version manager, run the app directly from that terminal:

```sh
"/Applications/Git Workspace.app/Contents/MacOS/git-workspace"
```

Updates open the new disk image download in your browser. Quit the running app before replacing it in Applications. Builds without Developer ID signing and notarization can be blocked by Gatekeeper. You can build locally using the steps below for MacBook testing.

## Workspace and settings

The File, Repository, and Branch menus sit above the toolbar and hold Refresh, Open in Terminal, Options, and the repository and branch actions. Use the repository, branch, sync, and pull request controls in the toolbar. Git Workspace fetches in the background every five minutes, so the ahead and behind counts stay current. When the branch has a pull request on github.com, the toolbar shows its number, state, and check status (this needs GitHub CLI). Otherwise it offers **Create pull request**, which opens GitHub's compare page. Search your open repositories with **Ctrl+K**, open a local checkout with **Ctrl+O**, and open Settings with **Ctrl+,**. On macOS, use **Command** in place of **Ctrl**. Theme, GitHub accounts, and Git environment diagnostics are in Settings.

## Compare, merge, and recovery

Open **Branches → Compare branches…** to compare the current branch with a local or remote branch. It shows the commits unique to each side and the changes since the merge base, without touching your checkout. From a comparison you can merge, rebase onto the other branch, or cherry-pick a commit it has. In History, **Cherry-pick onto…** applies a commit to another local branch. Remote branches in the branch menu check out as local branches that track them.

Merge, Rebase, and Cherry-pick need a clean working tree. When Git stops, a bar above the work area lists unresolved files with **Mark resolved**, **Continue**, **Skip commit** (rebase and cherry-pick), and **Abort**. It reads Git's own state, so it survives a restart. Other branch changes are blocked until you finish or abort.

## Branch graph

**Graph** in the toolbar opens a full-window view with two tabs. **Branches** draws a tree: the default branch is at the top, and each local branch sits below the branch it forked from, so a hotfix cut from a release branch hangs under that release. Each card shows the branch name, how many commits it is ahead of and behind its parent (or that it is merged into it), its last commit, and who made it. The current branch is marked, with the path from the default branch to it drawn in the accent color. Git does not record which branch a branch was created from, so the parent is worked out from shared history and can be wrong when branches overlap heavily.

**Commits** shows up to the newest 1,000 commits from every local branch, remote branch, and tag as a graph, newest on top, centered on the checked out commit.

Both tabs work the same way. Drag to pan, scroll to zoom at the pointer, or use the zoom buttons. Arrow keys pan, **+** and **-** zoom, **0** returns to the current branch, and **Esc** closes the graph. Click a card or commit for its details.

## Context menus

Right-click works like GitHub Desktop. On the current repository (or any repository in the picker): copy name or path, view on GitHub, open in Terminal, show in the file manager, open in your editor, and remove from the list. On a changed file or a selection: discard changes, ignore a file, folder, or extension, include or exclude, copy paths, and open it. Discard sends the working copy to your system Trash so you can recover it. On a commit in History: checkout, revert, create a branch, cherry-pick, copy the SHA, and view on GitHub. History also lists each commit's changed files next to a per-file diff.

## Stash and hunks

**Stash changes…** in Changes stashes work, with an explicit **Include untracked files** option. **Restore** applies a stash with its staging and keeps it until you drop it. To stage or unstage part of a tracked text file, click a changed line's line numbers, or drag down them to take several lines of the same hunk at once. Click the handle beside a change, or the gutter of its `@@` header row, to take the whole hunk. Blue line numbers mark staged changes. Untracked, binary, renamed, and conflicted files use the whole-file checkboxes. A file moved outside Git shows as one rename when Git finds the contents similar enough, before or after staging. Renamed files list the old and new path, even after further edits. The gear in the diff header switches between the unified and split diff, hides whitespace changes, and shows more unchanged lines around each change, up to the whole file. Staging is off while those settings change the diff. Diffs show syntax colours for common languages, and the words that changed within a line are shaded.

## Sidebars

Drag the divider beside Changes, History, or the Settings navigation to resize it. The toggle at the top of each sidebar folds or expands it. Git Workspace remembers each sidebar's width and folded state. With a divider focused, use the arrow keys to resize it.

## GitHub accounts

Use **Settings → General** or the account icon in the toolbar to sign in through GitHub CLI, see the active account and profile picture, or switch to another saved account. Sign-in opens GitHub's device verification page in your browser. Install a current version of GitHub CLI that supports `gh auth status --json`.

If Git HTTPS uses another credential helper, **Set up Git HTTPS** configures the GitHub CLI helper for github.com after you confirm. This affects other Git tools too. SSH connections use your SSH configuration, and commit authors use your Git configuration.

## Develop

Use Node 22, pnpm 10.29.3, stable Rust, and the [Tauri build dependencies](https://v2.tauri.app/start/prerequisites/) for your platform.

```sh
pnpm install --frozen-lockfile
pnpm tauri dev
```

On Ubuntu, `pnpm package:deb` builds the `.deb` and removes older `.deb` bundles. On an Apple Silicon Mac, run `pnpm tauri build --target aarch64-apple-darwin` to build the disk image in `src-tauri/target/aarch64-apple-darwin/release/bundle/dmg`.

The Rust Git layer is in `crates/git-core`. Tauri registers explicitly opened worktrees and exposes typed commands from `src-tauri`. The React app is in `src`. Run `pnpm bindings:generate` after editing IPC types in Rust.

## Verify

```sh
pnpm test
pnpm build
cargo clippy --workspace --all-targets -- -D warnings
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
```

On macOS, open the installed app from Finder and add a disposable checkout with **Command+O**. Check staging and committing, then discard an edit and a new file and find both in Trash. Use the Repository menu to try Finder, Terminal, your editor, and a GitHub link. In Settings, check that Git and GitHub CLI appear in the tool list.

On Ubuntu, the native smoke test uses the packaged binary, a temporary checkout, and a local bare remote. Install `webkit2gtk-driver` and `tauri-driver`, then start `tauri-driver` in one terminal and run this in another:

```sh
python3 tests/native_smoke.py src-tauri/target/release/git-workspace
```

For headless runs, start the driver inside an Xvfb session. Run the app with an isolated `HOME` and `XDG_*` directories, because it reopens your saved repositories and the test expects a fresh profile. The smoke test checks the application through the real WebKit window and asserts the resulting Git state. It covers compare, cherry-pick, remote branch checkout, hunk staging, stash (including a conflicting restore), rebase abort, merge conflict recovery, skipping an empty cherry-pick, the context menus, and the 850×580, 1024×768, and 1366×768 layouts. Optional hook qualification takes a disposable Zenurture checkout with dependencies installed and a local bare remote.

## Commits and history

After you commit, **Undo** in Changes takes the commit back and restores its message. It keeps the changes staged. **Amend last commit** replaces the previous commit with the staged changes and a new message. When the recent history follows the `type(TICKET-123): summary` format, the summary box suggests the ticket from the branch name and warns before a commit-msg hook would reject the message. Filter the changed files with the box above the list. Right-click a tracked file and choose **View blame** to see who last changed each line.

History shows relative dates (hover for the exact time). Drag a commit onto an older commit to squash them, or onto a branch in the strip that appears to cherry-pick it there. Both ask first, and need a clean working tree. In the branch menu, hover a local branch to rename or delete it. In a merge or rebase conflict, **Resolve…** in the recovery bar opens a view with the ours, theirs, and result text side by side.

## License

MIT, see [LICENSE](LICENSE).
