import { Tooltip } from "./Tooltip";

export type StatusTone = "neutral" | "success" | "warning" | "danger";

export function StatusDot({ label, tone }: { label: string; tone: StatusTone }) {
  return <Tooltip label={label} asChild>
    <span className="asb-status-dot" data-tone={tone} role="img" aria-label={label} tabIndex={0} />
  </Tooltip>;
}
