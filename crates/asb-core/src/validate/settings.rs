use crate::contracts::{
    AppKind, CodexSubagentKey, CodexSubagentSettings, ConfigValue, SettingValue, SettingsValues,
    MAX_EXACT_CONFIG_INTEGER,
};
use crate::ownership::{
    setting_spec, setting_specs, ChoiceControl, IntegerBounds, IntegerMaximum, SettingControl,
    SettingOwner, SettingSpec,
};
use crate::validate::error::ValidationError;

impl CodexSubagentSettings {
    /// Validates the three global sub-agent runtime intents. Automatic is always
    /// valid: it means the key is not written at all.
    pub fn validate(&self) -> Result<(), ValidationError> {
        for key in CodexSubagentKey::ALL {
            let SettingValue::Explicit { value } = self.get(key) else {
                continue;
            };
            let field = match key {
                CodexSubagentKey::Enabled => "多 agent 工具",
                CodexSubagentKey::InterruptMessage => "中断时记录消息",
                CodexSubagentKey::MaxConcurrentThreadsPerSession => {
                    validate_integer(
                        key.as_str(),
                        IntegerBounds { min: 1, max: IntegerMaximum::Technical(MAX_EXACT_CONFIG_INTEGER as u64) },
                        number_value(value),
                    )?;
                    continue;
                }
            };
            if !matches!(value, ConfigValue::Bool(_)) {
                return Err(ValidationError::SubagentBadValue {
                    field,
                    allowed: "true 或 false".into(),
                    value: value.display(),
                });
            }
        }
        Ok(())
    }
}

impl SettingsValues {
    pub fn validate_client_settings(&self, app: AppKind) -> Result<(), ValidationError> {
        validate_scope(self, app, SettingOwner::Client, false)
    }

    pub fn validate_provider_parameters(&self, app: AppKind) -> Result<(), ValidationError> {
        validate_scope(self, app, SettingOwner::Provider, true)
    }
}

fn validate_scope(
    values: &SettingsValues,
    app: AppKind,
    owner: SettingOwner,
    complete: bool,
) -> Result<(), ValidationError> {
    if !values.claude_extra.is_empty() {
        if app != AppKind::Claude || owner != SettingOwner::Client {
            return Err(ValidationError::ClaudeCommonOptions(
                "Claude 额外通用配置不能进入 Codex 或供应商参数".into(),
            ));
        }
        crate::claude_common::validate(&values.claude_extra)
            .map_err(ValidationError::ClaudeCommonOptions)?;
    }
    for (key, value) in &values.settings {
        if app == AppKind::Codex
            && owner == SettingOwner::Provider
            && key == crate::ownership::CODEX_SUBAGENT_MODEL_KEY
        {
            return Err(ValidationError::RetiredSubagentModelParameter);
        }
        let spec = setting_spec(app, key)
            .filter(|spec| spec.owner == owner && spec.control != SettingControl::None)
            .ok_or_else(|| ValidationError::UnknownSettingKey {
                app,
                key: key.clone(),
            })?;
        if let SettingValue::Explicit { value } = value {
            validate_setting_value(&spec, value)?;
        }
    }
    for spec in setting_specs(app)
        .into_iter()
        .filter(|spec| complete && spec.owner == owner && spec.control != SettingControl::None)
    {
        if !values.settings.contains_key(spec.key) {
            return Err(ValidationError::MissingSettingKey {
                key: spec.key.to_string(),
            });
        }
    }
    Ok(())
}

