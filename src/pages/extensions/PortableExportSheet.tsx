import { useId, useState } from "react";
import type { ExtensionListItem } from "../../api/client";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { AppDialog } from "../../components/AppDialog";
import { SettingsGroup, SettingsRow } from "../../components/SettingsLayout";
import { useI18n } from "../../i18n";
import type { ExtensionWorkspace } from "./useExtensionWorkspace";

export function PortableExportSheet({
  workspace: w,
  item,
}: {
  workspace: ExtensionWorkspace;
  item: ExtensionListItem;
}) {
  const { t } = useI18n();
  const [path, setPath] = useState("");
  const pathId = useId();
  return (
    <AppDialog title={t("extensions.export.title", { name: item.name })} busy={w.busy} onClose={w.nav.closeDialog}>
      <form
        className="asb-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (path.trim())
            void w.ext.exportPortable(item.id, path.trim()).then((saved) => {
              if (saved) w.nav.closeDialog();
            });
        }}
      >
        <SettingsGroup title={t("extensions.table.file")}>
          <SettingsRow label={<label htmlFor={pathId}>{t("extensions.export.pathLabel")}</label>}
            description={t("extensions.export.note")} descriptionId={`${pathId}-description`} field={
              <Input id={pathId} required aria-describedby={`${pathId}-description`}
                placeholder="D:\skills\docs-portable.json" value={path} disabled={w.busy}
                onChange={(event) => setPath(event.target.value)} />
            }>
            <Button variant="secondary" disabled={w.busy} onClick={w.nav.closeDialog}>{t("confirm.cancel")}</Button>
            <Button type="submit" variant="primary" disabled={w.writeBlocked || !path.trim()}>{t("extensions.export.submit")}</Button>
          </SettingsRow>
        </SettingsGroup>
      </form>
    </AppDialog>
  );
}
