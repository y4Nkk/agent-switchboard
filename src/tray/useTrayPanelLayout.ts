import { useLayoutEffect, useRef, type RefObject } from "react";
import { resizeTray, trayReady } from "../api/client";

/** The page reports content size; native configuration and work area own bounds. */
export function useTrayPanelLayout(
  panel: RefObject<HTMLDivElement | null>,
  list: RefObject<HTMLDivElement | null>,
  initialized: boolean,
  onError: (error: unknown) => void,
) {
  const readySent = useRef(false);
  useLayoutEffect(() => {
    const frame = panel.current;
    const viewport = list.current;
    const content = viewport?.firstElementChild;
    if (!initialized || !frame || !viewport || !content) return;

    let disposed = false;
    let syncing = false;
    let measuredHeight = 0;
    let sentHeight = 0;

    const sync = async () => {
      syncing = true;
      while (!disposed && sentHeight !== measuredHeight) {
        const height = measuredHeight;
        sentHeight = height;
        try { await resizeTray(height); }
        catch (caught) { if (!disposed && height === measuredHeight) onError(caught); }
      }
      syncing = false;
      // A failed resize still needs to reveal the recovery controls.
      if (!disposed && !readySent.current) {
        readySent.current = true;
        try { await trayReady(); }
        catch (caught) {
          readySent.current = false;
          if (!disposed) onError(caught);
        }
      }
    };

    const measure = () => {
      const chromeHeight = frame.getBoundingClientRect().height - viewport.getBoundingClientRect().height;
      const height = Math.ceil(chromeHeight + content.getBoundingClientRect().height);
      if (height <= 0 || height === measuredHeight) return;
      measuredHeight = height;
      if (!syncing) void sync();
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(viewport);
    observer.observe(content);
    return () => { disposed = true; observer.disconnect(); };
  }, [panel, list, initialized, onError]);
}
