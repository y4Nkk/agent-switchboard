use super::contracts::*;

#[derive(Default)]
pub(super) struct Accumulator {
    totals: Totals,
    speeds: Vec<f64>,
    first_tokens: Vec<f64>,
    first_contents: Vec<f64>,
    durations: Vec<f64>,
}

impl Accumulator {
    pub(super) fn add(&mut self, row: &RequestUsageRow) {
        self.totals.add(row);
        if row.outcome == RequestOutcome::Succeeded {
            self.speeds.extend(row.output_tokens_per_second);
            self.first_tokens.extend(row.first_token_ms);
            self.first_contents.extend(row.first_content_ms);
            self.durations.extend(row.duration_ms);
        }
    }

    pub(super) fn finish(mut self) -> RequestUsageMetrics {
        RequestUsageMetrics {
            success_ratio: self.totals.success_ratio(),
            totals: self.totals.finish(),
            output_rate_p50: percentile(&mut self.speeds, 0.5),
            output_rate_p10: percentile(&mut self.speeds, 0.1),
            speed_samples: self.speeds.len(),
            first_token_p50_ms: percentile(&mut self.first_tokens, 0.5),
            first_token_p95_ms: percentile(&mut self.first_tokens, 0.95),
            first_token_samples: self.first_tokens.len(),
            first_content_p50_ms: percentile(&mut self.first_contents, 0.5),
            first_content_samples: self.first_contents.len(),
            duration_p50_ms: percentile(&mut self.durations, 0.5),
            duration_p95_ms: percentile(&mut self.durations, 0.95),
            duration_samples: self.durations.len(),
        }
    }

}

const LATENCY_BOUNDS_MS: [u64; 6] = [250, 500, 1_000, 2_000, 5_000, 10_000];
type LatencyBins = [u64; LATENCY_BOUNDS_MS.len() + 1];

#[derive(Default)]
pub(super) struct ScopeAccumulator {
    totals: Totals,
    duration: LatencyBins,
    first_token: LatencyBins,
}

impl ScopeAccumulator {
    pub(super) fn add(&mut self, row: &RequestUsageRow) {
        self.totals.add(row);
        if row.outcome == RequestOutcome::Succeeded {
            count_latency(&mut self.duration, row.duration_ms);
            count_latency(&mut self.first_token, row.first_token_ms);
        }
    }

    pub(super) fn finish(self, scope: MeasurementScope) -> RequestUsageScopeTotals {
        RequestUsageScopeTotals {
            scope,
            totals: self.totals.finish(),
            duration_distribution: latency_distribution(self.duration),
            first_token_distribution: latency_distribution(self.first_token),
        }
    }
}

fn count_latency(bins: &mut LatencyBins, value: Option<f64>) {
    if let Some(value) = value {
        let bin = LATENCY_BOUNDS_MS.partition_point(|upper| value >= *upper as f64);
        bins[bin] += 1;
    }
}

fn latency_distribution(bins: LatencyBins) -> Vec<RequestUsageLatencyBin> {
    bins.into_iter().enumerate().map(|(index, count)|
        RequestUsageLatencyBin { upper_ms: LATENCY_BOUNDS_MS.get(index).copied(), count }).collect()
}

#[derive(Default)]
struct Totals {
    metrics: RequestUsageTotals,
    cache_read: u64,
    cache_input: u64,
    cost_micros: u64,
    token_sums: [u64; 5],
    token_samples: [u64; 5],
}

impl Totals {
    fn add(&mut self, row: &RequestUsageRow) {
        let m = &mut self.metrics;
        m.records += 1;
        match row.outcome {
            RequestOutcome::Succeeded => m.succeeded += 1,
            RequestOutcome::Unknown => m.unknown += 1,
            RequestOutcome::Failed => {
                m.failed += 1;
                match row.status {
                    Some(429) => m.rate_limited += 1,
                    Some(500..=599) => m.upstream_errors += 1,
                    None => m.unclassified_failures += 1,
                    _ => {}
                }
            }
        }
        if row.outcome == RequestOutcome::Succeeded {
            if let Some((input, read)) = row.input_tokens.zip(row.cache_read_tokens)
                .filter(|(input, read)| *input > 0 && read <= input) {
                self.cache_input = self.cache_input.saturating_add(input);
                self.cache_read = self.cache_read.saturating_add(read);
                m.cache_samples += 1;
            }
        }
        if let Some(attempts) = row.attempt_count {
            m.attempt_samples += 1;
            if attempts > 1 {
                m.retry_records += 1;
                m.retries += attempts - 1;
                m.recovered_records += u64::from(row.outcome == RequestOutcome::Succeeded);
            }
        }
        for (index, value) in [row.input_tokens, row.cache_read_tokens, row.cache_creation_tokens,
            row.output_tokens, row.reasoning_tokens].into_iter().enumerate() {
            if let Some(value) = value {
                self.token_sums[index] = self.token_sums[index].saturating_add(value);
                self.token_samples[index] += 1;
            }
        }
        if let Some(micros) = row.estimated_cost_usd.as_deref()
            .and_then(|cost| asb_core::contracts::decimal_micros(cost).ok()) {
            self.cost_micros = self.cost_micros.saturating_add(micros);
            m.cost_samples += 1;
        }
    }

    fn success_ratio(&self) -> Option<f64> {
        percentage(self.metrics.succeeded, self.metrics.succeeded + self.metrics.failed)
    }

    fn finish(mut self) -> RequestUsageTotals {
        self.metrics.cache_hit_rate = percentage(self.cache_read, self.cache_input);
        self.metrics.estimated_cost_usd = (self.metrics.cost_samples > 0).then(|| format!(
            "{}.{:06}", self.cost_micros / 1_000_000, self.cost_micros % 1_000_000,
        ));
        self.metrics.tokens = ["input", "cacheRead", "cacheCreation", "output", "reasoning"]
            .into_iter().enumerate().map(|(index, kind)| RequestUsageTokenTotal {
                kind,
                tokens: (self.token_samples[index] > 0).then_some(self.token_sums[index]),
                samples: self.token_samples[index],
            }).collect();
        self.metrics
    }
}

fn percentage(numerator: u64, denominator: u64) -> Option<f64> {
    (denominator > 0).then(|| numerator as f64 * 100.0 / denominator as f64)
}

fn percentile(values: &mut [f64], fraction: f64) -> Option<f64> {
    if values.is_empty() { return None; }
    let position = (values.len() - 1) as f64 * fraction;
    let lower = position.floor() as usize;
    let upper = position.ceil() as usize;
    let (_, value, greater) = values.select_nth_unstable_by(lower, f64::total_cmp);
    if lower == upper { return Some(*value); }
    let next = greater.iter().copied().min_by(f64::total_cmp).expect("upper percentile rank exists");
    Some(*value + (next - *value) * (position - lower as f64))
}