pub fn validate_setting_value(spec: &SettingSpec, value: &ConfigValue) -> Result<(), ValidationError> {
    if let ConfigValue::Number(number) = value {
        if !number.is_finite() {
            return Err(ValidationError::NonFiniteNumber {
                key: spec.key.to_string(),
            });
        }
    }
    let allowed = match spec.control {
        SettingControl::Toggle => {
            if matches!(value, ConfigValue::Bool(_)) {
                return Ok(());
            }
            "true 或 false".to_string()
        }
        SettingControl::Choice { presentation } => {
            let allowed: Vec<&str> = spec
                .allowed_values
                .iter()
                .map(|option| option.value)
                .collect();
            if matches!(value, ConfigValue::Str(text) if allowed.contains(&text.as_str())
                || (presentation == ChoiceControl::Editable && valid_text(text))) {
                return Ok(());
            }
            allowed.join("、")
        }
        SettingControl::Text | SettingControl::Directory => {
            if matches!(value, ConfigValue::Str(text) if valid_text(text)
                && (spec.control != SettingControl::Directory || absolute_directory(text))
                && (spec.key != "plansDirectory" || project_directory(text))) {
                return Ok(());
            }
            text_requirement(spec).into()
        }
        SettingControl::Integer(bounds) => {
            return validate_integer(spec.key, bounds, number_value(value));
        }
        SettingControl::StringInteger(bounds) => {
            let ConfigValue::Str(text) = value else {
                return Err(ValidationError::SettingStringIntegerFormat { key: spec.key });
            };
            if text.is_empty() || !text.bytes().all(|byte| byte.is_ascii_digit()) {
                return Err(ValidationError::SettingStringIntegerFormat { key: spec.key });
            }
            let number = text.parse::<u64>().map_or(f64::INFINITY, |number| number as f64);
            return validate_integer(spec.key, bounds, Some(number));
        }
        SettingControl::Notifications | SettingControl::StringList => {
            if (spec.control == SettingControl::Notifications && matches!(value, ConfigValue::Bool(_)))
                || matches!(value, ConfigValue::Array(items) if items.iter().all(|item| matches!(item, ConfigValue::Str(text) if valid_text(text)))) {
                return Ok(());
            }
            if spec.control == SettingControl::Notifications { "布尔值或非空事件名数组".into() }
            else { "非空字符串组成的数组".into() }
        }
        SettingControl::MultilineText => {
            if matches!(value, ConfigValue::Str(text) if !text.chars().any(|ch| ch.is_control() && !matches!(ch, '\n' | '\r' | '\t'))) { return Ok(()); }
            "文本（可以为空）".into()
        }
        SettingControl::ApprovalPolicy => {
            if super::approval_policy::valid(value) { return Ok(()); }
            "on-request、never 或含合法布尔字段的 granular 审批对象".into()
        }
        SettingControl::None => unreachable!("scope validation requires an editor control"),
    };
    Err(ValidationError::BadSettingValue {
        key: spec.key.to_string(),
        value: value.display(),
        allowed,
    })
}

fn number_value(value: &ConfigValue) -> Option<f64> {
    match value {
        ConfigValue::Number(number) => Some(*number),
        _ => None,
    }
}

fn validate_integer(
    key: &'static str,
    bounds: IntegerBounds,
    number: Option<f64>,
) -> Result<(), ValidationError> {
    let IntegerBounds { min, max } = bounds;
    if number.is_some_and(|number| {
        number.fract() == 0.0 && number >= min as f64 && number <= max.value() as f64
    }) {
        return Ok(());
    }
    Err(match max {
        IntegerMaximum::Technical(limit) if number.is_some_and(|number| number > limit as f64) => {
            ValidationError::SettingIntegerTooLarge { key }
        }
        IntegerMaximum::Technical(_) => ValidationError::SettingIntegerMinimum { key, min },
        IntegerMaximum::Percentage(max) | IntegerMaximum::Tokens(max) => {
            ValidationError::SettingIntegerRange { key, min, max }
        }
    })
}

fn valid_text(text: &str) -> bool {
    !text.trim().is_empty() && !text.chars().any(char::is_control)
}

fn text_requirement(spec: &SettingSpec) -> &'static str {
    if spec.key == "plansDirectory" { "项目根目录内的相对路径" }
    else if spec.control == SettingControl::Directory { "绝对目录路径或 ~/ 开头的目录" }
    else { "非空文本" }
}

fn project_directory(text: &str) -> bool {
    if text.starts_with(['/', '\\', '~']) || text.contains(':') { return false; }
    let mut depth = 0;
    for segment in text.split(['/', '\\']) {
        match segment {
            "" | "." => {},
            ".." if depth == 0 => return false,
            ".." => depth -= 1,
            _ => depth += 1,
        }
    }
    true
}

fn absolute_directory(text: &str) -> bool {
    let bytes = text.as_bytes();
    text.starts_with('/') || text.starts_with("~/") || text.starts_with("\\\\")
        || (bytes.len() >= 3 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':'
            && matches!(bytes[2], b'/' | b'\\'))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::contracts::SettingsValues;
    use std::collections::BTreeMap;

    #[test]
    fn a_retired_subagent_parameter_fails_with_its_own_message() {
        let mut settings = BTreeMap::new();
        settings.insert(
            crate::ownership::CODEX_SUBAGENT_MODEL_KEY.to_string(),
            SettingValue::Explicit {
                value: ConfigValue::Str("gpt-5-codex".to_string()),
            },
        );
        let values = SettingsValues {
            settings,
            claude_extra: Default::default(),
        };
        let error = values
            .validate_provider_parameters(AppKind::Codex)
            .expect_err("the retired parameter spelling must fail loudly");
        assert!(matches!(
            error,
            ValidationError::RetiredSubagentModelParameter
        ));
    }
}
