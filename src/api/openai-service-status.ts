import { invoke } from "./client";

export interface ServiceStatusRead<T> {
  checkedAt: string;
  data: T;
}

export interface OpenAIServiceSummary {
  items: OpenAIServiceItem[];
  activeIncidents: number;
  historyAvailableSince: string | null;
}

export interface OpenAIServiceComponent {
  id: string;
  name: string;
  showHistory: boolean;
  status: string;
}

interface OpenAIServiceGroup {
  id: string;
  name: string;
  showHistory: boolean;
  components: OpenAIServiceComponent[];
}

export type OpenAIServiceItem =
  | ({ kind: "group" } & OpenAIServiceGroup)
  | ({ kind: "component" } & OpenAIServiceComponent);

export interface OpenAIServiceHistory {
  componentImpacts: { componentId: string; startAt: string; endAt: string | null; status: string }[];
  componentUptimes: { componentId: string | null; groupId: string | null; availableSince: string | null; uptime: string | null }[];
}

export interface OpenAIIncident {
  id: string;
  name: string;
  status: string;
  updatedAt: string;
  updates: { id: string; body: string; createdAt: string }[];
}

export function readOpenAIServiceSummary(): Promise<ServiceStatusRead<OpenAIServiceSummary>> {
  return invoke("read_openai_service_summary");
}

export function readOpenAIServiceHistory(startAt: string, endAt: string): Promise<ServiceStatusRead<OpenAIServiceHistory>> {
  return invoke("read_openai_service_history", { startAt, endAt });
}

export function readOpenAIServiceIncidents(): Promise<ServiceStatusRead<OpenAIIncident[]>> {
  return invoke("read_openai_service_incidents");
}
