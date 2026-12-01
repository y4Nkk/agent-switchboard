import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { OpenAIServiceHistory, OpenAIServiceItem } from "../api/client";
import { useI18n } from "../i18n";
import {
  dailyServiceConditions, indexServiceHistory, itemCondition, serviceCondition, serviceConditions,
  type DailyCondition, type IndexedServiceHistory, type ServiceCondition, type ServiceHistoryPeriod,
} from "../lib/openai-service-status";
import { Collapsible, CollapsibleTrigger } from "./Collapsible";
import type { StatusTone } from "./StatusDot";
import { Tooltip } from "./Tooltip";

export function ServiceStatusLabel({ tone, label }: { tone: StatusTone; label: string }) {
  return <span className="asb-service-status-state">
    <span className="asb-status-dot" data-tone={tone} aria-hidden="true" />
    {label}
  </span>;
}

function ServiceItemName({ name, condition }: { name: string; condition: ServiceCondition }) {
  const { t } = useI18n();
  const { tone, label } = serviceConditions[condition];
  const normal = condition === "operational";
  return <span className="asb-service-status-item-name">
    <span className="asb-status-dot" data-tone={tone} role={normal ? "img" : undefined}
      aria-label={normal ? t(label) : undefined} aria-hidden={normal ? undefined : true} />
    <span className="asb-service-status-name">{name}</span>
    {!normal && <span className="asb-service-status-meta">{t(label)}</span>}
  </span>;
}

function PublishedUptime({ reading, periodEnd }: {
  reading: OpenAIServiceHistory["componentUptimes"][number] | undefined;
  periodEnd: number;
}) {
  const { t } = useI18n();
  if (reading?.uptime == null || reading.availableSince == null || Date.parse(reading.availableSince) > periodEnd) return null;
  return <span className="asb-service-status-uptime">{t("usage.serviceStatus.uptime", { percent: reading.uptime })}</span>;
}

function DailyStatusStrip({ name, period, conditions }: {
  name: string;
  period: ServiceHistoryPeriod;
  conditions: DailyCondition[];
}) {
  const { t, language } = useI18n();
  const [focusIndex, setFocusIndex] = useState(conditions.length - 1);
  const cells = useRef<Array<HTMLSpanElement | null>>([]);
  const format = useMemo(() => new Intl.DateTimeFormat(language, { dateStyle: "medium" }), [language]);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let index = focusIndex;
    switch (event.key) {
      case "ArrowLeft": index = Math.max(0, focusIndex - 1); break;
      case "ArrowRight": index = Math.min(conditions.length - 1, focusIndex + 1); break;
      case "Home": index = 0; break;
      case "End": index = conditions.length - 1; break;
      default: return;
    }
    event.preventDefault();
    cells.current[index]?.focus();
  };
  return <div className="asb-service-status-strip" role="group"
    aria-label={t("usage.serviceStatus.dailyHistory", { name })} onKeyDown={onKeyDown}>
    {conditions.map((condition, index) => {
      const date = period.days[index].start;
      const state = t(condition === "no_data" ? "usage.serviceStatus.noDayData" : serviceConditions[condition].label);
      const label = `${format.format(date)} · ${state}`;
      return <Tooltip key={date} asChild label={label}>
        <span ref={(element) => { cells.current[index] = element; }} className="asb-service-status-day"
          data-condition={condition} tabIndex={index === focusIndex ? 0 : -1}
          role="img" aria-label={label} onFocus={() => setFocusIndex(index)} />
      </Tooltip>;
    })}
  </div>;
}

function ServiceGroupRow({ item, period, history }: {
  item: OpenAIServiceItem;
  period: ServiceHistoryPeriod;
  history: IndexedServiceHistory | null;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const detailId = useId();
  const daily = useMemo(() => history ? dailyServiceConditions(item, period, history) : null, [item, period, history]);
  const uptime = item.showHistory ? history?.uptimes.get(item.id) : undefined;
  const name = <ServiceItemName name={item.name} condition={itemCondition(item)} />;
  return <li className="asb-service-status-group">
    <div className="asb-service-status-row">
      {item.kind === "group" ? <CollapsibleTrigger className="asb-service-status-group-trigger"
        open={open} onOpenChange={setOpen} contentId={detailId} label={name}
        value={item.components.length === 1 ? t("usage.serviceStatus.oneComponent")
          : t("usage.serviceStatus.componentCount", { count: item.components.length })} /> : name}
      <PublishedUptime reading={uptime} periodEnd={period.end} />
    </div>
    {daily && <DailyStatusStrip name={item.name} period={period} conditions={daily} />}
    {item.kind === "group" && <Collapsible id={detailId} open={open}>
      <ul className="asb-service-status-components" aria-label={t("usage.serviceStatus.groupComponents", { name: item.name })}>
        {item.components.map((component) => {
          const state = serviceConditions[serviceCondition(component.status)];
          return <li key={component.id} className="asb-service-status-component">
            <span className="asb-service-status-name">{component.name}</span>
            <ServiceStatusLabel tone={state.tone} label={t(state.label)} />
            <PublishedUptime reading={component.showHistory ? history?.uptimes.get(component.id) : undefined}
              periodEnd={period.end} />
          </li>;
        })}
      </ul>
    </Collapsible>}
  </li>;
}

export function OpenAIServiceGroups({ items, period, history }: {
  items: OpenAIServiceItem[];
  period: ServiceHistoryPeriod;
  history: OpenAIServiceHistory | null;
}) {
  const { t } = useI18n();
  const indexed = useMemo(() => history ? indexServiceHistory(history) : null, [history]);
  if (items.length === 0) return <p className="asb-usage-stat-detail">{t("usage.serviceStatus.noComponents")}</p>;
  return <ul className="asb-service-status-groups">
    {items.map((item) => <ServiceGroupRow key={item.id} item={item} period={period} history={indexed} />)}
  </ul>;
}
