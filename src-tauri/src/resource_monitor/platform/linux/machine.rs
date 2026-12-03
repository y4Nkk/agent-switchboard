use super::Reader;
use crate::resource_monitor::observation::{CpuTicks, MachineObservation};
use std::fs;

impl Reader {
    pub fn machine(&self) -> MachineObservation {
        let memory = fs::read_to_string("/proc/meminfo").ok();
        let bytes = |label| {
            let line = memory.as_ref()?.lines().find_map(|line| line.strip_prefix(label))?;
            let mut fields = line.split_whitespace();
            let kib = fields.next()?.parse::<u64>().ok()?;
            if fields.next() != Some("kB") { return None; }
            kib.checked_mul(1024)
        };
        MachineObservation { total_memory_bytes: bytes("MemTotal:").filter(|value| *value > 0),
            available_memory_bytes: bytes("MemAvailable:"), cpu: cpu_ticks(), process_count: process_count() }
    }
}

fn cpu_ticks() -> Option<CpuTicks> {
    let stat = fs::read_to_string("/proc/stat").ok()?;
    let mut fields = stat.lines().next()?.split_whitespace();
    if fields.next() != Some("cpu") { return None; }
    // guest and guest_nice are already counted in user and nice.
    let counters: Vec<u64> = fields.take(8).map(str::parse).collect::<Result<_, _>>().ok()?;
    let idle = counters.get(3)?.checked_add(*counters.get(4)?)?;
    Some(CpuTicks { idle, total: counters.into_iter().try_fold(0u64, u64::checked_add)? })
}

fn process_count() -> Option<u32> {
    let mounts = fs::read_to_string("/proc/self/mountinfo").ok()?;
    let proc_mount = mounts.lines().find(|line| line.split_whitespace().nth(4) == Some("/proc"))?;
    let restricted = proc_mount.split([',', ' ']).any(|option| option.starts_with("hidepid=")
        && !matches!(option, "hidepid=0" | "hidepid=off"));
    if restricted || !super::namespace_issues().is_empty() { return None; }
    let mut count = 0u32;
    for entry in fs::read_dir("/proc").ok()? {
        if entry.ok()?.file_name().to_str()?.parse::<u32>().is_ok() { count = count.checked_add(1)?; }
    }
    (count > 0).then_some(count)
}
