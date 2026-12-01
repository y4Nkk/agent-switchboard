//! An initially hidden WebView, kept ready for instant tray activation and
//! destroyed after five idle minutes to free the WebView2 renderer. Readiness
//! and visibility are separate so an activation never displays an unpainted
//! window; recreation after a teardown reuses the missing-window rebuild path.

use super::position::{place, Bounds};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, Rect, WebviewWindow,
    WebviewWindowBuilder,
};

pub const LABEL: &str = "tray";

/// How long after a successful show the first focus loss is treated as the
/// taskbar's own activation stealing the foreground, not as a dismissal. On
/// Windows the tray click activates the taskbar, which can take the foreground
/// right after `set_focus` and instantly re-hide the freshly shown panel.
const SHOW_FOCUS_GRACE: Duration = Duration::from_millis(250);

/// How long a hidden, unrequested panel may keep its WebView before it is
/// destroyed. The teardown frees the renderer process (~30 MB); the next
/// activation rebuilds through the missing-window path and pays one page load.
const IDLE_DESTROY_AFTER: Duration = Duration::from_secs(300);

#[derive(Default)]
struct Lifecycle {
    ready: bool,
    requested: bool,
    visible: bool,
    shown_at: Option<Instant>,
}

impl Lifecycle {
    /// Consumes the show stamp so only the first focus loss after a show is
    /// eligible for the grace; later dismissals stay immediate.
    fn within_show_grace(&mut self, now: Instant) -> bool {
        self.shown_at
            .take()
            .is_some_and(|at| now.saturating_duration_since(at) < SHOW_FOCUS_GRACE)
    }
}

struct PopupState {
    lifecycle: Lifecycle,
    anchor: Option<Bounds>,
    height: f64,
    generation: u64,
}

pub fn setup(app: &AppHandle) -> Result<(), String> {
    let height = app
        .config()
        .app
        .windows
        .iter()
        .find(|window| window.label == LABEL)
        .ok_or("托盘窗口配置缺失")?
        .height;
    app.manage(Mutex::new(PopupState {
        lifecycle: Lifecycle::default(),
        anchor: None,
        height,
        generation: 0,
    }));
    // WebView creation is supported during setup; doing it synchronously in
    // the Windows tray-event handler can deadlock WebView2 initialization.
    ensure_window(app)?;
    let generation = with_state(app, |state| state.generation)?;
    schedule_idle_destroy(app, generation);
    Ok(())
}

fn with_state<T>(app: &AppHandle, action: impl FnOnce(&mut PopupState) -> T) -> Result<T, String> {
    let managed = app
        .try_state::<Mutex<PopupState>>()
        .ok_or("托盘窗口状态尚未初始化")?;
    let mut state = managed.lock().map_err(|_| "托盘窗口状态不可用")?;
    Ok(action(&mut state))
}

fn ensure_window(app: &AppHandle) -> Result<WebviewWindow, String> {
    if let Some(window) = app.get_webview_window(LABEL) {
        return Ok(window);
    }
    let config = app
        .config()
        .app
        .windows
        .iter()
        .find(|window| window.label == LABEL)
        .ok_or("托盘窗口配置缺失")?;
    #[cfg(windows)]
    let config = {
        let mut config = config.clone();
        crate::apply_startup_hardware_acceleration(app, std::slice::from_mut(&mut config));
        config
    };
    #[cfg(windows)]
    let config = &config;
    let builder =
        WebviewWindowBuilder::from_config(app, config).map_err(|error| error.to_string())?;
    #[cfg(windows)]
    let builder = builder.data_directory(crate::app_paths::local_data_directory(
        &app.config().identifier,
    )?);
    let window = builder
        .build()
        .map_err(|error| format!("托盘窗口创建失败: {error}"))?;
    #[cfg(target_os = "windows")]
    {
        apply_window_outline(&window)?;
        let _ = crate::webview_lifecycle::set_tray_render_visibility(&window, false);
    }
    Ok(window)
}

