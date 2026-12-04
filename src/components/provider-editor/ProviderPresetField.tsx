import { Autocomplete, Button as AriaButton, Input, Menu, MenuItem, MenuTrigger, Popover, Pressable, SearchField,
  Text, useFilter } from "react-aria-components";
import type { AppKind } from "../../api/client";
import { providerCatalog, providerPresets, type ProviderPreset } from "../../lib/provider-catalog";
import { useI18n } from "../../i18n";
import { useDialogFieldPopup } from "../AppDialog";
import { Button } from "../Button";
import { ChevronDownIcon, CloseIcon, SearchIcon } from "../icons";
import { Tooltip } from "../Tooltip";

export function ProviderPresetField({ app, disabled, onSelect }: {
  app: AppKind; disabled: boolean; onSelect: (preset: ProviderPreset) => void;
}) {
  const { t } = useI18n();
  const { contains } = useFilter({ sensitivity: "base" });
  const popup = useDialogFieldPopup(disabled);
  const label = t("providerSetup.preset");
  const searchLabel = t("providerSetup.presetSearch");
  const clearLabel = t("common.clearSearch");
  return <div className="asb-field">
    <span>{label}</span>
    <MenuTrigger isOpen={popup.open} onOpenChange={popup.onOpenChange}>
      <Pressable isDisabled={popup.disabled}>
        <Button variant="unstyled" className="asb-select-trigger" aria-label={label} disabled={popup.disabled} data-placeholder>
          <span className="asb-select-value">{t("providerSetup.presetPlaceholder")}</span>
          <span className="asb-select-chevron" aria-hidden="true"><ChevronDownIcon /></span>
        </Button>
      </Pressable>
      <Popover className="asb-action-menu asb-provider-preset-popover" offset={4} UNSTABLE_portalContainer={popup.container}>
        <Autocomplete filter={(text, query) => contains(text, query.trim())}>
          <SearchField autoFocus aria-label={searchLabel} className="asb-search-input asb-provider-preset-search">
            {({ isEmpty }) => <>
              <span className="asb-search-input-icon" aria-hidden="true"><SearchIcon /></span>
              <Input className="asb-input" placeholder={searchLabel} autoComplete="off" />
              {!isEmpty && <Tooltip label={clearLabel}>
                <AriaButton slot="clear" aria-label={clearLabel}
                  render={(props) => <Button variant="icon" size="compact" {...props} />}><CloseIcon /></AriaButton>
              </Tooltip>}
            </>}
          </SearchField>
          <Menu aria-label={label} className="asb-provider-preset-options" items={providerPresets(app)}
            renderEmptyState={() => <div className="asb-provider-preset-empty">{t("providerSetup.presetEmpty")}</div>}>
            {(preset) => <MenuItem id={preset.id} textValue={`${preset.name} ${preset.id} ${preset.endpoint}`}
              className="asb-action-menu-item asb-provider-preset-option" onAction={() => onSelect(preset)}>
              <Text slot="label">{preset.name}</Text>
              <Text slot="description" className="asb-provider-preset-endpoint">{preset.endpoint}</Text>
            </MenuItem>}
          </Menu>
        </Autocomplete>
        <div className="asb-provider-preset-date">{t("providerSetup.catalogDate", { date: providerCatalog.generatedAt })}</div>
      </Popover>
    </MenuTrigger>
  </div>;
}
