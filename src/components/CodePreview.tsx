import type { ReactNode } from "react";
import { useI18n } from "../i18n";
import { CopyButton } from "./CopyButton";
import { FactPath } from "./FactPath";
import { ScrollArea } from "./ScrollArea";

/**
 * The single owner of code-preview file rendering (DESIGN.md §8): the
 * numbered file view with light token coloring. Change-row diffs are owned
 * by DiffView; every preview surface consumes these components instead of
 * rebuilding the markup.
 */

/** Boolean and numeric literals get their own color; keys are muted so the
    values the overlay writes stay the visual anchor. */
function renderValue(text: string): ReactNode {
  const trimmed = text.trim();
  if (trimmed === "true" || trimmed === "false") {
    return <span className="asb-tok-bool">{text}</span>;
  }
  if (/^-?\d/.test(trimmed)) {
    return <span className="asb-tok-num">{text}</span>;
  }
  return <span>{text}</span>;
}

/** Per-line token coloring; TOML (`key = value`, `[table]`) and JSON
    (`"key": value`, braces) line shapes are both recognized. */
function renderLine(line: string): ReactNode {
  const trimmed = line.trim();
  if (!trimmed) {
    return <span>{line}</span>;
  }
  if (/^\[.*\]$/.test(trimmed) || /^[{}]+$/.test(trimmed)) {
    return <span className="asb-tok-section">{line}</span>;
  }
  const json = line.match(/^(\s*"(?:[^"\\]|\\.)*"\s*:)(.*)$/);
  if (json) {
    return (
      <>
        <span className="asb-tok-key">{json[1]}</span>
        {renderValue(json[2])}
      </>
    );
  }
  const eq = line.indexOf("=");
  if (eq > 0) {
    return (
      <>
        <span className="asb-tok-key">{line.slice(0, eq + 1)}</span>
        {renderValue(line.slice(eq + 1))}
      </>
    );
  }
  return <span>{line}</span>;
}

interface CodePreviewProps {
  target: string;
  /** The real file the preview reads from, when it is one: the head then
   * shows its path as an open-location control after the target's name. */
  path?: { value: string; open: () => Promise<void> };
  content: string;
  fitContent?: boolean;
}

/** Pretty-printed candidate configuration file: line numbers, light token
 * coloring, near-solid code backdrop (DESIGN.md §6 — config text stays
 * high-contrast without blur). */
export function CodePreview({ target, path, content, fitContent = false }: CodePreviewProps) {
  const { t } = useI18n();
  const lines = content.replace(/\n$/, "").split("\n");
  const preview = (
    <pre className="asb-filepreview-content">
      {lines.map((line, index) => (
        <span className="asb-filepreview-line" key={index}>
          <span className="asb-filepreview-num" aria-hidden="true">
            {index + 1}
          </span>
          <span className="asb-filepreview-text">{renderLine(line)}</span>
        </span>
      ))}
    </pre>
  );
  return (
    <div className="asb-filepreview" aria-label={t("providers.code.previewAria", { target })}>
      <div className="asb-filepreview-head">
        <span className="asb-code">
          {target}
          {path && <> · <FactPath path={path.value} open={path.open} /></>}
        </span>
        <div className="asb-panel-actions">
          <span className="asb-filepreview-meta">{t("providers.code.lines", { count: lines.length })}</span>
          <CopyButton content={content} />
        </div>
      </div>
      {fitContent ? <div className="asb-filepreview-body" data-fit-content>{preview}</div>
        : <ScrollArea tabIndex={0} aria-label={target} className="asb-filepreview-body">
          {preview}
        </ScrollArea>}
    </div>
  );
}
