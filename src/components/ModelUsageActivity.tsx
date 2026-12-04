import { useOverlayPosition } from "react-aria/useOverlayPosition";
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState,
  type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import type { ModelUsageReport } from "../api/model-usage";
import { usePanelSlideTransition } from "../app/usePanelSlideTransition";
import { useI18n, type MessageKey } from "../i18n";
import { TOKEN_UNIT } from "../lib/token-format";
import { formatUsageValue } from "../lib/usage-format";
import { activityWeeks, calendarDate, hasKnownUsageTotal } from "./model-usage-display";
import { RadioOption } from "./RadioOption";

const MODES = {
  daily: "usage.activity.daily",
  weekly: "usage.activity.weekly",
  cumulative: "usage.activity.cumulative",
} as const satisfies Record<string, MessageKey>;

type Mode = keyof typeof MODES;
const MODE_OPTIONS = Object.keys(MODES) as Mode[];
type Weeks = ReturnType<typeof activityWeeks>;
type ActivityCell = { day: number; end?: number; tokens: number | null };
type ActivityReadingData = { period: string; tokens: number | null };

function cellsForMode(weeks: Weeks, mode: Mode): ActivityCell[][] {
  if (mode === "daily") return weeks;
  let cumulative = 0;
  return weeks.map((week) => {
    const observed = week.filter(({ tokens }) => tokens !== null);
    const total = observed.reduce((sum, { tokens }) => sum + (tokens ?? 0), 0);
    cumulative += total;
    return [{ day: week[0].day, end: observed[observed.length - 1].day,
      tokens: mode === "weekly" ? total : cumulative }];
  });
}

function activityLabels(weeks: Weeks, language: string) {
  const month = new Intl.DateTimeFormat(language, { month: "short", timeZone: "UTC" });
  const labels = weeks.flatMap((week, index) => {
    const newMonth = week.find(({ day, tokens }) => tokens !== null && calendarDate(day).getUTCDate() === 1);
    const day = newMonth ?? (index === 0 ? week[0] : undefined);
    return day ? [{ column: index + 1, label: month.format(calendarDate(day.day)) }] : [];
  });
  return labels[1]?.column === 2 ? labels.slice(1) : labels;
}

function activityPlot(weeks: Weeks, mode: Mode, language: string, known: boolean) {
  const columns = cellsForMode(weeks, mode);
  const cells = columns.flat();
  const max = Math.max(...cells.map(({ tokens }) => tokens ?? 0));
  const date = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" });
  const counts = new Intl.NumberFormat(language);
  const plot = columns.map((column) => column.map(({ day, end, tokens }) => {
    if (tokens === null) return { day, reading: null };
    const period = end === undefined ? date.format(calendarDate(day)) : date.formatRange(calendarDate(day), calendarDate(end));
    const value = known ? `${counts.format(tokens)} ${TOKEN_UNIT}` : "—";
    const ratio = max > 0 ? tokens / max : 0;
    const intensity = mode === "daily" ? Math.sqrt(ratio) : ratio;
    const level = known && intensity > 0 ? Math.ceil(intensity * 4) : undefined;
    return { day, reading: { period, tokens: known ? tokens : null }, label: `${period} · ${value}`, level };
  }));
  const readings = new Map(plot.flat().map(({ day, reading }) => [day, reading] as const));
  return { columns: plot, readings, lastIndex: cells.filter(({ tokens }) => tokens !== null).length - 1 };
}

function activityTarget(target: EventTarget) {
  if (!(target instanceof HTMLElement) || target.dataset.cell === undefined) return null;
  return { element: target, index: Number(target.dataset.cell), day: Number(target.dataset.day) };
}

type ActivityTarget = NonNullable<ReturnType<typeof activityTarget>>;

function handleGridKey(event: ReactKeyboardEvent<HTMLDivElement>, stride: number, lastIndex: number) {
  const cell = activityTarget(event.target);
  if (!cell) return;
  const { index } = cell;
  const row = index % stride;
  let next: number;
  switch (event.key) {
    case "Home": next = 0; break;
    case "End": next = lastIndex; break;
    case "ArrowLeft": next = index - stride; break;
    case "ArrowRight": next = index + stride; break;
    case "ArrowUp": next = row > 0 ? index - 1 : index; break;
    case "ArrowDown": next = row < stride - 1 ? index + 1 : index; break;
    default: return;
  }
  event.preventDefault();
  const target = Math.min(next, lastIndex);
  if (target !== index) event.currentTarget.querySelector<HTMLElement>(`[data-cell="${target}"]`)?.focus();
}

