use asb_core::extensions::contracts::{ExtensionDefinition, ExtensionPayload, SkillDefinition, SourceRef};
use asb_core::extensions::skill::{claude_compatibility_notes, ContentEntry};
use asb_core::extensions::validate::validate_definition;
use serde::Deserialize;

use crate::commands::error::CommandError;
use crate::commands::extensions::sources::{cached_candidate, manifest_from_entries};
use crate::commands::extensions::support::{extension_mutation, now, store_error, ExtensionMutationDto};
use crate::extensions::sources::SkillCandidate;
use crate::extensions::store::ExtensionStore;

use super::{skill_file_changes, SkillFileChange};

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase", deny_unknown_fields)]
pub enum SkillVersionChange {
    Upstream { candidate_id: String },
    LinkSource { candidate_id: String },
    Restore { digest: String },
}

struct SkillVersionContent {
    digest: String,
    entries: Vec<ContentEntry>,
    source: Option<SourceRef>,
}

pub(super) fn preview_link(
    store: &ExtensionStore,
    definition_id: &str,
    expected_revision: u64,
    candidate_id: &str,
) -> Result<Vec<SkillFileChange>, CommandError> {
    let definition = revision_checked_skill(store, definition_id, expected_revision)?;
    let ExtensionPayload::Skill(skill) = &definition.payload else { unreachable!("checked Skill") };
    let candidate = link_candidate(candidate_id, skill)?;
    let current = store.load_skill_version(definition_id, &skill.content_digest).map_err(store_error)?;
    Ok(skill_file_changes(&current, &candidate.entries))
}

pub(super) fn apply(
    store: &ExtensionStore,
    definition_id: &str,
    expected_revision: u64,
    change: SkillVersionChange,
) -> Result<ExtensionMutationDto, CommandError> {
    let mut definition = revision_checked_skill(store, definition_id, expected_revision)?;
    let ExtensionPayload::Skill(skill) = &mut definition.payload else { unreachable!("checked Skill") };
    let content = load(store, definition_id, change, skill)?;
    let manifest = manifest_from_entries(&content.entries)?;
    skill.compatibility = claude_compatibility_notes(&manifest);
    skill.manifest = manifest;
    skill.content_digest = content.digest.clone();
    if let Some(source) = content.source {
        skill.source = Some(source);
    }
    definition.revision += 1;
    definition.updated_at = now();
    validate_definition(&definition)
        .map_err(|error| CommandError::new("extension-invalid", error.message))?;
    store.save_skill_version(definition_id, &content.digest, &content.entries).map_err(store_error)?;
    store.update_definition(&definition, expected_revision).map_err(store_error)?;
    Ok(extension_mutation(&definition))
}

fn revision_checked_skill(
    store: &ExtensionStore,
    definition_id: &str,
    expected_revision: u64,
) -> Result<ExtensionDefinition, CommandError> {
    let definition = store.get_definition(definition_id).map_err(store_error)?
        .ok_or_else(|| CommandError::keyed("extension-not-found", "errors.extlib.extensionNotFound", "扩展不存在或已被删除"))?;
    if definition.revision != expected_revision {
        return Err(CommandError::keyed("extension-conflict", "errors.extlib.extensionConflictRefresh", "扩展已被其他窗口修改；请刷新后重试"));
    }
    if !matches!(&definition.payload, ExtensionPayload::Skill(_)) {
        return Err(CommandError::keyed("extension-invalid", "errors.extlib.updateOnlySkill", "更新只适用于 Skill"));
    }
    Ok(definition)
}

fn load(
    store: &ExtensionStore,
    definition_id: &str,
    change: SkillVersionChange,
    skill: &SkillDefinition,
) -> Result<SkillVersionContent, CommandError> {
    match change {
        SkillVersionChange::Restore { digest } => {
            let entries = store.load_skill_version(definition_id, &digest).map_err(store_error)?;
            Ok(SkillVersionContent { digest, entries, source: None })
        }
        SkillVersionChange::Upstream { candidate_id } => upstream(&candidate_id, skill.source.as_ref()),
        SkillVersionChange::LinkSource { candidate_id } =>
            link_candidate(&candidate_id, skill).map(candidate_content),
    }
}

fn pinned_candidate(id: &str) -> Result<SkillCandidate, CommandError> {
    let candidate = cached_candidate(id).ok_or_else(|| {
        CommandError::keyed(
            "candidate-expired",
            "errors.extlib.updateCandidateExpired",
            "更新候选已过期；请重新检查更新",
        )
    })?;
    if !candidate.diagnostics.is_empty() {
        return Err(CommandError::new("source-rejected", candidate.diagnostics.join("；")));
    }
    if candidate.resolved_commit.is_none() {
        return Err(CommandError::keyed("candidate-not-pinned",
            "extensions.maintenance.sourceNotPinned", "请选择已固定 GitHub 提交的候选版本"));
    }
    Ok(candidate)
}

fn candidate_content(candidate: SkillCandidate) -> SkillVersionContent {
    SkillVersionContent { source: Some(candidate.source_ref()), digest: candidate.content_digest, entries: candidate.entries }
}

fn link_candidate(id: &str, skill: &SkillDefinition) -> Result<SkillCandidate, CommandError> {
    let candidate = pinned_candidate(id)?;
    if skill.source.as_ref().is_some_and(|source| source.resolved_commit.is_some())
        || candidate.name != skill.manifest.name
    {
        return Err(CommandError::keyed(
            "candidate-link-conflict", "extensions.maintenance.sourceMismatch",
            "只能为未关联的 Skill 选择清单名称一致的候选版本",
        ));
    }
    Ok(candidate)
}

fn upstream(id: &str, source: Option<&SourceRef>) -> Result<SkillVersionContent, CommandError> {
    let candidate = pinned_candidate(id)?;
    if !source.is_some_and(|source| candidate.matches_source(source)) {
        return Err(CommandError::keyed(
            "candidate-source-conflict", "errors.extlib.candidateSourceConflict",
            "候选内容来自不同来源；未更新当前 Skill 的来源绑定",
        ));
    }
    Ok(candidate_content(candidate))
}

#[cfg(test)]
mod tests;
