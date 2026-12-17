import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import {
  GRAPH_CLICK_DISTANCE, GRAPH_DEFAULT_SCALE, GRAPH_KEY_PAN_STEP, GRAPH_SCALE_LIMITS, GRAPH_WHEEL_SENSITIVITY, GRAPH_ZOOM_STEP,
} from "../git/graph.constants";
import { panBy, toWorld, zoomAt } from "../git/graph-viewport.helpers";
import type { GraphSize, GraphViewport } from "../git/graph-viewport.types";
import type { GraphCanvasOptions } from "./use-graph-canvas.types";

type DragState = { pointerId: number; startX: number; startY: number; distance: number };

export const useGraphCanvas = ({ onClickPoint, extraKeys }: GraphCanvasOptions) => {
  const [viewport, setViewport] = useState<GraphViewport>({ x: 0, y: 0, scale: GRAPH_DEFAULT_SCALE });
  const [size, setSize] = useState<GraphSize>({ width: 0, height: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<DragState | null>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    function zoomWithWheel(event: WheelEvent) {
      event.preventDefault();
      const bounds = element!.getBoundingClientRect();
      const anchor = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      const factor = Math.exp(-event.deltaY * GRAPH_WHEEL_SENSITIVITY);
      setViewport((value) => zoomAt(value, factor, anchor, GRAPH_SCALE_LIMITS));
    }
    element.addEventListener("wheel", zoomWithWheel, { passive: false });
    return () => element.removeEventListener("wheel", zoomWithWheel);
  }, []);

  function zoomFromCenter(factor: number) {
    setViewport((value) => zoomAt(value, factor, { x: size.width / 2, y: size.height / 2 }, GRAPH_SCALE_LIMITS));
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    drag.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, distance: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus();
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - state.startX;
    const deltaY = event.clientY - state.startY;
    state.distance = Math.max(state.distance, Math.hypot(deltaX, deltaY));
    if (state.distance < GRAPH_CLICK_DISTANCE) return;
    setIsDragging(true);
    state.startX = event.clientX;
    state.startY = event.clientY;
    setViewport((value) => panBy(value, deltaX, deltaY));
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    drag.current = null;
    setIsDragging(false);
    if (!state || state.distance >= GRAPH_CLICK_DISTANCE) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    onClickPoint(toWorld(viewport, { x: event.clientX - bounds.left, y: event.clientY - bounds.top }));
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = GRAPH_KEY_PAN_STEP;
    const moves: Record<string, () => void> = {
      ArrowUp: () => setViewport((value) => panBy(value, 0, step)),
      ArrowDown: () => setViewport((value) => panBy(value, 0, -step)),
      ArrowLeft: () => setViewport((value) => panBy(value, step, 0)),
      ArrowRight: () => setViewport((value) => panBy(value, -step, 0)),
      "+": () => zoomFromCenter(GRAPH_ZOOM_STEP),
      "=": () => zoomFromCenter(GRAPH_ZOOM_STEP),
      "-": () => zoomFromCenter(1 / GRAPH_ZOOM_STEP),
      ...extraKeys,
    };
    const move = moves[event.key];
    if (!move || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    move();
  }

  const handlers = { onPointerDown: startDrag, onPointerMove: moveDrag, onPointerUp: endDrag, onPointerCancel: endDrag, onKeyDown: handleKey };
  return { canvas, viewport, setViewport, size, isDragging, zoomFromCenter, handlers };
};