function ActivityReading({ anchor, reading, onDismiss }: {
  anchor: HTMLElement; reading: ActivityReadingData; onDismiss: () => void;
}) {
  const targetRef = useMemo(() => ({ current: anchor }), [anchor]);
  const overlayRef = useRef<HTMLDivElement>(null);
  const { overlayProps } = useOverlayPosition({ targetRef, overlayRef, placement: "top", offset: 6, onClose: onDismiss });

  useEffect(() => {
    const dismissWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", dismissWithEscape);
    window.addEventListener("blur", onDismiss);
    return () => {
      window.removeEventListener("keydown", dismissWithEscape);
      window.removeEventListener("blur", onDismiss);
    };
  }, [onDismiss]);

  return createPortal(<div ref={overlayRef} className="asb-usage-chart-tooltip asb-token-activity-reading"
    style={{ ...overlayProps.style, zIndex: undefined }} aria-hidden="true">
    <span>{reading.period}</span>
    <span>{formatUsageValue(reading.tokens, TOKEN_UNIT, "compact")}</span>
  </div>, anchor.ownerDocument.body);
}

function ActivityPlot({ weeks, mode, label, known, active }: { weeks: Weeks; mode: Mode; label: string; known: boolean; active: boolean }) {
  const { language } = useI18n();
  const { columns, readings, lastIndex } = useMemo(() => activityPlot(weeks, mode, language, known), [weeks, mode, language, known]);
  const monthLabels = useMemo(() => activityLabels(weeks, language), [weeks, language]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [focused, setFocused] = useState<ActivityTarget | null>(null);
  const [hovered, setHovered] = useState<ActivityTarget | null>(null);
  const dismissReading = useCallback(() => {
    setHovered(null);
    setFocused(null);
  }, []);
  const stride = columns[0].length;
  const tabStop = Math.min(cursor ?? lastIndex, lastIndex);
  const anchor = active ? hovered ?? focused : null;
  const reading = anchor && readings.get(anchor.day);
  return <div className="asb-token-activity-plot" style={{ "--asb-activity-columns": columns.length } as CSSProperties}>
    <div className="asb-token-activity-grid" role="group" aria-label={label}
      onKeyDown={(event) => handleGridKey(event, stride, lastIndex)}
      onPointerOver={(event) => {
        if (event.pointerType !== "touch") setHovered(activityTarget(event.target));
      }}
      onPointerLeave={() => setHovered(null)}
      onFocus={(event) => {
        const cell = activityTarget(event.target);
        if (!cell) return;
        setCursor(cell.index);
        setHovered(null);
        setFocused(cell);
      }}
      onBlur={() => setFocused(null)}>
      {columns.map((column, index) => <div key={column[0].day} className="asb-token-activity-week">{column.map((cell, row) => {
        if (cell.reading === null) return <span key={cell.day} className="asb-token-activity-cell" data-future="true" />;
        const cellIndex = index * stride + row;
        return <span key={cell.day} className="asb-token-activity-cell" role="img"
          aria-label={cell.label} data-cell={cellIndex} data-day={cell.day}
          data-level={cell.level} tabIndex={cellIndex === tabStop ? 0 : -1} />;
      })}</div>)}
    </div>
    <div className="asb-token-activity-months" aria-hidden="true">
      {monthLabels.map(({ column, label }) => <span key={column} style={{ gridColumn: column }}
        data-end={column > columns.length - 2 || undefined}>{label}</span>)}
    </div>
    {anchor && reading && <ActivityReading anchor={anchor.element} reading={reading} onDismiss={dismissReading} />}
  </div>;
}

export const ModelUsageActivity = memo(function ModelUsageActivity({ report, active, leaving }: {
  report: ModelUsageReport; active: boolean; leaving: boolean;
}) {
  const { t } = useI18n();
  const group = useId();
  const [mode, setMode] = useState<Mode>("daily");
  const transition = usePanelSlideTransition({ value: mode, order: MODE_OPTIONS, active: active || leaving, onChange: setMode, resize: true });
  const weeks = useMemo(() => activityWeeks(report), [report]);
  const known = hasKnownUsageTotal(report) && (report.days.length > 0 || report.groups.length === 0);
  return <section className="asb-consumption-card asb-token-activity" aria-labelledby={`${group}-title`}>
    <div className="asb-consumption-row">
      <h4 id={`${group}-title`}>{t("usage.activity.title")}</h4>
      <div className="asb-segments asb-consumption-segments" role="radiogroup" aria-label={t("usage.activity.view")}>
        {MODE_OPTIONS.map((option) => <RadioOption key={option} name={group} checked={mode === option}
          label={t(MODES[option])} disabled={false} onChange={() => transition.select(option)} />)}
      </div>
    </div>
    <div className="asb-slide-stage asb-slide-stage-bounded" ref={transition.stageRef}>
      {MODE_OPTIONS.map((option) => {
        const pane = transition.panelProps(option);
        return <div key={option} {...pane}>
          {!pane.hidden && <ActivityPlot weeks={weeks} mode={option} label={t(MODES[option])} known={known} active={active && mode === option} />}
        </div>;
      })}
    </div>
  </section>;
});
