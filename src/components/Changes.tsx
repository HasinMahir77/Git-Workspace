import { ArrowRightIcon } from "@primer/octicons-react";
import { Check } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent } from "react";
import { git } from "../git/client";
import { fileKind, fileStateLabel, hasStagedChanges, hasUnstagedChanges, isFullyStaged, isPartlyStaged } from "../git/changes.helpers";
import { commitMessageIssue, messageTemplate, usesConventionalCommits } from "../git/commit-message.helpers";
import { DiffViewContext } from "../git/DiffViewContext";
import { isDefaultDiffOptions } from "../git/diff-view.helpers";
import { filterByPath } from "../git/file-filter.helpers";
import { splitPath } from "../git/path.helpers";
import { followRenames } from "../git/rename.helpers";
import { copyText } from "../git/clipboard.helpers";
import { changesListMenu, changesMenu } from "../git/menu.helpers";
import { useExternalEditor } from "../git/useExternalEditor";
import { isEditableTarget, isInsideDiff } from "../git/shortcuts.helpers";
import { messageOf } from "../git/workspace.helpers";
import type { ChangedFile } from "../git/bindings";
import { BlameDialog } from "./BlameDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import { useContextMenu } from "./useContextMenu";
import { StashPanel } from "./StashPanel";
import { DiffPanel } from "./DiffPanel";
import { FileStatusIcon } from "./FileStatusIcon";
import { IndeterminateCheckbox } from "./IndeterminateCheckbox";
import { WorkspaceSplit } from "./WorkspaceSplit";
import type { Draft } from "../git/workspace.types";
import type { DiffSide, FileRowProps, Props } from "./changes.types";

function FilePath({ path }: { path: string }) {
  const { directory, name } = splitPath(path);
  return <span className="file-path truncate"><span className="file-directory">{directory}</span>{name}</span>;
}

function FileRow({ file, isSelected, select, toggle, showMenu, isBusy }: FileRowProps) {
  const title = file.originalPath ? `${file.originalPath} → ${file.path}` : file.path;
  const isStaged = isFullyStaged(file);
  const action = isStaged ? "Unstage" : "Stage";
  return (
    <div className={`file-row${isSelected ? " selected" : ""}`} onContextMenu={(event) => showMenu(event, file)}>
      <IndeterminateCheckbox checked={isStaged} isIndeterminate={isPartlyStaged(file)} disabled={isBusy || file.hasConflict}
        aria-label={`${action} ${file.path}`} title={`${action} ${file.path}`} onChange={() => toggle(file)} />
      <button className="file-select" aria-pressed={isSelected} title={title} onClick={(event) => select(file.id, event)}>
        {file.originalPath ? (
          <span className="file-rename">
            <FilePath path={file.originalPath} />
            <ArrowRightIcon className="file-rename-arrow" aria-label="renamed to" />
            <FilePath path={file.path} />
          </span>
        ) : <FilePath path={file.path} />}
      </button>
      <FileStatusIcon kind={fileKind(file)} label={fileStateLabel(file)} />
    </div>
  );
}

