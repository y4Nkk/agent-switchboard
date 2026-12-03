type VisibilityDocument = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
type Listen = (notify: (visible: boolean) => void) => Promise<() => void>;

interface WorkspaceVisibility {
  visible: boolean;
  failure: { reason: unknown } | null;
  retrying: boolean;
}

const inactive: WorkspaceVisibility = { visible: false, failure: null, retrying: false };

async function releaseListener(stop: () => void) {
  try { await stop(); }
  catch (error) { console.warn("Could not release the workspace visibility listener", error); }
}

export class WorkspaceVisibilityStore {
  private readonly listen: Listen;
  private readonly read: () => Promise<boolean>;
  private readonly getDocument: () => VisibilityDocument;
  private readonly listeners = new Set<() => void>();
  private snapshot = inactive;
  private nativeVisible = false;
  private generation = 0;
  private connecting: "manual" | "automatic" | null = null;
  private unlisten?: () => void;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(listen: Listen, read: () => Promise<boolean>, getDocument: () => VisibilityDocument) {
    this.listen = listen;
    this.read = read;
    this.getDocument = getDocument;
  }

  getSnapshot = () => this.snapshot;
  private documentVisible() { return this.getDocument().visibilityState === "visible"; }

  private publish(failure = this.snapshot.failure) {
    const visible = this.nativeVisible && this.documentVisible();
    const retrying = failure !== null && this.connecting === "manual";
    if (visible === this.snapshot.visible && retrying === this.snapshot.retrying && failure === this.snapshot.failure) return;
    this.snapshot = { visible, failure, retrying };
    this.listeners.forEach((notify) => notify());
  }

  retry = () => this.connect("manual");

  private async connect(reason: "manual" | "automatic") {
    if (!this.listeners.size || !this.documentVisible()) return;
    if (this.connecting) {
      if (reason === "manual") { this.connecting = reason; this.publish(); }
      return;
    }
    if (this.unlisten) return;
    clearTimeout(this.timer);
    const current = ++this.generation;
    let revision = 0;
    this.connecting = reason;
    this.publish();
    const accept = (visible: boolean) => {
      if (current !== this.generation) return;
      this.nativeVisible = visible;
      this.publish(null);
    };
    try {
      const stop = await this.listen((visible) => { revision += 1; accept(visible); });
      if (current !== this.generation) { void releaseListener(stop); return; }
      this.unlisten = stop;
      const beforeRead = revision;
      try {
        const visible = await this.read();
        if (beforeRead === revision) accept(visible);
      } catch (error) {
        // A native event already supplied a valid state for this subscription.
        if (revision === 0) throw error;
      }
    } catch (reason) {
      if (current !== this.generation) return;
      this.disconnect();
      if (this.documentVisible()) this.timer = setTimeout(() => void this.connect("automatic"), 5_000);
      this.publish({ reason });
    } finally {
      if (current === this.generation) { this.connecting = null; this.publish(); }
    }
  }

  private disconnect() {
    this.generation += 1;
    if (this.unlisten) void releaseListener(this.unlisten);
    this.unlisten = undefined;
    this.connecting = null;
    this.nativeVisible = false;
    clearTimeout(this.timer);
  }

  private documentChanged = () => {
    if (this.documentVisible()) void this.connect("automatic");
    else clearTimeout(this.timer);
    this.publish();
  };

  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    if (this.listeners.size === 1) {
      this.getDocument().addEventListener("visibilitychange", this.documentChanged);
      void this.connect("automatic");
    }
    return () => {
      this.listeners.delete(notify);
      if (this.listeners.size) return;
      this.getDocument().removeEventListener("visibilitychange", this.documentChanged);
      this.disconnect();
      this.snapshot = inactive;
    };
  };
}
