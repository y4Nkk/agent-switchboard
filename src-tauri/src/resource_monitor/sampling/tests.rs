use super::*;

fn observation(pid: u32, at: Instant, cpu: u64) -> Observation {
    Observation { key: ProcessKey { pid, birth: u128::from(pid) }, parent_pid: 0,
        name: format!("test-{pid}"), executable: None, cpu_ns: Ok(cpu), at,
        #[cfg(not(windows))] resident_bytes: Ok(4096) }
}

#[test]
fn machine_cpu_uses_total_and_idle_deltas_and_rejects_unusable_intervals() {
    let from = CpuTicks { total: 100, idle: 40 };
    let to = CpuTicks { total: 300, idle: 190 };
    let interval = Duration::from_secs(2);
    assert_eq!(machine_cpu_percent(from, to, interval), Some(25.0));
    assert_eq!(machine_cpu_percent(to, from, interval), None);
    assert_eq!(machine_cpu_percent(from, from, interval), None);
    assert_eq!(machine_cpu_percent(from, to, Duration::from_secs(6)), None);
}

#[test]
fn cpu_uses_actual_monotonic_interval_and_all_logical_processors() {
    let at = Instant::now();
    let previous = TrackedProcess { cpu_ns: Ok(1_000_000_000), at, executable: None,
        owner: Owner { group: Group::Codex, evidence: Evidence::Executable } };
    let current = observation(1, at + Duration::from_secs(2), 3_000_000_000);
    assert_eq!(cpu_percent(&current, Some(&previous), 4).unwrap(), 25.0);
    assert_eq!(cpu_percent(&current, None, 4), Err(Issue::WarmingUp));
    let zero = observation(1, at + Duration::from_secs(2), 1_000_000_000);
    assert_eq!(cpu_percent(&zero, Some(&previous), 4).unwrap(), 0.0);
}

#[test]
fn counter_reset_and_invalid_intervals_require_new_baselines() {
    let at = Instant::now();
    let previous = TrackedProcess { cpu_ns: Ok(100), at, executable: None,
        owner: Owner { group: Group::Codex, evidence: Evidence::Executable } };
    assert_eq!(cpu_percent(&observation(1, at + Duration::from_secs(2), 50), Some(&previous), 4), Err(Issue::CounterReset));
    assert_eq!(cpu_percent(&observation(1, at + Duration::from_secs(60), 100), Some(&previous), 4), Err(Issue::IntervalInterrupted));
    assert_eq!(cpu_percent(&observation(1, at, 100), Some(&previous), 4), Err(Issue::IntervalInterrupted));
}

#[test]
fn changing_software_owner_does_not_charge_the_previous_interval_to_the_new_group() {
    let at = Instant::now();
    let old = observation(1, at, 0);
    let mut sampler = Sampler::default();
    sampler.previous.insert(old.key, TrackedProcess { cpu_ns: old.cpu_ns, at,
        executable: None, owner: Owner { group: Group::Codex, evidence: Evidence::Executable } });
    let collection = Collection { machine: MachineObservation::default(), processes: vec![OwnedProcess {
        observation: observation(1, at + Duration::from_secs(2), 2_000_000_000),
        owner: Owner { group: Group::Claude, evidence: Evidence::Executable }, #[cfg(windows)] private_working_set: Ok(4096) }],
        group_issues: HashMap::new(), online_cpus: 4, scope_issues: Vec::new(),
        interface: InterfaceProcesses { processes: Vec::new(), coverage: InterfaceCoverage::Verified, issues: Vec::new() },
        at: at + Duration::from_secs(2) };
    let snapshot = sampler.sample(collection, false, 1);
    let read = snapshot.read(None);
    let claude = read.groups.iter().find(|row| row.group == Group::Claude).unwrap();
    assert_eq!(claude.cpu.value, None);
    assert!(claude.cpu.issues.contains(&Issue::IntervalInterrupted));
    assert_eq!(claude.resident_bytes.value, Some(4096.0));
}

#[test]
fn sleep_or_wall_clock_changes_interrupt_the_interval() {
    let at = Instant::now();
    let wall = SystemTime::now();
    assert!(!clock_interrupted(Some((at, wall)), at + Duration::from_secs(2), wall + Duration::from_secs(2)));
    assert!(clock_interrupted(Some((at, wall)), at + Duration::from_secs(2), wall + Duration::from_secs(3600)));
    assert!(clock_interrupted(Some((at, wall)), at + Duration::from_secs(2), wall - Duration::from_secs(1)));
}

#[test]
fn warm_cpu_does_not_invalidate_measured_memory_or_count_and_details_share_one_sample() {
    let at = Instant::now();
    let processes = (1..=51).map(|pid| OwnedProcess { observation: observation(pid, at, 0),
        owner: Owner { group: Group::Codex, evidence: Evidence::Executable }, #[cfg(windows)] private_working_set: Ok(4096) }).collect();
    let collection = Collection { machine: MachineObservation::default(), processes, group_issues: HashMap::new(), online_cpus: 4,
        scope_issues: Vec::new(), interface: InterfaceProcesses { processes: Vec::new(),
            coverage: InterfaceCoverage::Verified, issues: Vec::new() }, at };
    let snapshot = Sampler::default().sample(collection, true, 7);
    let read = snapshot.read(Some(&DetailRequest { group: Group::Codex, page: 2 }));
    assert_eq!(read.sample_id, 7);
    let codex = read.groups.iter().find(|row| row.group == Group::Codex).unwrap();
    assert_eq!(codex.cpu.state, MetricState::Unavailable);
    assert_eq!((codex.cpu.measured_processes, codex.cpu.missing_processes), (0, 51));
    assert_eq!(codex.resident_bytes.state, MetricState::Measured);
    assert_eq!(codex.process_count.value, Some(51.0));
    let details = read.details.unwrap();
    assert_eq!((details.page, details.page_size, details.total, details.rows.len()), (2, 50, 51, 1));
    assert_eq!(details.rows[0].pid, 51);
}

#[test]
fn a_reset_joining_an_active_sample_publishes_the_same_warm_baseline_to_all_readers() {
    use crate::resource_monitor::{ReadAction, ResourceMonitor};
    let at = Instant::now();
    let group = Group::Codex;
    let owner = Owner { group, evidence: Evidence::Executable };
    let monitor = ResourceMonitor::default();
    let ReadAction::Start { mut sampler, id, .. } = monitor.begin(false).unwrap() else { panic!("expected a new sample"); };
    let measured = observation(1, at, 2_000_000_000);
    sampler.previous.insert(measured.key, TrackedProcess { owner, executable: None,
        cpu_ns: Ok(0), at: at - Duration::from_secs(2) });
    let mut denied = observation(2, at, 0);
    denied.cpu_ns = Err(Issue::AccessDenied);
    let processes = [measured, denied].into_iter()
        .map(|observation| OwnedProcess { observation, owner, #[cfg(windows)] private_working_set: Ok(4096) }).collect();
    let collection = Collection { machine: MachineObservation::default(), processes, group_issues: HashMap::from([(group, vec![Issue::EnumerationRestricted, Issue::CpuTopologyChanged])]),
        online_cpus: 4, scope_issues: vec![], interface: InterfaceProcesses { processes: vec![],
            coverage: InterfaceCoverage::Verified, issues: vec![] }, at };
    assert!(matches!(monitor.begin(true).unwrap(), ReadAction::Waiting(_)));
    let snapshot = monitor.finish(sampler, Ok(collection), id).unwrap();
    let ReadAction::Cached(cached) = monitor.begin(false).unwrap() else { panic!("expected the published sample"); };
    assert!(std::sync::Arc::ptr_eq(&snapshot, &cached));
    let read = cached.read(Some(&DetailRequest { group, page: 1 }));
    let reading = read.groups.iter().find(|row| row.group == group).unwrap();
    let cpu = &reading.cpu;
    assert_eq!((cpu.value, cpu.measured_processes, cpu.missing_processes), (None, 0, 2));
    for issue in [Issue::WarmingUp, Issue::AccessDenied, Issue::EnumerationRestricted, Issue::CpuTopologyChanged] {
        assert!(cpu.issues.contains(&issue));
    }
    let rows = read.details.unwrap().rows;
    assert_eq!(rows[0].cpu.issues, [Issue::WarmingUp, Issue::CpuTopologyChanged]);
    assert_eq!(rows[1].cpu.issues, [Issue::AccessDenied, Issue::CpuTopologyChanged]);
    assert_eq!(reading.resident_bytes.value, Some(8192.0));
    assert!(!reading.resident_bytes.issues.contains(&Issue::CpuTopologyChanged));
}
