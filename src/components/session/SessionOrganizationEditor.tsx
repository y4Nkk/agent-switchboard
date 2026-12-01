import { useEffect, useId, useState } from "react";
import type { SessionMeta, SessionOrganizationChange } from "../../api/client";
import { useI18n } from "../../i18n";
import { AppDialog } from "../AppDialog";
import { Button } from "../Button";
import { Input } from "../Input";
import { SettingsGroup, SettingsRow } from "../SettingsLayout";
import { Tooltip } from "../Tooltip";
import { SessionTagInput } from "./SessionTagInput";
import type { SessionOrganization } from "./use-session-organization";
import { useUnsavedChanges } from "../useUnsavedChanges";

export function SessionOrganizationEditor({ session, organization, disabled, onClose }: {
  session: SessionMeta; organization: SessionOrganization; disabled: boolean; onClose: () => void;
}) {
  const { t } = useI18n();
  const [alias, setAlias] = useState(session.alias ?? "");
  const [tags, setTags] = useState(session.tags);
  const [submitted, setSubmitted] = useState(false);
  const id = useId();
  const savedTags = JSON.stringify(session.tags);
  useEffect(() => setAlias(session.alias ?? ""), [session.alias]);
  useEffect(() => setTags(JSON.parse(savedTags) as string[]), [savedTags]);
  const busy = disabled || organization.busy;
  const leave = useUnsavedChanges(alias.trim() !== (session.alias ?? "") || JSON.stringify(tags) !== savedTags, busy);
  const save = (change: SessionOrganizationChange) => {
    setSubmitted(true);
    void organization.save([session], change);
  };
  return <AppDialog title={t("sessions.organize.heading")} busy={organization.busy} onClose={() => leave.request(onClose)}>
    <SettingsGroup title={t("sessions.organize.details")} description={t("sessions.organize.note")}>
      <SettingsRow label={<label htmlFor={`${id}-alias`}>{t("sessions.organize.alias")}</label>}
        descriptionId={`${id}-original`} description={
          <Tooltip asChild label={session.title}>
            <span className="asb-session-original-title">{t("sessions.organize.original", { title: session.title })}</span>
          </Tooltip>
        } field={<Input id={`${id}-alias`} aria-describedby={`${id}-original`} value={alias} maxLength={120}
          disabled={busy} onChange={(event) => setAlias(event.target.value)} />}>
        <Button variant="secondary" disabled={busy || alias.trim() === (session.alias ?? "")}
          onClick={() => save({ kind: "alias", alias: alias.trim() || null })}>{t("sessions.organize.saveAlias")}</Button>
      </SettingsRow>
      <SettingsRow label={t("sessions.organize.tags")} labelId={`${id}-tags`}
        field={<SessionTagInput labelId={`${id}-tags`} tags={tags} onChange={setTags} disabled={busy} />}>
        <Button variant="secondary" disabled={busy || JSON.stringify(tags) === savedTags}
          onClick={() => save({ kind: "setTags", tags })}>{t("sessions.organize.saveTags")}</Button>
      </SettingsRow>
      {submitted && organization.status && <p className="asb-scope-note" role="status">{organization.status}</p>}
      {submitted && organization.error && <p className="asb-warn-text" role="alert">{organization.error}</p>}
    </SettingsGroup>
    {leave.confirmation}
  </AppDialog>;
}
