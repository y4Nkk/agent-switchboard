import type { ReactNode } from "react";
import { useI18n } from "../../i18n";
import { ClientLogo } from "../ClientLogo";
import { Input } from "../Input";
import { SettingsGroup } from "../SettingsLayout";
import { ProviderNotesField } from "../provider-editor/ProviderIdentityFields";
import type { CodexEditorDraft } from "./draft";
import type { SetCodexDraft } from "./useCodexProviderEditor";

interface IdentityProps {
  draft: CodexEditorDraft;
  busy: boolean;
  setDraft: SetCodexDraft;
  preset?: ReactNode;
  accessAction?: ReactNode;
}

function ClientField() {
  const { t } = useI18n();
  return <div className="asb-field"><span>{t("codex.identity.client")}</span>
    <p className="asb-provider-identity-value"><ClientLogo app="codex" className="asb-edit-logo" />Codex</p>
  </div>;
}

export function CodexIdentityFields({ draft, busy, setDraft, preset, accessAction }: IdentityProps) {
  const { t } = useI18n();
  return (
    <SettingsGroup title={t("codex.identity.title")} actions={accessAction}>
      <div className="asb-editor-section-fields">
        <div className="asb-provider-field-grid"><ClientField />{preset}</div>
        <div className="asb-provider-field-grid">
          <label className="asb-field"><span>{t("codex.identity.name")}</span>
            <Input value={draft.name} required disabled={busy}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} />
          </label>
          <label className="asb-field"><span>{t("codex.identity.website")}</span>
            <Input type="url" value={draft.websiteUrl} disabled={busy} placeholder={t("codex.optional")}
              onChange={(event) => setDraft((current) => ({ ...current, websiteUrl: event.target.value }))} />
          </label>
          <ProviderNotesField busy={busy} value={draft.notes}
            onChange={(notes) => setDraft((current) => ({ ...current, notes }))} />
        </div>
      </div>
    </SettingsGroup>
  );
}