export function Changes({ sidebar, repo, repositoryPath, status, revision, isBusy, draft, changeDraft, run, report, tabs, viewHistory, openTerminal }: Props) {
  const [pickedActiveId, setActiveId] = useState<string | null>(null);
  const [pickedIds, setSelectedIds] = useState<string[]>([]);
  const [pickedSide, setPickedSide] = useState<DiffSide | null>(null);
  const [discarding, setDiscarding] = useState<ChangedFile[] | null>(null);
  const [query, setQuery] = useState("");
  const [blaming, setBlaming] = useState<string | null>(null);
  const [isAmending, setIsAmending] = useState(false);
  const [committed, setCommitted] = useState<Draft | null>(null);
  const [isConventional, setIsConventional] = useState(false);
  const { options } = useContext(DiffViewContext);
  const anchor = useRef<string | null>(null);
  const fileList = useRef<HTMLDivElement>(null);
  const menu = useContextMenu();
  const editorLabel = useExternalEditor();
  const [preview, setPreview] = useState<{ key: string; patch: string; error?: string } | null>(null);
  const files = status.files;
  const selectedIds = followRenames(files, pickedIds);
  const visibleFiles = filterByPath(files, query);
  const staged = files.filter(hasStagedChanges);
  const hasConflict = files.some((file) => file.hasConflict);
  const isAllStaged = files.length > 0 && files.every((file) => file.hasConflict || isFullyStaged(file));
  const isAnyStaged = files.some((file) => hasStagedChanges(file));

  function select(id: string, event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.focus();
    const start = visibleFiles.findIndex((file) => anchor.current !== null && followRenames(files, [anchor.current]).includes(file.id));
    const end = visibleFiles.findIndex((file) => file.id === id);
    if (event.shiftKey && start >= 0 && end >= 0) {
      setSelectedIds(visibleFiles.slice(Math.min(start, end), Math.max(start, end) + 1).map((file) => file.id));
    } else if (event.ctrlKey || event.metaKey) {
      setSelectedIds(selectedIds.includes(id) ? selectedIds.filter((entry) => entry !== id) : [...selectedIds, id]);
      anchor.current = id;
    } else {
      setSelectedIds([id]);
      anchor.current = id;
    }
    setActiveId(id);
  }

  function moveSelection(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return;
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0 || !(event.target instanceof HTMLButtonElement) || !event.target.classList.contains("file-select")) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(".file-select"));
    const nextIndex = buttons.indexOf(event.target) + step;
    const next = visibleFiles[nextIndex];
    if (!next) return;
    event.preventDefault();
    setSelectedIds([next.id]);
    setActiveId(next.id);
    anchor.current = next.id;
    buttons[nextIndex]?.focus();
  }

  async function stageAll(shouldStage: boolean, targets: typeof files) {
    const ids = targets
      .filter((target) => !target.hasConflict && (shouldStage ? !isFullyStaged(target) : hasStagedChanges(target)))
      .map((target) => target.id);
    if (ids.length > 0) await run({ type: shouldStage ? "stage" : "unstage", ids }, shouldStage ? "Stage" : "Unstage");
  }

  function toggle(file: ChangedFile) {
    const targets = selectedIds.includes(file.id) ? files.filter((entry) => selectedIds.includes(entry.id)) : [file];
    void stageAll(!isFullyStaged(file), targets);
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isSelectAll = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "a";
      if (!isSelectAll || event.defaultPrevented || !fileList.current?.offsetParent || isEditableTarget(event.target) || isInsideDiff(event.target)) return;
      event.preventDefault();
      setSelectedIds(visibleFiles.map((entry) => entry.id));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const attempt = (work: Promise<void>) => void work.catch((reason: unknown) => report(messageOf(reason)));

  async function discard(targets: ChangedFile[]) {
    await run({ type: "discard", ids: targets.map((target) => target.id) }, "Discard changes");
  }

  function showFileMenu(event: MouseEvent, file: ChangedFile) {
    if (isBusy) return;
    const isInSelection = selectedIds.includes(file.id);
    if (!isInSelection) {
      setSelectedIds([file.id]);
      setActiveId(file.id);
      anchor.current = file.id;
    }
    menu.open(event, changesMenu({
      repositoryPath, files: isInSelection ? files.filter((entry) => selectedIds.includes(entry.id)) : [file], editorLabel,
      copy: (text) => void copyText(text),
      discard: setDiscarding,
      ignorePath: (path) => void run({ type: "addToGitignore", pattern: path }, "Ignore"),
      ignorePattern: (pattern) => void run({ type: "addToGitignore", pattern }, "Ignore"),
      include: (targets, shouldInclude) => void stageAll(shouldInclude, targets),
      showInFiles: (path) => attempt(git.reveal(repo, path)),
      openInEditor: (path) => attempt(git.openInEditor(repo, path)),
      openDefault: (path) => attempt(git.openDefault(repo, path)),
      blame: setBlaming,
    }));
  }

  function showListMenu(event: MouseEvent) {
    if (isBusy) return;
    menu.open(event, changesListMenu({
      hasChanges: files.length > 0,
      canStash: files.length > 0 && status.branch !== null && !hasConflict,
      discardAll: () => setDiscarding(files),
      stashAll: () => void run({ type: "stashPush", shouldIncludeUntracked: false }, "Stash changes"),
    }));
  }

  const [activeId] = followRenames(files, pickedActiveId ? [pickedActiveId] : []);
  const file = files.find((entry) => entry.id === activeId) ?? files[0];
  const hasBothSides = file !== undefined && isPartlyStaged(file);
  const isStaged = file === undefined ? false : hasBothSides && pickedSide?.id === file.id ? pickedSide.isStaged : !hasUnstagedChanges(file);
  const id = file?.id;
  const key = `${id}:${isStaged}:${options.shouldIgnoreWhitespace}:${options.contextLines}`;

  useEffect(() => {
    if (!id) return;
    let isCurrent = true;
    void git.diff(repo, id, isStaged, options).then((patch) => {
      if (!isCurrent) return;
      setPreview((value) => {
        const isUnchanged = value?.key === key && value.patch === patch && !value.error;
        return isUnchanged ? value : { key, patch };
      });
    }).catch((reason: unknown) => {
      if (isCurrent) setPreview({ key, patch: "", error: messageOf(reason) });
    });
    return () => { isCurrent = false; };
  }, [repo, id, isStaged, key, revision, options]);

  useEffect(() => {
    let isCurrent = true;
    void git.history(repo, 0).then((page) => { if (isCurrent) setIsConventional(usesConventionalCommits(page.map((entry) => entry.summary))); })
      .catch(() => { if (isCurrent) setIsConventional(false); });
    return () => { isCurrent = false; };
  }, [repo, revision]);

  const canAmend = !status.isUnborn;
  const issue = isConventional ? commitMessageIssue(draft.summary) : null;

  function changeAmend(shouldAmend: boolean) {
    setIsAmending(shouldAmend);
    if (!shouldAmend || draft.summary.trim()) return;
    void git.headMessage(repo).then((message) => changeDraft(message)).catch((reason: unknown) => report(messageOf(reason)));
  }

  function prefillSummary(input: HTMLInputElement) {
    const template = isConventional && !draft.summary ? messageTemplate(status.branch) : null;
    if (!template) return;
    changeDraft({ ...draft, summary: template });
    requestAnimationFrame(() => input.setSelectionRange(template.length, template.length));
  }

  async function undoCommit(target: Draft) {
    try {
      const head = await git.headMessage(repo);
      if (head.summary !== target.summary) {
        setCommitted(null);
        report("The last commit changed since you made it, so it was not undone.");
        return;
      }
    } catch (reason: unknown) {
      report(messageOf(reason));
      return;
    }
    if (await run({ type: "undoCommit" }, "Undo commit")) {
      setCommitted(null);
      if (!draft.summary.trim()) changeDraft(target);
    }
  }

  const sideActions = file !== undefined && hasBothSides ? (
    <span className="segmented" role="group" aria-label="Diff version">
      {[false, true].map((isStagedSide) => (
        <button key={String(isStagedSide)} type="button" aria-pressed={isStaged === isStagedSide}
          onClick={() => setPickedSide({ id: file.id, isStaged: isStagedSide })}>{isStagedSide ? "Staged" : "Unstaged"}</button>
      ))}
    </span>
  ) : undefined;

  return (
    <WorkspaceSplit sidebar={sidebar} label="Changes and commit" tabs={tabs} preview={
      files.length === 0 ? (
        <section className="diff-panel clean-preview" aria-label="Working tree status">
          <div className="clean-card">
            <h2>No local changes</h2>
            <p className="muted">There are no uncommitted changes in this repository.</p>
            <div className="suggested-action">
              <div><strong>View the history of this branch</strong><p className="muted">See the commits on {status.branch ?? "this checkout"} and the files each one changed.</p></div>
              <button className="button" onClick={viewHistory}>View history</button>
            </div>
            <div className="suggested-action">
              <div><strong>Open the repository in Terminal</strong><p className="muted">Run Git commands that need a terminal prompt.</p></div>
              <button className="button" onClick={openTerminal}>Open in Terminal</button>
            </div>
          </div>
        </section>
      ) :
        <DiffPanel title={file ? (file.originalPath ? `${file.originalPath} → ${file.path}` : file.path) : undefined}
          isStaged={isStaged} actions={sideActions} fileStatus={file ? { kind: fileKind(file), label: fileStateLabel(file) } : undefined}
          hunkAction={file && isDefaultDiffOptions(options) && !file.hasConflict && !file.originalPath && (isStaged ? file.staged : file.unstaged) !== "?" ? {
            verb: isStaged ? "Unstage" : "Stage", isDisabled: isBusy,
            toggleHunk: (index, header) => void run({ type: isStaged ? "unstageHunk" : "stageHunk", id: file.id, index, header }, isStaged ? "Unstage hunk" : "Stage hunk"),
            toggleLines: (index, header, lines) => void run({ type: isStaged ? "unstageLines" : "stageLines", id: file.id, index, header, lines },
              isStaged ? "Unstage lines" : "Stage lines"),
          } : undefined}
          patch={preview?.key === key ? preview.patch : null} error={preview?.key === key ? preview.error : undefined} />
    }>
      {files.length === 0 ? (
        <div className="file-list"><div className="empty"><Check size={22} /><h2>Working tree clean</h2></div></div>
      ) : (
        <>
          <div className="list-heading">
            <IndeterminateCheckbox checked={isAllStaged} isIndeterminate={isAnyStaged && !isAllStaged} disabled={isBusy || hasConflict && files.every((entry) => entry.hasConflict)}
              aria-label={isAllStaged ? "Unstage all files" : "Stage all files"} onChange={() => void stageAll(!isAllStaged, files)} />
            <strong>{files.length} changed {files.length === 1 ? "file" : "files"}</strong>
          </div>
          <div className="file-filter">
            <input className="field" type="search" aria-label="Filter changed files" placeholder="Filter" value={query}
              onChange={(event) => setQuery(event.target.value)} />
          </div>
          <div className="file-list" ref={fileList} role="group" aria-label="Changed files" onContextMenu={showListMenu} onKeyDown={moveSelection}>
            {visibleFiles.length === 0 && <div className="empty">No files match</div>}
            {visibleFiles.map((entry) => <FileRow key={entry.id} file={entry} isSelected={selectedIds.includes(entry.id) || (selectedIds.length === 0 && entry.id === file?.id)}
              select={select} toggle={toggle} showMenu={showFileMenu} isBusy={isBusy} />)}
          </div>
        </>
      )}
      <StashPanel repo={repo} revision={revision} isBusy={isBusy} hasChanges={files.length > 0} run={run} />
      {committed && (
        <div className="undo-bar" role="status">
          <span className="truncate">Committed <strong>{committed.summary}</strong></span>
          <button type="button" className="button" disabled={isBusy} onClick={() => void undoCommit(committed)}>Undo</button>
          <button type="button" className="button icon subtle" aria-label="Dismiss" onClick={() => setCommitted(null)}>×</button>
        </div>
      )}
      <form className="commit-tray" onSubmit={(event) => {
        event.preventDefault();
        const submitted = draft;
        void run({ type: isAmending ? "amend" : "commit", ...submitted }, isAmending ? "Amend commit" : "Commit").then((isSuccessful) => {
          if (!isSuccessful) return;
          changeDraft({ summary: "", body: "" });
          setCommitted(isAmending ? null : submitted);
          setIsAmending(false);
        });
      }}>
        <label><span className="sr-only">Summary</span>
          <input className="field" name="commit-summary" placeholder="Summary (required)" autoComplete="off" value={draft.summary} disabled={isBusy}
            onFocus={(event) => prefillSummary(event.currentTarget)} aria-describedby={issue ? "commit-summary-issue" : undefined}
            onChange={(event) => changeDraft({ ...draft, summary: event.target.value })} />
        </label>
        {issue && <small id="commit-summary-issue" className="commit-issue" role="status">{issue}</small>}
        <label><span className="sr-only">Description (optional)</span>
          <textarea className="field" name="commit-body" placeholder="Description" rows={2} value={draft.body} disabled={isBusy}
            onChange={(event) => changeDraft({ ...draft, body: event.target.value })} />
        </label>
        {hasConflict && <small>Resolve conflicts in your editor or terminal.</small>}
        {canAmend && (
          <label className="amend-toggle">
            <input type="checkbox" checked={isAmending} disabled={isBusy} onChange={(event) => changeAmend(event.target.checked)} /> Amend last commit
          </label>
        )}
        <button type="submit" className="button primary" disabled={isBusy || hasConflict || !draft.summary.trim() || (staged.length === 0 && !isAmending)}>
          {isAmending ? "Amend last commit" : status.branch ? <>Commit to <strong>{status.branch}</strong></> : "Commit"}
        </button>
      </form>
      {menu.node}
      {blaming && <BlameDialog repo={repo} path={blaming} close={() => setBlaming(null)} />}
      {discarding && (
        <ConfirmDialog title="Confirm discard changes" confirmLabel={discarding.length === 1 ? "Discard changes" : `Discard ${discarding.length} files`}
          isDanger close={() => setDiscarding(null)} confirm={() => void discard(discarding)}>
          <p>Are you sure you want to discard all changes to:</p>
          <ul className="discard-list">{discarding.slice(0, 10).map((entry) => <li key={entry.id} className="truncate">{entry.path}</li>)}
            {discarding.length > 10 && <li className="muted">and {discarding.length - 10} more</li>}</ul>
          <p className="muted">Changes can be restored by retrieving them from the Trash.</p>
        </ConfirmDialog>
      )}
    </WorkspaceSplit>
  );
}
