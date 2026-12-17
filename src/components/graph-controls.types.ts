export type GraphControlsProps = {
  scale: number;
  centerLabel: string;
  zoomIn: () => void;
  zoomOut: () => void;
  center: () => void;
  fit: () => void;
};
