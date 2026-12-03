import assert from "node:assert/strict";
import { test } from "node:test";
import { WorkspaceVisibilityStore } from "../src/hooks/workspace-visibility.ts";

class VisibilityDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = "visible";
  setVisible(visible: boolean) {
    this.visibilityState = visible ? "visible" : "hidden";
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

async function settle() {
  for (let turn = 0; turn < 5; turn++) await Promise.resolve();
}

test("failed subscription exposes the cause and one manual retry recovers every subscriber", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const doc = new VisibilityDocument();
  const reason = new Error("listener unavailable");
  let attempts = 0;
  let stops = 0;
  const store = new WorkspaceVisibilityStore(async () => {
    if (++attempts === 1) throw reason;
    return () => { stops++; };
  }, async () => true, () => doc);
  const first = store.subscribe(() => {});
  const second = store.subscribe(() => {});
  await settle();
  assert.deepEqual(store.getSnapshot(), { visible: false, failure: { reason }, retrying: false });
  const retry = store.retry();
  assert.equal(store.getSnapshot().retrying, true);
  await Promise.all([retry, store.retry()]);
  assert.deepEqual(store.getSnapshot(), { visible: true, failure: null, retrying: false });
  context.mock.timers.tick(10_000);
  assert.equal(attempts, 2);
  first();
  assert.equal(stops, 0);
  second();
  assert.equal(stops, 1);
});

test("a failed initial read releases its listener and retries only while the document is visible", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const doc = new VisibilityDocument();
  const handlers: Array<(visible: boolean) => void> = [];
  let reads = 0;
  let stops = 0;
  const store = new WorkspaceVisibilityStore(async (handler) => {
    handlers.push(handler);
    return () => { stops++; };
  }, async () => { if (++reads < 3) throw new Error("native read unavailable"); return true; }, () => doc);
  const stop = store.subscribe(() => {});
  await settle();
  assert.equal(stops, 1);
  handlers[0](true);
  assert.ok(store.getSnapshot().failure);
  doc.setVisible(false);
  context.mock.timers.tick(10_000);
  assert.equal(reads, 1);
  doc.setVisible(true);
  assert.equal(store.getSnapshot().retrying, false);
  await settle();
  assert.equal(stops, 2);
  context.mock.timers.tick(5_000);
  assert.equal(store.getSnapshot().retrying, false);
  await settle();
  assert.equal(store.getSnapshot().visible, true);
  stop();
  handlers[2](true);
  assert.equal(store.getSnapshot().visible, false);
  assert.equal(stops, 3);
});

test("a native event wins over a late initial result and a disposed connection cannot publish", async () => {
  const doc = new VisibilityDocument();
  let event!: (visible: boolean) => void;
  let finish!: (visible: boolean) => void;
  let stops = 0;
  const store = new WorkspaceVisibilityStore(async (handler) => {
    event = handler;
    return () => { stops++; };
  }, () => new Promise<boolean>((resolve) => { finish = resolve; }), () => doc);
  const first = store.subscribe(() => {});
  await settle();
  event(true);
  finish(false);
  await settle();
  assert.equal(store.getSnapshot().visible, true);
  first();
  const second = store.subscribe(() => {});
  await settle();
  second();
  finish(true);
  await settle();
  assert.deepEqual(store.getSnapshot(), { visible: false, failure: null, retrying: false });
  assert.equal(stops, 2);
});

test("a subscription acquired after disposal is released without starting a visibility query", async () => {
  const doc = new VisibilityDocument();
  let complete!: (stop: () => void) => void;
  let reads = 0;
  let stops = 0;
  const store = new WorkspaceVisibilityStore(() => new Promise<() => void>((resolve) => { complete = resolve; }),
    async () => { reads++; return true; }, () => doc);
  const dispose = store.subscribe(() => {});
  dispose();
  complete(() => { stops++; });
  await settle();
  assert.equal(stops, 1);
  assert.equal(reads, 0);
  assert.equal(store.getSnapshot().visible, false);
});
