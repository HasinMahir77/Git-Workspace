import { X } from "lucide-react";
import { commitAge, commitDateTitle } from "../git/date.helpers";
import type { GraphCommitDetailsProps } from "./graph-commit-details.types";

export function GraphCommitDetails({ commit, isHead, close }: GraphCommitDetailsProps) {
  return (
    <aside className="graph-details" aria-label="Commit details">
      <div className="row">
        <h3 className="graph-details-title">{commit.summary}</h3>
        <button className="button icon subtle" aria-label="Close commit details" onClick={close}><X size={15} /></button>
      </div>
      <dl>
        <dt>Author</dt><dd>{commit.author}</dd>
        <dt>Date</dt><dd><time dateTime={commit.date} title={commitDateTitle(commit.date)}>{commitAge(commit.date, Date.now())}</time></dd>
        <dt>Commit</dt><dd><code>{commit.id}</code></dd>
        {commit.parents.length > 0 ? <><dt>{commit.parents.length === 1 ? "Parent" : "Parents"}</dt>
          <dd>{commit.parents.map((parent) => <code key={parent}>{parent.slice(0, 8)}</code>)}</dd></> : null}
        {commit.branches.length > 0 ? <><dt>Branches</dt><dd>{commit.branches.join(", ")}</dd></> : null}
        {commit.tags.length > 0 ? <><dt>Tags</dt><dd>{commit.tags.join(", ")}</dd></> : null}
      </dl>
      {isHead ? <p className="muted">This is the checked out commit.</p> : null}
    </aside>
  );
}
