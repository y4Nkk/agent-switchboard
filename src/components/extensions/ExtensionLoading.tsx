import { useI18n } from "../../i18n";

export function ExtensionLoading({ cards = false }: { cards?: boolean }) {
  const { t } = useI18n();
  return (
    <div className={cards ? "asb-ext-card-grid asb-ext-card-loading" : "asb-ext-loading"}
      role="status" aria-label={t("extensions.loading.aria")}>
      {Array.from({ length: 4 }, (_, index) => (
        <span key={index} className="asb-skeleton" aria-hidden="true" />
      ))}
    </div>
  );
}
