import { X } from "lucide-react";
import { branchStatusText } from "../git/branch-tree.helpers";
import { commitAge, commitDateTitle } from "../git/date.helpers";
import type { BranchDetailsProps } from "./branch-card.types";

export function BranchDetails({ placed, close }: BranchDetailsProps) {
  const { branch } = placed;
  return (
    <aside className="graph-details" aria-label="Branch details">
      <div className="row">
        <h3 className="graph-details-title">{branch.name}</h3>
        <button className="button icon subtle" aria-label="Close branch details" onClick={close}><X size={15} /></button>
      </div>
      <p>{branchStatusText(branch)}</p>
      <dl>
        {branch.parent ? <><dt>Forked from</dt><dd>{branch.parent}</dd></> : null}
        {branch.upstream ? <><dt>Upstream</dt><dd>{branch.upstream}</dd></> : null}
        <dt>Last commit</dt><dd>{branch.summary}</dd>
        <dt>Author</dt><dd>{branch.author}</dd>
        <dt>Date</dt><dd><time dateTime={branch.date} title={commitDateTitle(branch.date)}>{commitAge(branch.date, Date.now())}</time></dd>
        <dt>Tip</dt><dd><code>{branch.tip}</code></dd>
      </dl>
      {branch.isCurrent ? <p className="muted">This is the checked out branch.</p> : null}
    </aside>
  );
}
