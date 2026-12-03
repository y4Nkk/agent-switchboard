//! Bounded projections of native OTel facts, independent of gateway billing and session consumption.
mod aggregate;
mod contracts;
pub(crate) use contracts::*;
use aggregate::{Accumulator, ScopeAccumulator};
use asb_core::contracts::AppKind;
use std::{collections::BTreeMap, path::Path, sync::{Arc, Mutex}};

const PAGE_SIZE: usize = 25;
const GROUP_PAGE_SIZE: usize = 20;
const SCOPES: [MeasurementScope; 2] = [MeasurementScope::Generation, MeasurementScope::Transport];

#[derive(Clone, Default)]
pub(crate) struct RequestUsageReader {
    current: Arc<Mutex<Option<Arc<Snapshot>>>>,
}

impl RequestUsageReader {
    pub(crate) fn read(&self, root: &Path, request: RequestUsageRead) -> Result<RequestUsageResult, String> {
        match request {
            RequestUsageRead::Refresh { query } => {
                let snapshot = Arc::new(build(root, &query)?);
                let report = snapshot.report(root, query.page, query.group_page)?;
                *self.current.lock().map_err(|_| "请求性能读取状态不可用")? = Some(snapshot);
                Ok(RequestUsageResult::Report(report))
            }
            RequestUsageRead::Page { snapshot_id, page, group_page } => {
                validate_pages(page, group_page)?;
                let snapshot = self.current.lock().map_err(|_| "请求性能读取状态不可用")?
                    .as_ref().filter(|snapshot| snapshot.id == snapshot_id).cloned()
                    .ok_or("请求性能快照已更新，请刷新报告")?;
                snapshot.pages(root, page, group_page).map(RequestUsageResult::Page)
            }
        }
    }
}

struct Snapshot {
    id: String,
    generated_at_ms: u64,
    operations: Vec<RequestUsageOperation>,
    scopes: Vec<RequestUsageScopeTotals>,
    sources: Vec<RequestUsageSource>,
    groups: Vec<RequestUsageGroup>,
    ids: Vec<String>,
}

impl Snapshot {
    fn report(&self, root: &Path, page: usize, group_page: usize) -> Result<RequestUsageReport, String> {
        Ok(RequestUsageReport { snapshot_id: self.id.clone(), generated_at_ms: self.generated_at_ms,
            operations: self.operations.clone(), scopes: self.scopes.clone(), sources: self.sources.clone(),
            pages: self.pages(root, page, group_page)? })
    }

    fn pages(&self, root: &Path, page: usize, group_page: usize) -> Result<RequestUsagePages, String> {
        let page = page.min(self.ids.len().saturating_sub(1) / PAGE_SIZE + 1);
        let offset = (page - 1) * PAGE_SIZE;
        let rows = crate::native_telemetry::store::read_rows(root,
            &self.ids[offset..(offset + PAGE_SIZE).min(self.ids.len())])?;
        let group_page = group_page.min(self.groups.len().saturating_sub(1) / GROUP_PAGE_SIZE + 1);
        let offset = (group_page - 1) * GROUP_PAGE_SIZE;
        Ok(RequestUsagePages {
            groups: self.groups[offset..(offset + GROUP_PAGE_SIZE).min(self.groups.len())].to_vec(),
            total_groups: self.groups.len(), group_page, group_page_size: GROUP_PAGE_SIZE,
            rows, total_records: self.ids.len(), page, page_size: PAGE_SIZE })
    }
}

type OperationKey = (MeasurementScope, AppKind, String);

struct Projection {
    operations: BTreeMap<OperationKey, Accumulator>,
    groups: BTreeMap<(OperationKey, Option<String>), Accumulator>,
    scopes: BTreeMap<MeasurementScope, ScopeAccumulator>,
    sources: Vec<RequestUsageSource>,
    ids: Vec<(u64, String)>,
}

impl Projection {
    fn new(app: Option<AppKind>) -> Self {
        let sources = [AppKind::Codex, AppKind::Claude].into_iter()
            .filter(|item| app.is_none_or(|app| app == *item))
            .flat_map(|app| SCOPES.map(|scope| RequestUsageSource {
                app, scope, verified_records: 0,
            })).collect();
        Self { operations: BTreeMap::new(), groups: BTreeMap::new(), scopes: BTreeMap::new(), sources,
            ids: Vec::new() }
    }

    fn add(&mut self, row: RequestUsageRow, model: Option<&str>) {
        if let Some(source) = self.sources.iter_mut().find(|source|
            source.app == row.app && source.scope == row.scope) {
            source.verified_records += 1;
        }
        if model.is_some_and(|model| row.model.as_ref().is_none_or(|value|
            !value.to_lowercase().contains(model))) { return; }
        self.scopes.entry(row.scope).or_default().add(&row);
        let key = (row.scope, row.app, row.event_name.clone());
        self.operations.entry(key.clone()).or_default().add(&row);
        self.groups.entry((key, row.model.clone())).or_default().add(&row);
        self.ids.push((row.at_ms, row.id));
    }
}

fn build(root: &Path, query: &RequestUsageQuery) -> Result<Snapshot, String> {
    query.validate()?;
    let now = chrono::Utc::now().timestamp_millis().max(0) as u64;
    let start = query.range.milliseconds().map(|span| now.saturating_sub(span)).unwrap_or(0);
    let model = query.model.as_ref().map(|value| value.trim().to_lowercase());
    let mut result = Projection::new(query.app);
    crate::native_telemetry::store::visit(root, query.app, start, now,
        |row| result.add(row, model.as_deref()))?;
    let mut groups: Vec<_> = result.groups.into_iter().map(|(((scope, app, event_name), model), accumulator)|
        RequestUsageGroup { app, scope, model, event_name, metrics: accumulator.finish() }).collect();
    groups.sort_by(|a, b| b.metrics.totals.records.cmp(&a.metrics.totals.records)
        .then(a.model.cmp(&b.model)).then(a.event_name.cmp(&b.event_name))
        .then_with(|| (a.app == AppKind::Codex).cmp(&(b.app == AppKind::Codex))));
    let operations = result.operations.into_iter().map(|((scope, app, event_name), operation)|
        RequestUsageOperation { app, scope, event_name, metrics: operation.finish() }).collect();
    let scopes = SCOPES.into_iter().map(|scope|
        result.scopes.remove(&scope).unwrap_or_default().finish(scope)).collect();
    result.ids.sort_unstable_by(|a, b| b.cmp(a));
    Ok(Snapshot { id: uuid::Uuid::new_v4().to_string(), generated_at_ms: now,
        operations, scopes, sources: result.sources, groups, ids: result.ids.into_iter().map(|(_, id)| id).collect() })
}

#[cfg(test)]
mod tests;
