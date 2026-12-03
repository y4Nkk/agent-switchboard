import assert from "node:assert/strict";
import test from "node:test";
import type { ResourceGroup, ResourceGroupReading, ResourceMetric } from "../src/api/resource-usage.ts";
import { resourceComposition } from "../src/components/resource-usage/resource-composition.ts";

const machine = { totalMemoryBytes: 1000, availableMemoryBytes: 400, processCount: 80, busyCpuPercent: 45 };

function group(name: ResourceGroup, value: number | null): ResourceGroupReading {
  const metric: ResourceMetric = { value, state: value === null ? "unavailable" : "measured",
    measuredProcesses: value === null ? 0 : 1, missingProcesses: value === null ? 1 : 0, issues: [] };
  return { group: name, presence: "running", cpu: metric, residentBytes: metric, processCount: metric, issues: [] };
}

test("each metric splits its machine total between the apps, other usage and available capacity", () => {
  const rows = [group("switchboard", 2), group("codex", 10), group("claude", 5)];
  for (const [measure, total, remainder] of [
    ["cpu", 100, [["other", 28], ["idle", 55]]],
    ["residentBytes", 1000, [["other", 583], ["available", 400]]],
    ["processCount", 80, [["other", 63]]],
  ] as const) {
    const chart = resourceComposition(rows, machine, measure);
    assert.equal(chart.total, total);
    assert.equal(chart.drawable, true);
    assert.deepEqual(chart.slices.map(({ key, value }) => [key, value]),
      [["switchboard", 2], ["codex", 10], ["claude", 5], ...remainder]);
  }
});

test("unknown app usage stays unattributed and a missing system interval stays unclassified", () => {
  const rows = [group("switchboard", 5), group("codex", null)];
  assert.deepEqual(resourceComposition(rows, machine, "cpu").slices.slice(-2),
    [{ key: "unattributed", value: 40 }, { key: "idle", value: 55 }]);
  const warming = { ...machine, busyCpuPercent: null };
  assert.deepEqual(resourceComposition(rows, warming, "cpu").slices.at(-1), { key: "remainder", value: 95 });
  assert.equal(resourceComposition([group("switchboard", null)], warming, "cpu").drawable, false);
});

test("missing or inconsistent machine totals never rescale measured app readings", () => {
  const rows = [group("codex", 700)];
  assert.deepEqual(resourceComposition(rows, machine, "residentBytes").slices.at(-1), { key: "remainder", value: 300 });
  for (const totalMemoryBytes of [null, 500]) {
    const chart = resourceComposition(rows, { ...machine, totalMemoryBytes }, "residentBytes");
    assert.equal(chart.drawable, false);
    assert.deepEqual(chart.slices.map(({ value }) => value), [700]);
  }
});