#[cfg(target_os = "windows")]
fn apply_window_outline(window: &WebviewWindow) -> Result<(), String> {
    use std::ffi::c_void;
    #[link(name = "dwmapi", kind = "raw-dylib")]
    extern "system" {
        fn DwmSetWindowAttribute(
            hwnd: *mut c_void,
            attribute: u32,
            value: *const u32,
            size: u32,
        ) -> i32;
    }
    const DWMWA_WINDOW_CORNER_PREFERENCE: u32 = 33;
    const DWMWA_BORDER_COLOR: u32 = 34;
    const DWMWCP_ROUND: u32 = 2;
    const DWMWA_COLOR_NONE: u32 = 0xfffffffe;
    let hwnd = window.hwnd().map_err(|error| error.to_string())?;
    // DWM owns the only outline. Unsupported visual attributes leave the same
    // borderless window rectangular; they do not create a second surface.
    for (attribute, value) in [
        (DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_ROUND),
        (DWMWA_BORDER_COLOR, DWMWA_COLOR_NONE),
    ] {
        let result = unsafe { DwmSetWindowAttribute(hwnd.0 as *mut c_void, attribute, &value, 4) };
        if result < 0 {
            log::debug!("托盘窗口外观属性 {attribute} 不可用: {result:#x}");
        }
    }
    Ok(())
}

pub fn open(
    app: &AppHandle,
    rect: Option<Rect>,
    point: Option<PhysicalPosition<f64>>,
) -> Result<(), String> {
    let point = point.or_else(|| app.cursor_position().ok());
    let scale = point
        .and_then(|p| app.monitor_from_point(p.x, p.y).ok().flatten())
        .map(|monitor| monitor.scale_factor())
        .unwrap_or(1.0);
    let anchor = rect
        .map(|rect| {
            let position = rect.position.to_physical::<f64>(scale);
            let size = rect.size.to_physical::<f64>(scale);
            Bounds {
                x: position.x,
                y: position.y,
                width: size.width,
                height: size.height,
            }
        })
        .or_else(|| {
            point.map(|p| Bounds {
                x: p.x,
                y: p.y,
                width: 0.0,
                height: 0.0,
            })
        });
    let generation = with_state(app, |state| {
        state.anchor = anchor;
        state.lifecycle.requested = true;
        state.generation = state.generation.wrapping_add(1);
        state.generation
    })?;
    if app.get_webview_window(LABEL).is_none() {
        let _ = hide(app);
        spawn_rebuild(app);
        return Ok(());
    }
    super::refresh(app);
    if with_state(app, |state| state.lifecycle.ready)? {
        show(app)?;
    } else {
        let app = app.clone();
        std::thread::Builder::new()
            .name("tray-ready-timeout".into())
            .spawn(move || {
                std::thread::sleep(Duration::from_secs(8));
                let handle = app.clone();
                let _ = app.run_on_main_thread(move || {
                    let timed_out = with_state(&handle, |state| {
                        state.generation == generation
                            && state.lifecycle.requested
                            && !state.lifecycle.ready
                    })
                    .unwrap_or(false);
                    if timed_out {
                        let _ = hide(&handle);
                        if let Some(window) = handle.get_webview_window(LABEL) {
                            if let Err(error) = window.reload() {
                                log::warn!("托盘界面重新加载失败: {error}");
                            }
                        }
                        super::recover_main(&handle, "托盘界面未能完成加载，请重试");
                    }
                });
            })
            .map_err(|error| format!("无法监测托盘加载: {error}"))?;
    }
    Ok(())
}

