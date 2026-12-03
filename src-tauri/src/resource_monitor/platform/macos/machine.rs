use super::{list_pids, Reader, PROC_ALL_PIDS};
use crate::resource_monitor::observation::{CpuTicks, MachineObservation};
use std::mem::{size_of, MaybeUninit};

unsafe extern "C" {
    fn mach_port_deallocate(task: libc::mach_port_t, name: libc::mach_port_t) -> libc::kern_return_t;
}

impl Reader {
    pub fn machine(&self) -> MachineObservation {
        let host = unsafe { libc::mach_host_self() };
        let cpu = host_cpu(host);
        let available_memory_bytes = available_memory(host);
        unsafe { mach_port_deallocate(libc::mach_task_self(), host); }
        let mut total = 0u64;
        let mut size = size_of::<u64>();
        let ok = unsafe { libc::sysctlbyname(c"hw.memsize".as_ptr(), (&raw mut total).cast(), &mut size,
            std::ptr::null_mut(), 0) };
        let process_count = list_pids(PROC_ALL_PIDS, 0).ok().filter(|(_, truncated)| !truncated)
            .and_then(|(pids, _)| u32::try_from(pids.iter().filter(|pid| **pid > 0).count()).ok()).filter(|count| *count > 0);
        MachineObservation { total_memory_bytes: (ok == 0 && size == size_of::<u64>() && total > 0).then_some(total),
            available_memory_bytes, process_count, cpu }
    }
}

fn host_cpu(host: libc::host_t) -> Option<CpuTicks> {
    let mut info = MaybeUninit::<libc::host_cpu_load_info>::zeroed();
    let mut size = libc::HOST_CPU_LOAD_INFO_COUNT;
    if unsafe { libc::host_statistics(host, libc::HOST_CPU_LOAD_INFO, info.as_mut_ptr().cast(), &mut size) } != 0
        || size != libc::HOST_CPU_LOAD_INFO_COUNT { return None; }
    let ticks = unsafe { info.assume_init() }.cpu_ticks;
    Some(CpuTicks { idle: u64::from(ticks[libc::CPU_STATE_IDLE as usize]),
        total: ticks.into_iter().map(u64::from).sum() })
}

fn available_memory(host: libc::host_t) -> Option<u64> {
    let mut info = MaybeUninit::<libc::vm_statistics64>::zeroed();
    let mut size = libc::HOST_VM_INFO64_COUNT;
    if unsafe { libc::host_statistics64(host, libc::HOST_VM_INFO64, info.as_mut_ptr().cast(), &mut size) } != 0
        || size != libc::HOST_VM_INFO64_COUNT { return None; }
    let vm = unsafe { info.assume_init() };
    let pages = u64::from(vm.free_count) + u64::from(vm.inactive_count);
    let page_size = u64::try_from(unsafe { libc::sysconf(libc::_SC_PAGESIZE) }).ok()?;
    pages.checked_mul(page_size)
}
