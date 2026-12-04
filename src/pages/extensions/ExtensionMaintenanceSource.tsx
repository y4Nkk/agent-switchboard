import { useRef, useState } from "react";
import {
  previewSkillSourceLink, resolveSkillSource,
  type ExtensionListItem, type SkillCandidateDto, type SkillFileChange, type SkillUpdate,
} from "../../api/client";
import { AppDialog } from "../../components/AppDialog";
import { Button } from "../../components/Button";
import { ConfirmSheet } from "../../components/ConfirmSheet";
import { Input } from "../../components/Input";
import { Table } from "../../components/Table";
import { SkillSourceLink } from "../../components/extensions/SkillSourceCandidate";
import { skillRepositoryName } from "../../components/extensions/skill-repository-model";
import { useI18n } from "../../i18n";
import { errorText } from "../../i18n/errors";

const FILE_CHANGE = {
  added: "extensions.maintenance.fileAdded",
  modified: "extensions.maintenance.fileModified",
  removed: "extensions.maintenance.fileRemoved",
} as const;

function SkillChanges({ files }: { files: SkillFileChange[] }) {
  const { t } = useI18n();
  if (files.length === 0) return <p>{t("extensions.maintenance.sameFiles")}</p>;
  return <Table rows={files} rowKey={(file) => file.relativePath} ariaLabel={t("extensions.plan.fileChanges")} columns={[
    { key: "file", header: t("extensions.table.file"), render: (file) => <code className="asb-code">{file.relativePath}</code> },
    { key: "change", header: t("extensions.table.actions"), render: (file) => t(FILE_CHANGE[file.action]) },
  ]} />;
}

export function SkillMaintenanceReview({ reports, items, busy, onClose, onConfirm }: {
  reports: SkillUpdate[];
  items: ExtensionListItem[];
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  const byId = new Map(items.map((item) => [item.id, item]));
  const stale = reports.some((report) => byId.get(report.definitionId)?.revision !== report.revision);
  return <ConfirmSheet wide title={t("extensions.maintenance.skillReview")} busy={busy}
    confirmLabel={t("extensions.maintenance.confirmUpgrade")} confirmDisabled={stale}
    onCancel={onClose} onConfirm={onConfirm}>
    {stale && <p className="asb-warn-text" role="alert">{t("extensions.maintenance.stale")}</p>}
    {reports.map((report) => <section key={report.definitionId} className="asb-ext-plan-operation">
      <h3 className="asb-section-title">{byId.get(report.definitionId)?.name ?? report.definitionId}</h3>
      <p>{t("extensions.maintenance.candidateCommit", { commit: report.commit })}</p>
      <SkillChanges files={report.changedFiles} />
    </section>)}
  </ConfirmSheet>;
}

type Skill = Extract<ExtensionListItem, { kind: "skill" }>;

export function SkillSourceLinkSheet({ item, busy, onClose, onConfirm }: {
  item: Skill;
  busy: boolean;
  onClose: () => void;
  onConfirm: (candidateId: string, revision: number) => void;
}) {
  const { t } = useI18n();
  const [repo, setRepo] = useState("");
  const [subpath, setSubpath] = useState("");
  const [ref, setRef] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ candidate: SkillCandidateDto; files: SkillFileChange[]; revision: number } | null>(null);
  const requestInFlight = useRef(false);
  const disabled = busy || checking;
  const inspect = async () => {
    if (requestInFlight.current || busy) return;
    const repository = skillRepositoryName(repo);
    if (!repository) { setError(t("extensions.repo.errorInvalid")); return; }
    requestInFlight.current = true;
    setChecking(true);
    setError(null);
    try {
      const candidates = await resolveSkillSource(repository, subpath.trim(), ref.trim() || null);
      const matching = candidates.filter((candidate) => candidate.name === item.manifest.name && candidate.source?.resolvedCommit);
      if (matching.length !== 1) {
        setError(t(matching.length > 1 ? "extensions.maintenance.sourceAmbiguous" : "extensions.maintenance.sourceMismatch"));
        return;
      }
      const [candidate] = matching;
      const files = await previewSkillSourceLink(item.id, item.revision, candidate.candidateId);
      setPreview({ candidate, files, revision: item.revision });
    } catch (caught) {
      setError(errorText(caught, t));
    } finally {
      requestInFlight.current = false;
      setChecking(false);
    }
  };
  const title = t("extensions.maintenance.sourceTitle", { name: item.name });
  if (preview) return <SkillSourceReview title={title} preview={preview} disabled={disabled}
    stale={item.revision !== preview.revision} onClose={onClose} onBack={() => setPreview(null)}
    onConfirm={() => onConfirm(preview.candidate.candidateId, preview.revision)} />;
  return <AppDialog title={title} busy={disabled} onClose={onClose}>
    <form className="asb-skill-repository-form" onSubmit={(event) => { event.preventDefault(); void inspect(); }}>
      <p className="asb-scope-note">{t("extensions.maintenance.sourceHint")}</p>
      <label className="asb-field"><span>{t("extensions.repo.repoLabel")}</span>
        <Input required value={repo} disabled={disabled} onChange={(event) => setRepo(event.target.value)}
          placeholder={t("extensions.repo.repoPlaceholder")} />
      </label>
      <div className="asb-skill-source-options">
        <label className="asb-field"><span>{t("extensions.repo.refLabel")}</span>
          <Input value={ref} disabled={disabled} onChange={(event) => setRef(event.target.value)} />
        </label>
        <label className="asb-field"><span>{t("extensions.repo.subpathLabel")}</span>
          <Input value={subpath} disabled={disabled} onChange={(event) => setSubpath(event.target.value)} />
        </label>
      </div>
      {error && <p className="asb-warn-text" role="alert">{error}</p>}
      <div className="asb-skill-repository-actions">
        <Button variant="secondary" disabled={disabled} onClick={onClose}>{t("confirm.cancel")}</Button>
        <Button type="submit" variant="primary" disabled={disabled || !repo.trim()}>
          {checking ? t("shell.busy") : t("extensions.maintenance.inspectSource")}
        </Button>
      </div>
    </form>
  </AppDialog>;
}

function SkillSourceReview({ title, preview, disabled, stale, onClose, onBack, onConfirm }: {
  title: string;
  preview: { candidate: SkillCandidateDto; files: SkillFileChange[] };
  disabled: boolean;
  stale: boolean;
  onClose: () => void;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  const { source } = preview.candidate;
  return <AppDialog wide title={title} busy={disabled} onClose={onClose} footer={<>
    <Button autoFocus variant="secondary" disabled={disabled} onClick={onBack}>{t("extensions.maintenance.backToSource")}</Button>
    <Button variant="primary" disabled={disabled || stale} onClick={onConfirm}>{t("extensions.maintenance.confirmLink")}</Button>
  </>}>
    <div className="asb-ext-plan-operation">
      <div className="asb-ext-actions">
        <code className="asb-code">{[source?.repo, source?.subpath].filter(Boolean).join(" / ")}</code>
        <SkillSourceLink url={source?.readmeUrl ?? null} label={t("extensions.maintenance.openSourceManifest")} />
      </div>
      {source?.resolvedCommit && <p>{t("extensions.maintenance.candidateCommit", { commit: source.resolvedCommit })}</p>}
      {stale ? <p className="asb-warn-text" role="alert">{t("extensions.maintenance.stale")}</p>
        : <><p>{t("extensions.maintenance.linkEffect")}</p><SkillChanges files={preview.files} /></>}
    </div>
  </AppDialog>;
}
