import { useId, type ReactNode } from "react";
import { Collapsible, CollapsibleChevron } from "./Collapsible";

export function RequestRecord({ title, subtitle, timing, result, open, onToggle, children }: {
  title: string;
  subtitle: string;
  timing: ReactNode;
  result: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return <li>
    <button type="button" className="asb-request-usage-record" aria-expanded={open}
      aria-controls={open ? id : undefined} onClick={onToggle}>
      <span className="asb-request-record-name">
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </span>
      <span className="asb-request-record-timing">{timing}</span>
      <span className="asb-request-record-outcome">{result}</span>
      <CollapsibleChevron open={open} />
    </button>
    <Collapsible id={id} open={open}>
      <div className="asb-request-usage-details">{children}</div>
    </Collapsible>
  </li>;
}
