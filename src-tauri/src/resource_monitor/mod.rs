mod discovery;
mod executables;
pub(crate) mod client_processes;
mod observation;
mod ownership;
mod platform;
pub(crate) mod resume_terminals;
mod sampling;
pub(crate) mod types;
mod webview;

use sampling::{Sampler, Snapshot};
use std::{sync::{Arc, Mutex}, time::Duration};
use tauri::AppHandle;
use tokio::sync::watch;
use types::{ReadRequest, ResourceRead, SAMPLE_INTERVAL_MS};

type SampleResult = Result<Arc<Snapshot>, String>;
type Flight = watch::Receiver<Option<SampleResult>>;

struct InFlight { receiver: Flight, reset_interval: bool }

#[derive(Default)]
struct State {
    cached: Option<Arc<Snapshot>>,
    sampler: Sampler,
    flight: Option<InFlight>,
    sequence: u64,
}

#[derive(Clone, Default)]
pub struct ResourceMonitor { state: Arc<Mutex<State>> }

enum ReadAction {
    Cached(Arc<Snapshot>),
    Waiting(Flight),
    Start { receiver: Flight, sender: watch::Sender<Option<SampleResult>>, sampler: Sampler, id: u64 },
}

impl ResourceMonitor {
    pub async fn read(&self, app: AppHandle, request: ReadRequest) -> Result<ResourceRead, String> {
        if request.details.as_ref().is_some_and(|detail| detail.page == 0) {
            return Err("进程明细页码必须从 1 开始".into());
        }
        let receiver = match self.begin(request.reset_interval)? {
            ReadAction::Cached(snapshot) => return Ok(snapshot.read(request.details.as_ref())),
            ReadAction::Waiting(receiver) => receiver,
            ReadAction::Start { receiver, sender, sampler, id } => {
                let owner = self.clone();
                tauri::async_runtime::spawn(async move { owner.collect(app, sampler, sender, id).await; });
                receiver
            }
        };
        let snapshot = tokio::time::timeout(Duration::from_secs(6), wait(receiver)).await
            .map_err(|_| "资源采样尚未完成，当前采样仍在继续，请稍后重试".to_string())??;
        Ok(snapshot.read(request.details.as_ref()))
    }

    fn begin(&self, reset: bool) -> Result<ReadAction, String> {
        let mut state = self.state.lock().map_err(|_| "资源采样状态锁不可用")?;
        if let Some(flight) = &mut state.flight {
            flight.reset_interval |= reset;
            return Ok(ReadAction::Waiting(flight.receiver.clone()));
        }
        if !reset {
            if let Some(snapshot) = &state.cached {
                if snapshot.at.elapsed() < Duration::from_millis(SAMPLE_INTERVAL_MS) {
                    return Ok(ReadAction::Cached(snapshot.clone()));
                }
            }
        }
        let (sender, receiver) = watch::channel(None);
        state.sequence = state.sequence.checked_add(1).ok_or("资源样本序号已耗尽")?;
        state.flight = Some(InFlight { receiver: receiver.clone(), reset_interval: reset });
        Ok(ReadAction::Start { receiver, sender, sampler: std::mem::take(&mut state.sampler), id: state.sequence })
    }

    async fn collect(&self, app: AppHandle, sampler: Sampler,
        sender: watch::Sender<Option<SampleResult>>, id: u64) {
        let interface = webview::collect(&app).await;
        let monitor = self.clone();
        let task = tauri::async_runtime::spawn_blocking(move || {
            let collection = discovery::collect(interface, &sampler.previous);
            monitor.finish(sampler, collection, id)
        }).await;
        let result = task.unwrap_or_else(|error| self.finish(Sampler::default(), Err(format!("资源采样任务未完成：{error}")), id));
        let _ = sender.send(Some(result));
    }

    fn finish(&self, mut sampler: Sampler, collection: Result<observation::Collection, String>, id: u64) -> SampleResult {
        let mut state = self.state.lock().map_err(|_| "资源采样状态锁不可用")?;
        let flight = state.flight.take().ok_or("资源采样请求已结束")?;
        let result = collection.map(|collection| {
            let snapshot = Arc::new(sampler.sample(collection, flight.reset_interval, id));
            state.cached = Some(snapshot.clone());
            snapshot
        });
        state.sampler = sampler;
        result
    }
}

async fn wait(mut receiver: Flight) -> SampleResult {
    loop {
        let result = receiver.borrow_and_update().clone();
        if let Some(result) = result { return result; }
        receiver.changed().await.map_err(|_| "资源采样结果通道已关闭".to_string())?;
    }
}

#[cfg(test)]
mod tests;
#[cfg(test)]
mod process_tree_tests;
