import { useId, useState } from "react";
import { useI18n, type TFunction } from "../../i18n";
import { claudeOptions } from "../../lib/provider-drafts";
import { catalogModel, providerPreset, type CatalogModel } from "../../lib/provider-catalog";
import { formatCompactTokenCount } from "../../lib/token-format";
import { Button } from "../Button";
import { FactList, type FactListRow } from "../FactList";
import { Input } from "../Input";
import { SettingsGroup, SettingsRow } from "../SettingsLayout";
import { ModelCatalogCard } from "./ModelCatalogCard";
import { ModelPickerDialog, type PickerCandidate } from "./ModelPickerDialog";
import { ProviderModelPricing } from "./ProviderModelPricing";
import type { ProviderEditorState } from "./useProviderEditor";

function catalogSpecs(model: CatalogModel | undefined, t: TFunction): FactListRow[] {
  if (!model) return [];
  return [
    { label: t("codex.model.contextWindow"), tokens: model.contextWindow },
    { label: t("codex.model.maxOutput"), tokens: model.maxOutputTokens },
  ].flatMap<FactListRow>(({ label, tokens }) => tokens === null ? [] : [{
    label, value: formatCompactTokenCount(tokens), format: "number",
  }]);
}

export function ClaudeModelCatalog({ editor, busy, active }: { editor: ProviderEditorState; busy: boolean; active: boolean }) {
  const { t } = useI18n();
  const { draft, setDraft, connection } = editor;
  const [pending, setPending] = useState("");
  const [picking, setPicking] = useState(false);
  const id = useId();
  const preset = draft.upstreamProtocol ? providerPreset(draft.baseUrl, draft.upstreamProtocol) : undefined;
  const catalogMatch = (model: string) => draft.baseUrl && draft.upstreamProtocol
    ? catalogModel(draft.baseUrl, draft.upstreamProtocol, model) : undefined;
  const models = [...new Set([...(draft.model ? [draft.model] : []),
    ...(draft.modelOptions?.kind === "claude" ? draft.modelOptions.availableModels ?? [] : [])])];
  const suggestions = [...new Map([
    ...(connection.models ?? []).map((model) => [model.id, model.id] as const),
    ...(preset?.models.map((model) => [model.id, model.name] as const) ?? []),
  ])];
  const candidates: PickerCandidate[] = suggestions.map(([model]) => {
    const known = catalogMatch(model);
    if (!known) return { id: model };
    const hint = [known.contextWindow ? `${formatCompactTokenCount(known.contextWindow)} ${t("codex.model.contextWindow")}` : null,
      known.reasoning ? t("codex.capability.reasoning") : null, known.images ? t("codex.model.imageInput") : null]
      .filter(Boolean).join(" · ");
    return hint ? { id: model, hint } : { id: model };
  });
  const add = () => {
    const model = pending.trim();
    if (!model) return;
    setDraft((current) => ({ ...current, model: current.model || model,
      modelOptions: claudeOptions(current.modelOptions, { availableModels: [...new Set([
        ...(current.modelOptions?.kind === "claude" ? current.modelOptions.availableModels ?? [] : []), model,
      ])] }),
    }));
    setPending("");
  };
  return <SettingsGroup title={t("providerSetup.catalog")} actions={<>
    <Button variant="secondary" disabled={busy || connection.modelsBusy || !connection.baseUrl || !!connection.modelsEndpointError}
      onClick={() => void connection.fetchModels([]).then((models) => {
        if (models !== null) setPicking(true);
      })}>{t("providerEditor.fetchModels")}</Button>
    <ProviderModelPricing endpoint={draft.baseUrl} protocol={draft.upstreamProtocol} connection={draft.connection}
      models={models} primary={draft.model} disabled={busy || !active} />
  </>}>
    <SettingsRow label={t("providerSetup.addModel")} field={<>
        <Input data-provider-model-entry="" aria-label={t("providerSetup.addModel")} code list={id} value={pending} disabled={busy}
          onChange={(event) => setPending(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); add(); } }} />
        <datalist id={id}>{suggestions.map(([model, name]) => <option key={model} value={model} label={name} />)}</datalist>
      </>}>
        <Button variant="secondary" disabled={busy || !pending.trim()} onClick={add}>{t("providerSetup.add")}</Button>
    </SettingsRow>
    {connection.modelsError && <p className="asb-field-error" role="alert">{connection.modelsError}</p>}
    {connection.modelsEndpointError && <p className="asb-field-help">{connection.modelsEndpointError}</p>}
    {models.length ? <div className="asb-model-catalog-grid">
      {models.map((model) => {
        const specs = catalogSpecs(catalogMatch(model), t);
        return <ModelCatalogCard key={model} app="claude" model={model} primary={model === draft.model} busy={busy}
          sourceLabel={specs.length > 0 ? t("providerSetup.catalogSpecs") : undefined}
          onPrimary={() => setDraft((current) => ({ ...current, model }))}
          onRemove={() => setDraft((current) => ({ ...current,
            model: current.model === model ? null : current.model,
            modelOptions: claudeOptions(current.modelOptions, { availableModels: models.filter((item) => item !== model) }),
          }))}>
          {specs.length > 0 && <FactList rows={specs} />}
        </ModelCatalogCard>;
      })}
    </div> : <p className="asb-field-help">{t("providerSetup.noModels")}</p>}
    {picking && <ModelPickerDialog title={t("providerSetup.pickerTitle")} candidates={candidates} busy={busy}
      selected={new Set(models)}
      onApply={(ids) => setDraft((current) => ({ ...current,
        model: current.model && ids.has(current.model) ? current.model : ids.size ? [...ids][0] : null,
        modelOptions: claudeOptions(current.modelOptions, { availableModels: [...ids] }),
      }))} onClose={() => setPicking(false)} />}
  </SettingsGroup>;
}
