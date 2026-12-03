use super::{filetime, Reader};
use crate::resource_monitor::observation::{CpuTicks, MachineObservation};
use windows_sys::Win32::{Foundation::FILETIME, System::Threading::{GetActiveProcessorGroupCount, GetSystemTimes}};
use windows_sys::Win32::System::ProcessStatus::{K32GetPerformanceInfo, PERFORMANCE_INFORMATION};

impl Reader {
    pub fn machine(&self) -> MachineObservation {
        let mut snapshot = MachineObservation { cpu: cpu_ticks(), ..Default::default() };
        let size = std::mem::size_of::<PERFORMANCE_INFORMATION>() as u32;
        let mut info = PERFORMANCE_INFORMATION { cb: size, ..Default::default() };
        if unsafe { K32GetPerformanceInfo(&mut info, size) } != 0 && info.PageSize > 0 {
            let pages = info.PageSize as u64;
            snapshot.total_memory_bytes = (info.PhysicalTotal as u64).checked_mul(pages).filter(|total| *total > 0);
            snapshot.available_memory_bytes = (info.PhysicalAvailable as u64).checked_mul(pages);
            snapshot.process_count = Some(info.ProcessCount).filter(|count| *count > 0);
        }
        snapshot
    }
}

fn cpu_ticks() -> Option<CpuTicks> {
    // GetSystemTimes only covers the calling thread's primary processor group.
    if unsafe { GetActiveProcessorGroupCount() } > 1 { return super::memory::system_cpu_ticks(); }
    let mut idle = FILETIME::default();
    let mut kernel = FILETIME::default();
    let mut user = FILETIME::default();
    if unsafe { GetSystemTimes(&mut idle, &mut kernel, &mut user) } == 0 { return None; }
    Some(CpuTicks { idle: filetime(idle), total: filetime(kernel).checked_add(filetime(user))? })
}
