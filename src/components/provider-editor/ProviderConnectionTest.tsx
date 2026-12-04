import { useMemo } from "react";
import type {
  ProviderConnectionOptions,
  ProviderRequestTarget,
  ResponsesOptions,
  UpstreamProtocol,
} from "../../api/client";
import { usesClaudeManagedAuth } from "../../api/claude-accounts";
import { useI18n } from "../../i18n";
import { SettingsGroup } from "../SettingsLayout";
import { ProviderTestContent } from "../ProviderTestPanel";

interface Props {
  app: import("../../api/shared").AppKind;
  baseUrl: string | null;
  connection?: ProviderConnectionOptions | null;
  apiKey: string;
  authentication?: import("../../api/shared").AuthenticationScheme | null;
  upstreamProtocol: UpstreamProtocol | null;
  /** Required exactly when the protocol is Responses, matching the backend contract. */
  responsesOptions: ResponsesOptions | null;
  defaultModel: string | null;
  active: boolean;
  leaving: boolean;
}

export function ProviderConnectionTest({
  app, baseUrl, connection, apiKey, authentication, upstreamProtocol, responsesOptions, defaultModel, active, leaving,
}: Props) {
  const { t } = useI18n();
  const valid = upstreamProtocol === "responses" ? responsesOptions !== null : responsesOptions === null;
  const target = useMemo<ProviderRequestTarget | null>(() =>
    baseUrl?.trim() && (apiKey.trim() || (app === "claude" && usesClaudeManagedAuth(connection))) && upstreamProtocol && valid ? {
      kind: "draft",
      connection: {
        app,
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
        ...(authentication ? { authentication } : {}),
        connection: connection ?? {},
        upstreamProtocol,
        responsesOptions,
        defaultModel: defaultModel?.trim() || null,
      },
    } : null,
  [app, baseUrl, connection, apiKey, authentication, upstreamProtocol, responsesOptions, defaultModel, valid]);
  return <SettingsGroup title={t("providers.editor.section.connectionTest")}>
    {(active || leaving) && <ProviderTestContent name={t("providers.test.draftName")}
      url={baseUrl?.trim() || null} target={target} active={active} leaving={leaving} />}
  </SettingsGroup>;
}
