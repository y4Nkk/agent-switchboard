use asb_core::contracts::AppKind;
use serde::{Deserialize, Serialize};
pub(crate) use crate::native_telemetry::{MeasurementScope, RequestOutcome, RequestUsageRow};

#[derive(Debug, Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum RequestUsageRange { Last15Minutes, LastHour, Last24Hours, Last7Days, Last30Days, All }

impl RequestUsageRange {
    pub(super) fn milliseconds(self) -> Option<u64> {
        let minutes = match self {
            Self::Last15Minutes => 15, Self::LastHour => 60, Self::Last24Hours => 1440,
            Self::Last7Days => 10080, Self::Last30Days => 43200, Self::All => return None,
        };
        Some(minutes * 60_000)
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct RequestUsageQuery {
    pub range: RequestUsageRange,
    pub app: Option<AppKind>,
    pub model: Option<String>,
    pub page: usize,
    pub group_page: usize,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase", deny_unknown_fields)]
pub(crate) enum RequestUsageRead {
    Refresh { query: RequestUsageQuery },
    Page { snapshot_id: String, page: usize, group_page: usize },
}

impl RequestUsageQuery {
    pub(super) fn validate(&self) -> Result<(), String> {
        validate_pages(self.page, self.group_page)?;
        if self.model.as_ref().is_some_and(|text| text.trim().is_empty() || text.len() > 2048
            || text.chars().any(char::is_control)) { return Err("请求性能筛选值无效".into()); }
        Ok(())
    }
}

pub(super) fn validate_pages(page: usize, group_page: usize) -> Result<(), String> {
    if [page, group_page].into_iter().all(|page| (1..=1_000_000).contains(&page)) {
        Ok(())
    } else {
        Err("请求性能页码无效".into())
    }
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RequestUsageTotals {
    pub records: u64,
    pub succeeded: u64,
    pub failed: u64,
    pub unknown: u64,
    pub cache_hit_rate: Option<f64>,
    pub cache_samples: u64,
    pub retry_records: u64,
    pub retries: u64,
    pub attempt_samples: u64,
    pub recovered_records: u64,
    pub rate_limited: u64,
    pub upstream_errors: u64,
    pub unclassified_failures: u64,
    pub estimated_cost_usd: Option<String>,
    pub cost_samples: u64,
    pub tokens: Vec<RequestUsageTokenTotal>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RequestUsageMetrics {
    #[serde(flatten)]
    pub totals: RequestUsageTotals,
    pub success_ratio: Option<f64>,
    pub output_rate_p50: Option<f64>,
    pub output_rate_p10: Option<f64>,
    pub speed_samples: usize,
    pub first_token_p50_ms: Option<f64>,
    pub first_token_p95_ms: Option<f64>,
    pub first_token_samples: usize,
    pub first_content_p50_ms: Option<f64>,
    pub first_content_samples: usize,
    pub duration_p50_ms: Option<f64>,
    pub duration_p95_ms: Option<f64>,
    pub duration_samples: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RequestUsageTokenTotal {
    pub kind: &'static str,
    pub tokens: Option<u64>,
    pub samples: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RequestUsageGroup {
    pub app: AppKind,
    pub scope: MeasurementScope,
    pub model: Option<String>,
    pub event_name: String,
    pub metrics: RequestUsageMetrics,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RequestUsageOperation {
    pub app: AppKind,
    pub scope: MeasurementScope,
    pub event_name: String,
    pub metrics: RequestUsageMetrics,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RequestUsageScopeTotals {
    pub scope: MeasurementScope,
    #[serde(flatten)]
    pub totals: RequestUsageTotals,
    pub duration_distribution: Vec<RequestUsageLatencyBin>,
    pub first_token_distribution: Vec<RequestUsageLatencyBin>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RequestUsageLatencyBin {
    pub upper_ms: Option<u64>,
    pub count: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RequestUsageSource {
    pub app: AppKind,
    pub scope: MeasurementScope,
    pub verified_records: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RequestUsageReport {
    pub snapshot_id: String,
    pub generated_at_ms: u64,
    pub operations: Vec<RequestUsageOperation>,
    pub scopes: Vec<RequestUsageScopeTotals>,
    pub sources: Vec<RequestUsageSource>,
    #[serde(flatten)]
    pub pages: RequestUsagePages,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RequestUsagePages {
    pub groups: Vec<RequestUsageGroup>,
    pub total_groups: usize,
    pub group_page: usize,
    pub group_page_size: usize,
    pub rows: Vec<RequestUsageRow>,
    pub total_records: usize,
    pub page: usize,
    pub page_size: usize,
}

#[derive(Serialize)]
#[serde(untagged)]
pub(crate) enum RequestUsageResult {
    Report(RequestUsageReport),
    Page(RequestUsagePages),
}
