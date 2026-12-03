use super::*;

fn row() -> RequestUsageRow {
    RequestUsageRow { id: "native-test-record".into(), app: AppKind::Claude,
        scope: MeasurementScope::Generation, at_ms: 1_700_000_000_000,
        time_source: crate::native_telemetry::NativeTimeSource::SpanEnd,
        event_name: "claude_code.llm_request".into(), event_kind: None, model: Some("test-model".into()),
        session_id: None, request_id: None, outcome: RequestOutcome::Succeeded,
        status: None, error_type: None, duration_ms: Some(1000.0), first_token_ms: Some(100.0), first_content_ms: Some(150.0),
        output_tokens_per_second: Some(10.0), input_tokens: Some(100), output_tokens: Some(10),
        cache_read_tokens: Some(10), cache_creation_tokens: None, reasoning_tokens: None,
        estimated_cost_usd: Some("0.000001".into()), attempt_count: None }
}

fn query() -> RequestUsageQuery {
    RequestUsageQuery { range: RequestUsageRange::All, app: None, model: None, page: 1, group_page: 1 }
}

#[test]
fn native_sample_percentiles_and_cache_weights_are_independent() {
    let mut acc = Accumulator::default();
    acc.add(&row());
    let mut second = row();
    second.output_tokens_per_second = Some(100.0);
    second.output_tokens = Some(100);
    second.first_token_ms = Some(900.0);
    second.input_tokens = Some(900);
    second.cache_read_tokens = Some(810);
    acc.add(&second);
    let mut failure = row();
    failure.outcome = RequestOutcome::Failed;
    failure.status = Some(429);
    failure.output_tokens_per_second = None;
    acc.add(&failure);
    let mut unknown = row();
    unknown.outcome = RequestOutcome::Unknown;
    unknown.output_tokens_per_second = None;
    acc.add(&unknown);
    let result = acc.finish();
    assert_eq!(result.totals.records, 4);
    assert_eq!(result.totals.unknown, 1);
    assert_eq!(result.speed_samples, 2);
    assert_eq!(result.output_rate_p50, Some(55.0));
    assert_eq!(result.output_rate_p10, Some(19.0));
    assert_eq!(result.first_token_p50_ms, Some(500.0));
    assert_eq!(result.totals.cache_hit_rate, Some(82.0));
    assert!((result.success_ratio.unwrap() - 200.0 / 3.0).abs() < 0.00001);
}

#[test]
fn missing_fields_do_not_create_zero_measurements() {
    let mut source = row();
    source.duration_ms = None;
    source.output_tokens_per_second = None;
    source.first_token_ms = None;
    source.first_content_ms = None;
    source.cache_read_tokens = None;
    source.estimated_cost_usd = None;
    let mut accumulator = Accumulator::default();
    accumulator.add(&source);
    let result = accumulator.finish();
    assert_eq!(result.speed_samples, 0);
    assert_eq!(result.duration_samples, 0);
    assert_eq!(result.first_token_samples, 0);
    assert_eq!(result.totals.cache_hit_rate, None);
    assert_eq!(result.totals.estimated_cost_usd, None);
    assert_eq!(result.totals.attempt_samples, 0);
}

#[test]
fn network_attempts_keep_operation_specific_percentiles_and_count_real_timings() {
    let mut projection = Projection::new(None);
    for (event, duration, at_ms) in [
        ("codex.api_request", 0.0, 60_000), ("codex.websocket_request", 250.0, 120_000),
    ] {
        let mut record = row();
        record.app = AppKind::Codex;
        record.scope = MeasurementScope::Transport;
        record.time_source = crate::native_telemetry::NativeTimeSource::Event;
        record.event_name = event.into();
        record.id = event.into();
        record.at_ms = at_ms;
        record.duration_ms = Some(duration);
        record.first_token_ms = None;
        record.first_content_ms = None;
        record.output_tokens_per_second = None;
        projection.add(record, None);
    }
    let mut operations = projection.operations.into_values();
    for duration in [0.0, 250.0] {
        let metrics = operations.next().unwrap().finish();
        assert_eq!(metrics.success_ratio, Some(100.0));
        assert_eq!(metrics.duration_p50_ms, Some(duration));
    }
    assert!(operations.next().is_none());
    let scope = MeasurementScope::Transport;
    let transport = projection.scopes.remove(&scope).unwrap().finish(scope);
    assert_eq!(transport.duration_distribution[0].upper_ms, Some(250));
    assert_eq!(transport.duration_distribution[0].count, 1);
    assert_eq!(transport.duration_distribution[1].count, 1);
    assert_eq!(transport.duration_distribution.iter().map(|bin| bin.count).sum::<u64>(), 2);
    assert!(transport.first_token_distribution.iter().all(|bin| bin.count == 0));
}

#[test]
fn pagination_does_not_change_aggregation_and_groups_keep_native_operation() {
    let mut projection = Projection::new(None);
    for index in 0..32 {
        let mut record = row();
        record.id = format!("record-{index}");
        record.at_ms -= index;
        projection.add(record, None);
    }
    assert_eq!(projection.ids.len(), 32);
    assert_eq!(projection.groups.len(), 1);
    let scope = MeasurementScope::Generation;
    assert_eq!(projection.scopes.remove(&scope).unwrap().finish(scope).totals.records, 32);
}

#[test]
fn obsolete_gateway_query_contract_is_rejected() {
    let previous = serde_json::json!({"range":"all", "app":null, "scope":"generation", "profileId":null,
        "model":null, "page":1, "groupPage":1});
    assert!(serde_json::from_value::<RequestUsageQuery>(previous).is_err());
    assert!(serde_json::from_value::<RequestUsageQuery>(serde_json::json!({
        "range":"all", "app":null, "scope":"generation", "model":null, "page":1, "groupPage":1
    })).is_err());
    assert!(serde_json::from_value::<RequestUsageRead>(serde_json::json!({
        "range":"all", "app":null, "scope":"generation", "model":null, "page":1, "groupPage":1
    })).is_err());
    let mut current = query();
    current.page = 0;
    assert!(current.validate().is_err());
    current.page = 1;
    current.model = Some(" ".into());
    assert!(current.validate().is_err());
}
