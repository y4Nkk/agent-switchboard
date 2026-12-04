import { invoke } from "../client";
import type { AppKind } from "../shared";
import type { ResolvedLanguage } from "../../i18n/types";

export interface MaintenanceProvider {
  app: AppKind;
  profileId: string;
  name: string;
}

export type MaintenanceIssue =
  | "sourceUnlinked" | "updateUnchecked" | "registryMigration" | "deploymentMissing"
  | "deploymentChanged" | "deploymentUnreadable" | "deploymentPending" | "dependencyUnavailable";

export interface MaintenanceIssueGroup {
  issue: MaintenanceIssue;
  affected: number;
  previewable: number;
}

export interface MaintenanceAdvice {
  index: number;
  advice: string;
}

export function listMaintenanceProviders(): Promise<MaintenanceProvider[]> {
  return invoke("list_extension_maintenance_providers");
}

export function analyzeMaintenance(
  provider: MaintenanceProvider,
  language: ResolvedLanguage,
  groups: MaintenanceIssueGroup[],
): Promise<MaintenanceAdvice[]> {
  return invoke("analyze_extension_maintenance", {
    input: { app: provider.app, profileId: provider.profileId, language, groups },
  });
}
