use std::collections::BTreeSet;

use asb_core::contracts::{AppKind, RouteMode};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::commands::{
    error::{state, store_error, CommandError},
    status::config_status_report,
    ConfigWriteGate,
};
use crate::gateway::GatewayController;
use crate::local_state::LocalState;
use crate::provider_request::{ProviderRequestOutcome, SavedCompletion};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MaintenanceProvider {
    app: AppKind,
    profile_id: String,
    name: String,
}

fn active_providers(
    local: &LocalState,
    gateway: &GatewayController,
) -> Result<Vec<MaintenanceProvider>, CommandError> {
    let statuses = config_status_report(local, gateway)?;
    let providers = local.configuration().list_providers().map_err(store_error)?;
    Ok(statuses.into_iter().filter_map(|status| {
        if status.recovery_issue.is_some() {
            return None;
        }
        let id = status.active_profile_id?;
        let profile = providers.iter().map(|record| &record.profile).find(|profile| {
            profile.id == id && profile.app == status.app && profile.route_mode == RouteMode::Custom
                && profile.connection.claude_native.is_none()
                && profile.model.as_ref().is_some_and(|model| !model.trim().is_empty())
        })?;
        Some(MaintenanceProvider { app: status.app, profile_id: id, name: profile.name.clone() })
    }).collect())
}

#[tauri::command]
pub(crate) async fn list_extension_maintenance_providers(
    app: AppHandle,
) -> Result<Vec<MaintenanceProvider>, CommandError> {
    let local = state(&app)?;
    let gateway = app.state::<GatewayController>().inner().clone();
    let gate = app.state::<ConfigWriteGate>().inner().clone();
    gate.run(move || active_providers(&local, &gateway)).await
}

#[derive(Clone, Copy, Deserialize, Serialize, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "camelCase")]
enum MaintenanceIssue {
    SourceUnlinked,
    UpdateUnchecked,
    RegistryMigration,
    DeploymentMissing,
    DeploymentChanged,
    DeploymentUnreadable,
    DeploymentPending,
    DependencyUnavailable,
}

#[derive(Deserialize, Serialize)]
enum Language {
    #[serde(rename = "zh-CN")]
    SimplifiedChinese,
    #[serde(rename = "en-US")]
    English,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct MaintenanceIssueGroup {
    issue: MaintenanceIssue,
    affected: u32,
    previewable: u32,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct MaintenanceAnalysisInput {
    app: AppKind,
    profile_id: String,
    language: Language,
    groups: Vec<MaintenanceIssueGroup>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct MaintenanceAdvice {
    index: usize,
    advice: String,
}

#[tauri::command]
pub(crate) async fn analyze_extension_maintenance(
    app: AppHandle,
    input: MaintenanceAnalysisInput,
) -> Result<Vec<MaintenanceAdvice>, CommandError> {
    let prompt = analysis_prompt(&input)?;
    let count = input.groups.len();
    let local = state(&app)?;
    let gateway = app.state::<GatewayController>().inner().clone();
    let gate = app.state::<ConfigWriteGate>().inner().clone();
    let completion = gate.run(move || {
        let active = active_providers(&local, &gateway)?;
        if !active.iter().any(|entry| entry.app == input.app && entry.profile_id == input.profile_id) {
            return Err(CommandError::keyed(
                "extension-maintenance-provider-changed",
                "extensions.maintenance.providerChanged",
                "供应商已切换或不可用，请刷新启用供应商后再分析",
            ));
        }
        SavedCompletion::prepare(&local.configuration(), &input.profile_id)
    }).await?;
    let result = completion.send(&prompt).await?;
    if result.outcome != ProviderRequestOutcome::Success {
        return Err(CommandError::new(
            "extension-maintenance-request-failed",
            result.error.unwrap_or_else(|| "模型请求未完成".into()),
        ));
    }
    parse_advice(result.reply.as_deref().unwrap_or_default(), count)
}

fn analysis_prompt(input: &MaintenanceAnalysisInput) -> Result<String, CommandError> {
    let mut seen = BTreeSet::new();
    if input.groups.is_empty() || input.groups.len() > 8 || input.groups.iter().any(|group| {
        group.affected == 0 || group.previewable > group.affected || !seen.insert(group.issue)
        || (group.previewable > 0 && !matches!(group.issue, MaintenanceIssue::DeploymentMissing | MaintenanceIssue::DeploymentPending))
    })
    {
        return Err(CommandError::keyed(
            "extension-maintenance-invalid-input",
            "extensions.maintenance.invalidInput",
            "本次分析缺少有效检查结果，请重新检查",
        ));
    }
    let facts = serde_json::json!({ "language": input.language, "groups": input.groups });
    Ok(format!("{}\n{facts}", include_str!("maintenance-prompt.txt")))
}

fn parse_advice(body: &str, count: usize) -> Result<Vec<MaintenanceAdvice>, CommandError> {
    let invalid = || CommandError::keyed(
        "extension-maintenance-invalid-response",
        "extensions.maintenance.invalidResponse",
        "模型返回的分析格式无效，可重试分析",
    );
    let body = body.trim();
    let body = body.strip_prefix("```json").or_else(|| body.strip_prefix("```"))
        .and_then(|inner| inner.strip_suffix("```")).unwrap_or(body).trim();
    let mut items: Vec<MaintenanceAdvice> = serde_json::from_str(body).map_err(|_| invalid())?;
    if items.len() != count {
        return Err(invalid());
    }
    let mut seen = BTreeSet::new();
    for item in &mut items {
        if item.index >= count || !seen.insert(item.index) || item.advice.trim().is_empty() || item.advice.chars().count() > 200
            || item.advice.chars().any(char::is_control)
        {
            return Err(invalid());
        }
        item.advice = asb_core::adapter::scrub_message(item.advice.trim().to_owned());
    }
    Ok(items)
}
