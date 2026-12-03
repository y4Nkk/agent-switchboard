use super::{observation::ProcessKey, platform, types::Issue};
use std::{process::Child, sync::{Arc, Mutex}};

struct Terminal {
    pid: u32,
    identity: Result<ProcessKey, Issue>,
}

static ACTIVE: Mutex<Vec<Arc<Terminal>>> = Mutex::new(Vec::new());

pub(crate) struct Registration(Arc<Terminal>);

impl Drop for Registration {
    fn drop(&mut self) {
        ACTIVE.lock().unwrap_or_else(|error| error.into_inner())
            .retain(|terminal| !Arc::ptr_eq(terminal, &self.0));
    }
}

pub(crate) fn launch(spawn: impl FnOnce() -> Result<Child, String>) -> Result<(Child, Registration), String> {
    // A scan that sees the newly spawned PID must also see its registration.
    let mut active = ACTIVE.lock().unwrap_or_else(|error| error.into_inner());
    let child = spawn()?;
    let pid = child.id();
    let terminal = Arc::new(Terminal { pid, identity: platform::child_key(&child) });
    active.push(terminal.clone());
    Ok((child, Registration(terminal)))
}

pub(super) fn snapshot() -> Vec<(u32, Result<ProcessKey, Issue>)> {
    ACTIVE.lock().unwrap_or_else(|error| error.into_inner()).iter()
        .map(|terminal| (terminal.pid, terminal.identity)).collect()
}
