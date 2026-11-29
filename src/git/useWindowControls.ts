import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useRef } from "react";
import { ZOOM_DEFAULT, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from "./shortcuts.constants";
import { clampZoom } from "./shortcuts.helpers";
import { ZOOM_KEY } from "./workspace.constants";

function readZoom() {
  const saved = Number.parseFloat(localStorage.getItem(ZOOM_KEY) ?? "");
  return Number.isFinite(saved) ? clampZoom(saved, ZOOM_MIN, ZOOM_MAX) : ZOOM_DEFAULT;
}

export function useWindowControls(onError: (reason: unknown) => void) {
  const zoom = useRef(readZoom());
  const report = useRef(onError);
  useEffect(() => { report.current = onError; });

  useEffect(() => {
    if (zoom.current !== ZOOM_DEFAULT) void getCurrentWebview().setZoom(zoom.current).catch((reason: unknown) => report.current(reason));
  }, []);

  function setZoom(next: number) {
    zoom.current = clampZoom(next, ZOOM_MIN, ZOOM_MAX);
    localStorage.setItem(ZOOM_KEY, String(zoom.current));
    void getCurrentWebview().setZoom(zoom.current).catch((reason: unknown) => report.current(reason));
  }

  return {
    zoomIn: () => setZoom(zoom.current + ZOOM_STEP),
    zoomOut: () => setZoom(zoom.current - ZOOM_STEP),
    resetZoom: () => setZoom(ZOOM_DEFAULT),
    toggleFullscreen: () => {
      const appWindow = getCurrentWindow();
      void appWindow.isFullscreen().then((isFullscreen) => appWindow.setFullscreen(!isFullscreen)).catch((reason: unknown) => report.current(reason));
    },
  };
}
