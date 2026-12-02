import type { ReactNode, Ref } from "react";
import { useI18n } from "../../i18n";
import { Button } from "../Button";
import { SettingsLayout } from "../SettingsLayout";
import { WorkspaceSubpage } from "../WorkspaceSubpage";

interface Props {
  title: string;
  titleRef?: Ref<HTMLHeadingElement>;
  viewportRef: Ref<HTMLDivElement>;
  backLabel: string;
  busy: boolean;
  onBack: () => void;
  onCancel: () => void;
  onOpenClientConfiguration: (trigger: HTMLButtonElement) => void;
  formId?: string;
  canSave: boolean;
  parameterChangeCount: number;
  saveLabel?: string;
  children: ReactNode;
  primary?: ReactNode;
}

/** Composes the provider actions (取消 + 保存供应商) onto the shared
 * editor frame; the save action may live in an external form via `formId`. */
export function ProviderEditorFrame({
  title,
  titleRef,
  viewportRef,
  backLabel,
  busy,
  onBack,
  onCancel,
  onOpenClientConfiguration,
  formId,
  canSave,
  parameterChangeCount,
  saveLabel,
  children,
  primary,
}: Props) {
  const { t } = useI18n();
  const canSubmit = Boolean(formId) && canSave && !busy;
  return (
    <WorkspaceSubpage
      layout="floating-actions"
      title={title}
      titleRef={titleRef}
      viewportRef={viewportRef}
      backLabel={backLabel}
      busy={busy}
      primary={primary}
      primaryActions={<Button variant="secondary" disabled={busy}
        onClick={(event) => onOpenClientConfiguration(event.currentTarget)}>{t("clientConfig.sharedTitle")}</Button>}
      onBack={onBack}
      className="asb-provider-editor"
      footer={
        <div className="asb-scroll-action-buttons">
          {parameterChangeCount > 0 && <p className="asb-settings-summary" data-pending role="status">
            {t("providers.parameters.changeCount", { count: parameterChangeCount })}
          </p>}
          <Button variant="secondary" disabled={busy} onClick={onCancel}>{t("confirm.cancel")}</Button>
          <Button type={formId ? "submit" : "button"} form={formId} variant="primary" className="asb-editor-submit" disabled={!canSubmit}>
            {saveLabel ?? t(parameterChangeCount > 0 ? "providers.editor.previewSave" : "providers.editor.save")}
          </Button>
        </div>
      }
    >
      <SettingsLayout>{children}</SettingsLayout>
    </WorkspaceSubpage>
  );
}
