import type { OpenAIServiceHistory, OpenAIServiceItem } from "../api/client";
import type { StatusTone } from "../components/StatusDot";
import type { MessageKey } from "../i18n/messages";

const HISTORY_DAYS = 90;

export const serviceConditions = {
  operational: { rank: 0, tone: "success", label: "usage.serviceStatus.operational" },
  unknown: { rank: 1, tone: "neutral", label: "usage.serviceStatus.unknown" },
  under_maintenance: { rank: 2, tone: "warning", label: "usage.serviceStatus.maintenance" },
  degraded_performance: { rank: 3, tone: "warning", label: "usage.serviceStatus.degraded" },
  partial_outage: { rank: 4, tone: "warning", label: "usage.serviceStatus.partial" },
  full_outage: { rank: 5, tone: "danger", label: "usage.serviceStatus.major" },
} as const satisfies Record<string, { rank: number; tone: StatusTone; label: MessageKey }>;

export type ServiceCondition = keyof typeof serviceConditions;
export type DailyCondition = ServiceCondition | "no_data";

export function serviceCondition(status: string): ServiceCondition {
  return Object.hasOwn(serviceConditions, status) ? status as ServiceCondition : "unknown";
}

function worseStatus(left: ServiceCondition, right: ServiceCondition): ServiceCondition {
  return serviceConditions[left].rank >= serviceConditions[right].rank ? left : right;
}

export function itemCondition(item: OpenAIServiceItem): ServiceCondition {
  if (item.kind === "component") return serviceCondition(item.status);
  return item.components.reduce<ServiceCondition>((worst, component) =>
    worseStatus(worst, serviceCondition(component.status)), "operational");
}

export function overallCondition(items: OpenAIServiceItem[]): ServiceCondition {
  return items.length ? items.map(itemCondition).reduce(worseStatus) : "unknown";
}

export function localDayStart(time: number): number {
  return new Date(time).setHours(0, 0, 0, 0);
}

function shiftDays(start: number, days: number): number {
  const date = new Date(start);
  date.setDate(date.getDate() + days);
  return date.setHours(0, 0, 0, 0);
}

export function serviceHistoryPeriod(today: number, periodsBack: number) {
  const start = shiftDays(today, 1 - HISTORY_DAYS * (periodsBack + 1));
  const end = shiftDays(today, 1 - HISTORY_DAYS * periodsBack) - 1;
  const days = Array.from({ length: HISTORY_DAYS }, (_, index) => ({
    start: shiftDays(start, index),
    end: shiftDays(start, index + 1),
  }));
  return { start, end, days };
}

export type ServiceHistoryPeriod = ReturnType<typeof serviceHistoryPeriod>;

type Impact = { start: number; end: number; status: ServiceCondition };

export function indexServiceHistory(history: OpenAIServiceHistory) {
  const impacts = new Map<string, Impact[]>();
  for (const source of history.componentImpacts) {
    const item = { start: Date.parse(source.startAt), end: source.endAt ? Date.parse(source.endAt) : Infinity,
      status: serviceCondition(source.status) };
    const existing = impacts.get(source.componentId);
    if (existing) existing.push(item);
    else impacts.set(source.componentId, [item]);
  }

  const uptimes = new Map<string, OpenAIServiceHistory["componentUptimes"][number]>();
  for (const uptime of history.componentUptimes) {
    const id = uptime.groupId ?? uptime.componentId;
    if (id) uptimes.set(id, uptime);
  }
  return { impacts, uptimes };
}

export type IndexedServiceHistory = ReturnType<typeof indexServiceHistory>;

export function dailyServiceConditions(item: OpenAIServiceItem, period: ServiceHistoryPeriod, history: IndexedServiceHistory) {
  const uptime = history.uptimes.get(item.id);
  if (!item.showHistory || uptime === undefined) return null;

  const availableSince = uptime.availableSince ? Date.parse(uptime.availableSince) : Infinity;
  const componentIds = item.kind === "group" ? item.components.map(({ id }) => id) : [item.id];
  const impacts = componentIds.flatMap((id) => history.impacts.get(id) ?? []);
  return period.days.map<DailyCondition>((day) => {
    if (!Number.isFinite(availableSince) || day.end <= availableSince) return "no_data";
    const coveredStart = Math.max(day.start, availableSince);
    return impacts.reduce<ServiceCondition>((worst, impact) =>
      impact.start < day.end && impact.end > coveredStart ? worseStatus(worst, impact.status) : worst, "operational");
  });
}
