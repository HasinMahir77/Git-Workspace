import { useState } from "react";
import { X } from "lucide-react";
import { BranchTree } from "./BranchTree";
import { CommitGraph } from "./CommitGraph";
import type { GraphMode, GraphViewProps } from "./graph-view.types";

export function GraphView({ repo, revision, current, close }: GraphViewProps) {
  const [mode, setMode] = useState<GraphMode>("branches");
  return (
    <section className="graph-view" aria-label="Branch graph">
      <div className="graph-heading row">
        <h2>Graph</h2>
        <div className="graph-modes" role="group" aria-label="Graph type">
          <button className="graph-mode" aria-pressed={mode === "branches"} onClick={() => setMode("branches")}>Branches</button>
          <button className="graph-mode" aria-pressed={mode === "commits"} onClick={() => setMode("commits")}>Commits</button>
        </div>
        <span className="spacer" />
        <button className="button icon subtle" aria-label="Close graph" title="Close graph (Esc)" onClick={close}><X size={16} /></button>
      </div>
      {mode === "branches"
        ? <BranchTree repo={repo} revision={revision} close={close} />
        : <CommitGraph repo={repo} revision={revision} current={current} close={close} />}
    </section>
  );
}
