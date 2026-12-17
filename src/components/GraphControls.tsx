import { LocateFixed, Maximize, ZoomIn, ZoomOut } from "lucide-react";
import type { GraphControlsProps } from "./graph-controls.types";

export function GraphControls({ scale, centerLabel, zoomIn, zoomOut, center, fit }: GraphControlsProps) {
  return (
    <div className="graph-controls" role="toolbar" aria-label="Graph view controls" onPointerDown={(event) => event.stopPropagation()}>
      <button className="button icon" aria-label="Zoom in" title="Zoom in (+)" onClick={zoomIn}><ZoomIn size={16} /></button>
      <button className="button icon" aria-label="Zoom out" title="Zoom out (-)" onClick={zoomOut}><ZoomOut size={16} /></button>
      <button className="button icon" aria-label={centerLabel} title={`${centerLabel} (0)`} onClick={center}><LocateFixed size={16} /></button>
      <button className="button icon" aria-label="Fit whole graph" title="Fit whole graph" onClick={fit}><Maximize size={16} /></button>
      <span className="graph-zoom" aria-live="polite">{Math.round(scale * 100)}%</span>
    </div>
  );
}
