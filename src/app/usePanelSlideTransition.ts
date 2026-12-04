import { useLayoutEffect, useMemo, useRef, useState, type RefCallback } from "react";
import { readSlideMotion } from "../lib/slide-motion";

interface SlideFrame<S> {
  opacity: number;
  x: number;
  top: number;
  snapshot: S | undefined;
}

interface PanelSelection<T extends string, S> {
  from: T;
  to: T;
  frames: ReadonlyMap<T, SlideFrame<S>>;
  height?: number;
  focusIncoming?: (stage: HTMLElement) => void;
}

function animatePanels<T extends string, S>(stage: HTMLElement, panels: ReadonlyMap<T, HTMLElement>,
  { to, frames, height }: PanelSelection<T, S>, direction: number) {
  const incoming = panels.get(to);
  const motion = readSlideMotion(stage);
  if (!incoming || stage.ownerDocument.hidden || !motion.duration) return null;

  const options: KeyframeAnimationOptions = { duration: motion.duration, easing: motion.easing, fill: "both" };
  const distance = direction * motion.distance;
  const offset = (element: HTMLElement, frame: SlideFrame<S> | undefined) =>
    frame ? frame.top - element.getBoundingClientRect().top : 0;
  const outgoing = [...frames].flatMap(([panel, frame]) => {
    const element = panels.get(panel);
    if (panel === to || !element) return [];
    const y = offset(element, frame);
    return [{ element, y, frame }];
  });
  if (outgoing.length === 0) return null;
  const returning = frames.get(to);
  const incomingY = offset(incoming, returning);
  const targetHeight = height === undefined ? undefined : stage.getBoundingClientRect().height;
  const animations = [
    ...outgoing.map(({ element, y, frame }) => element.animate([
      { opacity: frame.opacity, translate: `${frame.x}px ${y}px` },
      { opacity: frame.opacity, offset: 0.18 },
      { opacity: 0, translate: `${-distance}px ${y}px` },
    ], options)),
    incoming.animate([
      { opacity: returning?.opacity ?? 0, translate: `${returning?.x ?? distance}px ${incomingY}px` },
      { opacity: 1, offset: 0.78 },
      { opacity: 1, translate: "0px 0px" },
    ], options),
  ];
  if (height !== undefined && targetHeight !== undefined && Math.abs(height - targetHeight) >= 1) {
    animations.push(stage.animate([{ height: `${height}px` }, { height: `${targetHeight}px` }], options));
  }
  return { animations, elements: new Set([incoming, ...outgoing.map(({ element }) => element)]) };
}

function observeMotion(stage: HTMLElement, finish: () => void) {
  const doc = stage.ownerDocument;
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const update = () => { if (doc.hidden || !readSlideMotion(stage).duration) finish(); };
  const observer = new MutationObserver(update);
  observer.observe(doc.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  media.addEventListener("change", update);
  doc.addEventListener("visibilitychange", update);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", update);
    doc.removeEventListener("visibilitychange", update);
  };
}

function samplePanels<T extends string, S>(panels: ReadonlyMap<T, HTMLElement>, value: T,
  previous: ReadonlyMap<T, SlideFrame<S>> | undefined, capture?: () => S) {
  const frames = new Map<T, SlideFrame<S>>();
  for (const [panel, element] of panels) {
    if (panel !== value && !previous?.has(panel)) continue;
    const styles = getComputedStyle(element);
    const opacity = Number(styles.opacity);
    if (opacity <= 0 || element.getClientRects().length === 0) continue;
    frames.set(panel, {
      opacity, x: Number.parseFloat(styles.translate) || 0, top: element.getBoundingClientRect().top,
      snapshot: panel === value ? capture?.() : previous?.get(panel)?.snapshot,
    });
  }
  return frames;
}

/** Animates explicit selections. Consumers keep each registered pane mounted through its exit. */
export function usePanelSlideTransition<T extends string, S = never, Element extends HTMLElement = HTMLDivElement>({
  value, order, active, onChange, capture, resize = false,
}: {
  value: T;
  order: readonly T[];
  active: boolean;
  onChange: (value: T) => void;
  capture?: () => S;
  resize?: boolean;
}) {
  const stageRef = useRef<Element>(null);
  const panels = useRef(new Map<T, HTMLElement>());
  const running = useRef<{ elements: ReadonlySet<HTMLElement>; finish: () => void } | null>(null);
  const [selection, setSelection] = useState<PanelSelection<T, S> | null>(null);
  const panelRefs = useMemo(() => {
    const refs = {} as Record<T, RefCallback<HTMLElement>>;
    for (const panel of order) {
      refs[panel] = (element) => {
        const previous = panels.current.get(panel);
        if (previous && previous !== element && running.current?.elements.has(previous)) running.current.finish();
        if (element) panels.current.set(panel, element);
        else panels.current.delete(panel);
      };
    }
    return refs;
  }, [order]);
  const current = active && selection?.to === value ? selection : null;
  useLayoutEffect(() => {
    if (!selection) return;
    const stage = stageRef.current;
    const finish = () => setSelection((previous) => previous === selection ? null : previous);
    if (!current || !stage) { finish(); return; }
    selection.focusIncoming?.(stage);
    const direction = order.indexOf(selection.to) > order.indexOf(selection.from) ? 1 : -1;
    const motion = animatePanels(stage, panels.current, selection, direction);
    if (!motion) { finish(); return; }
    running.current = { elements: motion.elements, finish };
    const stopObserving = observeMotion(stage, finish);
    let cancelled = false;
    void Promise.allSettled(motion.animations.map((animation) => animation.finished)).then(() => { if (!cancelled) finish(); });
    return () => {
      cancelled = true;
      running.current = null;
      stopObserving();
      motion.animations.forEach((animation) => animation.cancel());
    };
  }, [current, order, selection]);

  const isLeaving = (panel: T) => panel !== value && current?.frames.has(panel) === true;
  const panelProps = (panel: T) => {
    const leaving = isLeaving(panel);
    return {
      ref: panelRefs[panel], hidden: value !== panel && !leaving,
      inert: leaving || undefined, "aria-hidden": leaving || undefined,
      "data-slide-leaving": leaving ? "" : undefined,
    };
  };
  const select = (next: T, focusIncoming?: (stage: HTMLElement) => void) => {
    if (next === value) return;
    const stage = stageRef.current;
    const frames = active && stage && !stage.ownerDocument.hidden && readSlideMotion(stage).duration > 0
      ? samplePanels(panels.current, value, current?.frames, capture) : new Map<T, SlideFrame<S>>();
    const height = resize && frames.size ? stage?.getBoundingClientRect().height : undefined;
    setSelection(frames.size || focusIncoming ? { from: value, to: next, frames, height, focusIncoming } : null);
    onChange(next);
  };
  return { stageRef, panelRefs, panelProps, isLeaving, select, snapshotFor: (panel: T) => current?.frames.get(panel)?.snapshot };
}