/// Recreating a WebView synchronously inside the Windows tray-event handler
/// can deadlock WebView2 initialization, so the rebuild is queued onto the
/// event loop from a worker thread. A rebuild keeps the interaction alive:
/// the fresh page repeats the readiness handshake and `trayReady` reopens the
/// panel, instead of the click permanently degrading to the main window.
fn spawn_rebuild(app: &AppHandle) {
    let handle = app.clone();
    let spawned = std::thread::Builder::new()
        .name("tray-window-rebuild".into())
        .spawn(move || {
            let callback_handle = handle.clone();
            let _ = handle.run_on_main_thread(move || {
                if callback_handle.get_webview_window(LABEL).is_some() {
                    return; // another interaction already restored the window
                }
                match ensure_window(&callback_handle) {
                    Ok(_) => {
                        let _ = with_state(&callback_handle, |state| {
                            state.lifecycle.ready = false;
                            state.lifecycle.requested = true;
                            state.generation = state.generation.wrapping_add(1);
                        });
                        super::refresh(&callback_handle);
                    }
                    Err(error) => {
                        log::warn!("托盘窗口重建失败: {error}");
                        super::recover_main(&callback_handle, &error);
                    }
                }
            });
        });
    if let Err(error) = spawned {
        log::warn!("无法调度托盘窗口重建: {error}");
        super::recover_main(app, "托盘窗口不可用，请重新启动应用");
    }
}

fn position(app: &AppHandle, window: &WebviewWindow) -> Result<(), String> {
    let (anchor, height) = with_state(app, |state| (state.anchor, state.height))?;
    let monitor = match anchor {
        Some(anchor) => app
            .monitor_from_point(
                anchor.x + anchor.width / 2.0,
                anchor.y + anchor.height / 2.0,
            )
            .map_err(|error| error.to_string())?,
        None => None,
    }
    .or(app.primary_monitor().map_err(|error| error.to_string())?)
    .ok_or("无法取得托盘所在显示器")?;
    let area = monitor.work_area();
    let work = Bounds {
        x: area.position.x as f64,
        y: area.position.y as f64,
        width: area.size.width as f64,
        height: area.size.height as f64,
    };
    let anchor = anchor.unwrap_or(Bounds {
        x: work.x + work.width / 2.0,
        y: work.y,
        width: 0.0,
        height: 0.0,
    });
    let config = app
        .config()
        .app
        .windows
        .iter()
        .find(|config| config.label == LABEL)
        .ok_or("托盘窗口配置缺失")?;
    let max_height = config.max_height.ok_or("托盘窗口高度上限配置缺失")?;
    let bounds = place(
        work,
        anchor,
        monitor.scale_factor(),
        config.width,
        height.min(max_height),
    );
    window
        .set_size(PhysicalSize::new(
            bounds.width.round() as u32,
            bounds.height.round() as u32,
        ))
        .map_err(|error| error.to_string())?;
    #[cfg(target_os = "linux")]
    if super::linux::is_wayland(window)? {
        // Wayland has no global toplevel coordinate contract. The compositor
        // positions this same panel; fabricating root coordinates is incorrect.
        return Ok(());
    }
    window
        .set_position(PhysicalPosition::new(
            bounds.x.round() as i32,
            bounds.y.round() as i32,
        ))
        .map_err(|error| error.to_string())
}

fn show(app: &AppHandle) -> Result<(), String> {
    if !with_state(app, |state| state.lifecycle.requested)? {
        return Ok(());
    }
    let window = app.get_webview_window(LABEL).ok_or("托盘窗口不可用")?;
    let result = position(app, &window)
        .and_then(|()| {
            #[cfg(windows)]
            crate::webview_lifecycle::set_tray_render_visibility(&window, true)?;
            window.show().map_err(|error| error.to_string())
        })
        .and_then(|()| window.set_focus().map_err(|error| error.to_string()));
    if let Err(error) = result {
        let _ = hide(app);
        super::recover_main(app, &error);
        return Err(error);
    }
    with_state(app, |state| {
        state.lifecycle.visible = true;
        state.lifecycle.requested = false;
        state.lifecycle.shown_at = Some(Instant::now());
    })
}

pub fn ready(app: &AppHandle) -> Result<(), String> {
    with_state(app, |state| state.lifecycle.ready = true)?;
    show(app)
}

pub fn resize(app: &AppHandle, height: f64) -> Result<(), String> {
    if !height.is_finite() || height <= 0.0 {
        return Err("托盘内容高度无效".into());
    }
    let visible = with_state(app, |state| {
        state.height = height;
        state.lifecycle.visible
    })?;
    if visible {
        if let Some(window) = app.get_webview_window(LABEL) {
            position(app, &window)?;
        }
    }
    Ok(())
}

