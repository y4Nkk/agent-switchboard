use crate::adapter::AdapterError;
use crate::contracts::{ConfigValue, SettingValue};
use serde::Serialize;
use toml_edit::DocumentMut;

pub const DEFAULT_PERMISSIONS_KEY: &str = "default_permissions";
pub const BUILTIN_PERMISSION_PROFILES: &[&str] = &[":read-only", ":workspace", ":danger-full-access"];
pub const LEGACY_SANDBOX_KEYS: &[&str] = &["sandbox_mode", "sandbox_workspace_write"];

pub fn is_legacy_sandbox_path(path: &str) -> bool {
    LEGACY_SANDBOX_KEYS.iter().any(|&key| {
        path == key || path.strip_prefix(key).is_some_and(|suffix| suffix.starts_with('.'))
    })
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum PermissionProfileIssue {
    InvalidType,
    InvalidName,
}

impl PermissionProfileIssue {
    fn error(self) -> AdapterError {
        let message = match self {
            Self::InvalidType => "default_permissions 必须是文本档案名",
            Self::InvalidName => "Codex 权限档案名不能为空，也不能包含首尾空白或控制字符",
        };
        AdapterError { message: message.into(), line: None }
    }
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum PermissionProfileSelection {
    #[default]
    Unset,
    Selected { name: String },
    Invalid { issue: PermissionProfileIssue },
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PermissionProfileStatus {
    pub selection: PermissionProfileSelection,
    pub has_profiles: bool,
    pub legacy_settings: Vec<String>,
}

pub fn permission_profile_status(text: &str) -> Result<PermissionProfileStatus, AdapterError> {
    let document = super::document::parse(text)?;
    Ok(status(&document))
}

pub fn validate_permission_configuration(text: &str) -> Result<(), AdapterError> {
    validate_candidate(&super::document::parse(text)?)
}

fn status(document: &DocumentMut) -> PermissionProfileStatus {
    let selection = match document.get(DEFAULT_PERMISSIONS_KEY) {
        None => PermissionProfileSelection::Unset,
        Some(item) => match validate_profile_name(item.as_str()) {
            Ok(name) => PermissionProfileSelection::Selected { name: name.into() },
            Err(issue) => PermissionProfileSelection::Invalid { issue },
        },
    };
    PermissionProfileStatus {
        selection,
        has_profiles: document.contains_key("permissions") || document.contains_key(DEFAULT_PERMISSIONS_KEY),
        legacy_settings: LEGACY_SANDBOX_KEYS.iter().copied()
            .filter(|key| document.contains_key(key)).map(str::to_owned).collect(),
    }
}

fn validate_profile_name(name: Option<&str>) -> Result<&str, PermissionProfileIssue> {
    let name = name.ok_or(PermissionProfileIssue::InvalidType)?;
    if name.is_empty() || name != name.trim() || name.chars().any(char::is_control) {
        return Err(PermissionProfileIssue::InvalidName);
    }
    Ok(name)
}

pub fn is_valid_permission_profile_name(name: &str) -> bool {
    validate_profile_name(Some(name)).is_ok()
}

pub(crate) fn validate_permission_selection(value: &SettingValue) -> Result<(), AdapterError> {
    let name = match value {
        SettingValue::Automatic => return Ok(()),
        SettingValue::Explicit { value: ConfigValue::Str(name) } => Some(name.as_str()),
        SettingValue::Explicit { .. } => None,
    };
    validate_profile_name(name).map(|_| ()).map_err(PermissionProfileIssue::error)
}

pub(crate) fn render_legacy_sandbox_migration(current: &str, name: &str) -> Result<String, AdapterError> {
    let name = validate_profile_name(Some(name)).map_err(PermissionProfileIssue::error)?;
    let mut document = super::document::parse(current)?;
    if !LEGACY_SANDBOX_KEYS.iter().any(|key| document.contains_key(key)) {
        return Err(AdapterError { message: "用户配置中已没有旧沙箱设置，请重新读取配置".into(), line: None });
    }
    for &key in LEGACY_SANDBOX_KEYS {
        document.remove(key);
    }
    if document.get(DEFAULT_PERMISSIONS_KEY).and_then(|item| item.as_str()) != Some(name) {
        document.insert(DEFAULT_PERMISSIONS_KEY, toml_edit::value(name));
    }
    validate_candidate(&document)?;
    Ok(document.to_string())
}

pub(super) fn validate_candidate(document: &DocumentMut) -> Result<(), AdapterError> {
    let state = status(document);
    if let PermissionProfileSelection::Invalid { issue } = state.selection {
        return Err(issue.error());
    }
    if state.has_profiles && !state.legacy_settings.is_empty() {
        return Err(AdapterError {
            message: "Codex 权限档案不能与 sandbox_mode / sandbox_workspace_write 混写。请将旧沙箱设置恢复自动，并在原文中移除其余旧沙箱字段；权限档案已保留。".into(),
            line: None,
        });
    }
    Ok(())
}
