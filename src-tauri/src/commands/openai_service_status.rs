use super::error::{blocking, CommandError};
use chrono::{DateTime, SecondsFormat, TimeDelta, Utc};
use serde::{
    de::{DeserializeOwned, IgnoredAny},
    Deserialize, Serialize,
};
use std::collections::HashMap;

const SUMMARY_URL: &str = "https://status.openai.com/proxy/status.openai.com";
const HISTORY_URL: &str = "https://status.openai.com/proxy/status.openai.com/component_impacts";
const INCIDENTS_URL: &str = "https://status.openai.com/api/v2/incidents.json";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StatusRead<T> {
    checked_at: String,
    data: T,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServiceSummary {
    items: Vec<ServiceItem>,
    active_incidents: usize,
    history_available_since: Option<String>,
}

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum ServiceItem {
    Group(ServiceGroup),
    Component(ServiceComponent),
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ServiceGroup {
    id: String,
    name: String,
    show_history: bool,
    components: Vec<ServiceComponent>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ServiceComponent {
    id: String,
    name: String,
    show_history: bool,
    status: String,
}

#[derive(Deserialize)]
struct SummaryResponse {
    summary: PublishedSummary,
}

#[derive(Deserialize)]
struct PublishedSummary {
    affected_components: Vec<AffectedComponent>,
    ongoing_incidents: Vec<IgnoredAny>,
    data_available_since: Option<String>,
    structure: PublishedStructure,
}

#[derive(Deserialize)]
struct AffectedComponent {
    component_id: String,
    current_status: Option<String>,
    status: String,
}

#[derive(Deserialize)]
struct PublishedStructure {
    items: Vec<PublishedItem>,
}

#[derive(Deserialize)]
struct PublishedItem {
    group: Option<PublishedGroup>,
    component: Option<PublishedComponent>,
}

#[derive(Deserialize)]
struct PublishedGroup {
    id: String,
    name: String,
    hidden: bool,
    display_aggregated_uptime: bool,
    components: Vec<PublishedComponent>,
}

#[derive(Deserialize)]
struct PublishedComponent {
    component_id: String,
    name: String,
    hidden: bool,
    display_uptime: bool,
}

impl PublishedSummary {
    fn into_summary(self) -> ServiceSummary {
        let statuses: HashMap<_, _> = self.affected_components.into_iter()
            .map(|component| {
                (component.component_id, component.current_status.unwrap_or(component.status))
            })
            .collect();
        let items = self.structure.items.into_iter().filter_map(|item| {
            if let Some(group) = item.group {
                if group.hidden {
                    return None;
                }
                let components = group.components.into_iter()
                    .filter_map(|component| component.visible(&statuses))
                    .collect::<Vec<_>>();
                return (!components.is_empty()).then_some(ServiceItem::Group(ServiceGroup {
                    id: group.id,
                    name: group.name,
                    show_history: group.display_aggregated_uptime,
                    components,
                }));
            }
            item.component.and_then(|component| component.visible(&statuses)).map(ServiceItem::Component)
        }).collect();
        ServiceSummary {
            items,
            active_incidents: self.ongoing_incidents.len(),
            history_available_since: self.data_available_since,
        }
    }
}

impl PublishedComponent {
    fn visible(self, statuses: &HashMap<String, String>) -> Option<ServiceComponent> {
        if self.hidden {
            return None;
        }
        let status = statuses.get(&self.component_id).cloned().unwrap_or_else(|| "operational".into());
        Some(ServiceComponent {
            id: self.component_id,
            name: self.name,
            show_history: self.display_uptime,
            status,
        })
    }
}

#[derive(Deserialize, Serialize)]
pub struct ServiceHistory {
    #[serde(rename(serialize = "componentImpacts"))]
    component_impacts: Vec<ComponentImpact>,
    #[serde(rename(serialize = "componentUptimes"))]
    component_uptimes: Vec<ComponentUptime>,
}

#[derive(Deserialize, Serialize)]
struct ComponentImpact {
    #[serde(rename(serialize = "componentId"))]
    component_id: String,
    #[serde(rename(serialize = "startAt"))]
    start_at: String,
    #[serde(rename(serialize = "endAt"))]
    end_at: Option<String>,
    status: String,
}

#[derive(Deserialize, Serialize)]
struct ComponentUptime {
    #[serde(rename(serialize = "componentId"))]
    component_id: Option<String>,
    #[serde(rename(deserialize = "status_page_component_group_id", serialize = "groupId"))]
    group_id: Option<String>,
    #[serde(rename(deserialize = "data_available_since", serialize = "availableSince"))]
    available_since: Option<String>,
    uptime: Option<String>,
}

impl ServiceHistory {
    fn validate(&self) -> Result<(), &'static str> {
        for impact in &self.component_impacts {
            let starts = DateTime::parse_from_rfc3339(&impact.start_at)
                .map_err(|_| "Invalid component impact start time")?;
            if let Some(value) = &impact.end_at {
                let ends = DateTime::parse_from_rfc3339(value)
                    .map_err(|_| "Invalid component impact end time")?;
                if ends < starts {
                    return Err("Component impact ends before it starts");
                }
            }
        }
        for uptime in &self.component_uptimes {
            if let Some(value) = &uptime.available_since {
                DateTime::parse_from_rfc3339(value).map_err(|_| "Invalid uptime coverage start time")?;
            }
            if let Some(value) = &uptime.uptime {
                let percent = value.parse::<f64>().map_err(|_| "Invalid uptime percentage")?;
                if !(0.0..=100.0).contains(&percent) {
                    return Err("Uptime percentage lies outside 0–100");
                }
            }
        }
        Ok(())
    }
}

#[derive(Deserialize)]
struct IncidentList {
    incidents: Vec<Incident>,
}

#[derive(Deserialize, Serialize)]
pub struct Incident {
    id: String,
    name: String,
    status: String,
    #[serde(rename(serialize = "updatedAt"))]
    updated_at: String,
    #[serde(rename(deserialize = "incident_updates"))]
    updates: Vec<IncidentUpdate>,
}

#[derive(Deserialize, Serialize)]
struct IncidentUpdate {
    id: String,
    body: String,
    #[serde(rename(serialize = "createdAt"))]
    created_at: String,
}

fn read_error(url: &str, detail: impl std::fmt::Display) -> CommandError {
    CommandError::localized(
        "openai-service-status-unavailable",
        "usage.serviceStatus.readFailed",
        format!("{url} — {detail}"),
        serde_json::json!({ "detail": detail.to_string() }),
    )
}

fn read_json<T: DeserializeOwned>(url: &str) -> Result<T, CommandError> {
    let (status, body) = crate::probe::http_get(url, "Accept: application/json")
        .map_err(|error| read_error(url, error))?;
    if !(200..300).contains(&status) {
        return Err(read_error(url, format_args!("HTTP {status}")));
    }
    serde_json::from_str(&body).map_err(|error| read_error(url, error))
}

fn history_url(start_at: &str, end_at: &str) -> Result<reqwest::Url, CommandError> {
    let invalid_range = || CommandError::keyed(
        "openai-service-history-range-invalid",
        "usage.serviceStatus.invalidRange",
        "OpenAI status history requires an ordered RFC 3339 range of at most 91 days",
    );
    let start = DateTime::parse_from_rfc3339(start_at).map_err(|_| invalid_range())?;
    let end = DateTime::parse_from_rfc3339(end_at).map_err(|_| invalid_range())?;
    if end <= start || end - start > TimeDelta::days(91) {
        return Err(invalid_range());
    }
    let mut url = reqwest::Url::parse(HISTORY_URL).expect("valid fixed OpenAI history URL");
    url.query_pairs_mut()
        .append_pair("start_at", &start.with_timezone(&Utc).to_rfc3339_opts(SecondsFormat::Millis, true))
        .append_pair("end_at", &end.with_timezone(&Utc).to_rfc3339_opts(SecondsFormat::Millis, true));
    Ok(url)
}

fn checked<T>(data: T) -> StatusRead<T> {
    StatusRead {
        checked_at: chrono::Utc::now().to_rfc3339(),
        data,
    }
}

#[tauri::command]
pub async fn read_openai_service_summary() -> Result<StatusRead<ServiceSummary>, CommandError> {
    blocking(|| {
        let response: SummaryResponse = read_json(SUMMARY_URL)?;
        Ok(checked(response.summary.into_summary()))
    }).await
}

#[tauri::command]
pub async fn read_openai_service_history(
    start_at: String,
    end_at: String,
) -> Result<StatusRead<ServiceHistory>, CommandError> {
    let url = history_url(&start_at, &end_at)?;
    blocking(move || {
        let history: ServiceHistory = read_json(url.as_str())?;
        history.validate().map_err(|error| read_error(url.as_str(), error))?;
        Ok(checked(history))
    }).await
}

#[tauri::command]
pub async fn read_openai_service_incidents() -> Result<StatusRead<Vec<Incident>>, CommandError> {
    blocking(|| {
        let list: IncidentList = read_json(INCIDENTS_URL)?;
        Ok(checked(list.incidents))
    })
    .await
}
