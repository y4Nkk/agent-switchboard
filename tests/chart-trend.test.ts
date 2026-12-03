import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareTrendSeries, trendYAxisDomain } from "../src/components/charts/chart-data.ts";

test("shared trend preparation preserves explicit gaps and zero, without fabricating an empty series", () => {
  const prepared = prepareTrendSeries([{ id: "speed", label: "Speed", points: [
    { at: "2026-11-12T00:00:00Z", value: 25 },
    { at: "2026-11-12T00:01:00Z", value: null },
    { at: "2026-11-12T00:02:00Z", value: 0 },
  ] }]);
  assert.deepEqual(prepared[0].points.map((point) => point.value), [25, null, 0]);
  const [minimum, maximum] = trendYAxisDomain(prepared, "generic");
  assert.equal(minimum, 0);
  assert.ok(Number.isFinite(maximum) && maximum >= 25, "the scale must include every observed value");
  assert.deepEqual(trendYAxisDomain(prepared, "percentage"), [0, 100]);
  assert.deepEqual(prepareTrendSeries([{ id: "empty", label: "Empty", points: [
    { at: "2026-11-12T00:00:00Z", value: null },
  ] }]), []);
});
