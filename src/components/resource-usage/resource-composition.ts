import type { ResourceGroup, ResourceGroupReading, ResourceMetric, ResourceRead } from "../../api/resource-usage";

export type Measure = "cpu" | "residentBytes" | "processCount";
type SliceKey = ResourceGroup | "other" | "unattributed" | "idle" | "available" | "remainder";

export interface Slice {
  key: SliceKey;
  value: number | null;
  metric?: ResourceMetric;
}

export function resourceComposition(rows: ResourceGroupReading[], machine: ResourceRead["machine"], measure: Measure) {
  const total = measure === "cpu" ? 100 : measure === "residentBytes" ? machine.totalMemoryBytes : machine.processCount;
  const slices: Slice[] = rows.map((row) => ({ key: row.group, value: row[measure].value, metric: row[measure] }));
  const measured = slices.reduce((sum, slice) => sum + (slice.value ?? 0), 0);
  const incomplete = rows.some((row) => row.presence !== "notObserved" && row[measure].state !== "measured");
  if (total === null || total <= 0 || measured > total) return { total, slices, drawable: false };

  let available: number | null = null;
  if (measure === "cpu" && machine.busyCpuPercent !== null) available = total - machine.busyCpuPercent;
  if (measure === "residentBytes") available = machine.availableMemoryBytes;

  // Process RSS can include shared pages. Never shrink the app arcs to manufacture a split.
  const remainder = total - measured;
  if (measure !== "processCount" && (available === null || available < 0 || available > remainder)) {
    const drawable = slices.some((slice) => slice.value !== null);
    if (drawable) slices.push({ key: "remainder", value: remainder });
    return { total, slices, drawable };
  }
  slices.push({ key: incomplete ? "unattributed" : "other", value: remainder - (available ?? 0) });
  if (available !== null) slices.push({ key: measure === "cpu" ? "idle" : "available", value: available });
  return { total, slices, drawable: true };
}
