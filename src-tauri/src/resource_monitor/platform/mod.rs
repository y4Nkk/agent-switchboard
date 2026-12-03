#[cfg(target_os = "windows")]
mod windows;
#[cfg(target_os = "macos")]
mod macos;
#[cfg(target_os = "linux")]
mod linux;

#[cfg(target_os = "windows")]
pub use windows::Reader;
#[cfg(target_os = "windows")]
pub use windows::{child_key, image_path, process_images, process_key, PrivateWorkingSets};
#[cfg(target_os = "macos")]
pub use macos::{image_path, process_images, process_key, Reader};
#[cfg(target_os = "linux")]
pub use linux::{image_path, process_images, process_key, Reader};

#[cfg(unix)]
pub fn child_key(child: &std::process::Child) -> Result<super::observation::ProcessKey, super::types::Issue> {
    process_key(child.id())
}