pub fn hide(app: &AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(LABEL) {
        window.hide().map_err(|error| error.to_string())?;
        #[cfg(windows)]
        let _ = crate::webview_lifecycle::set_tray_render_visibility(&window, false);
        if let Err(error) = app.emit_to(LABEL, "tray-hidden", ()) {
            log::warn!("通知托盘窗口清除切换确认失败: {error}");
        }
    }
    let generation = with_state(app, |state| {
        state.lifecycle.visible = false;
        state.lifecycle.requested = false;
        state.lifecycle.shown_at = None;
        state.generation = state.generation.wrapping_add(1);
        state.generation
    })?;
    schedule_idle_destroy(app, generation);
    Ok(())
}

/// Tears the hidden panel down once nothing has touched it for
/// `IDLE_DESTROY_AFTER`. The final check runs on the main thread so it cannot
/// interleave with the tray-event handlers: any interaction bumps the
/// generation (or sets `requested`/`visible` atomically with it), which
/// cancels the teardown, while a teardown that lands first leaves the next
/// activation to the proven missing-window rebuild path.
fn schedule_idle_destroy(app: &AppHandle, generation: u64) {
    let handle = app.clone();
    let spawned = std::thread::Builder::new()
        .name("tray-idle-destroy".into())
        .spawn(move || {
            std::thread::sleep(IDLE_DESTROY_AFTER);
            let callback_handle = handle.clone();
            let _ = handle.run_on_main_thread(move || {
                let idle = with_state(&callback_handle, |state| !state.lifecycle.visible
                    && !state.lifecycle.requested && state.generation == generation).unwrap_or(false);
                if !idle { return; }
                if let Some(window) = callback_handle.get_webview_window(LABEL) {
                    if let Err(error) = window.destroy() {
                        log::warn!("托盘闲置窗口销毁失败: {error}");
                    }
                }
            });
        });
    if let Err(error) = spawned {
        log::debug!("无法调度托盘闲置销毁: {error}");
    }
}

pub fn window_event(window: &tauri::Window, event: &tauri::WindowEvent) {
    if window.label() != LABEL {
        return;
    }
    let app = window.app_handle();
    let result = match event {
        tauri::WindowEvent::CloseRequested { api, .. } => {
            api.prevent_close();
            hide(app)
        }
        tauri::WindowEvent::Focused(false) => {
            let fresh = with_state(app, |state| state.lifecycle.within_show_grace(Instant::now()))
                .unwrap_or(false);
            if fresh {
                // The same activation that revealed the panel can hand the
                // foreground to the taskbar; re-assert focus once instead of
                // instantly hiding a panel the user just opened.
                window.set_focus().map_err(|error| error.to_string())
            } else if with_state(app, |state| state.lifecycle.visible).unwrap_or(false) {
                hide(app)
            } else {
                Ok(())
            }
        }
        tauri::WindowEvent::ScaleFactorChanged { .. } => {
            if let Some(window) = app.get_webview_window(LABEL) {
                position(app, &window)
            } else {
                Ok(())
            }
        }
        tauri::WindowEvent::Destroyed => {
            with_state(app, |state| state.lifecycle = Lifecycle::default())
        }
        _ => Ok(()),
    };
    if let Err(error) = result {
        super::recover_main(app, &error);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fresh_show_grace_covers_only_the_first_focus_loss() {
        let now = Instant::now();
        let mut lifecycle = Lifecycle {
            shown_at: Some(now),
            ..Lifecycle::default()
        };
        assert!(lifecycle.within_show_grace(now + Duration::from_millis(40)));
        assert!(!lifecycle.within_show_grace(now + Duration::from_millis(60)));
    }

    #[test]
    fn stale_show_stamp_never_receives_the_grace() {
        let now = Instant::now();
        let mut lifecycle = Lifecycle {
            shown_at: Some(now - Duration::from_secs(5)),
            ..Lifecycle::default()
        };
        assert!(!lifecycle.within_show_grace(now));
    }
}
