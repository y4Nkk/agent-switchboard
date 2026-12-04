import type { Icon as NavIcon } from "@phosphor-icons/react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import { useMessageState } from "../i18n/use-message-state";
import { isBrowserDevelopment } from "../lib/runtime";
import { PAGES, pageLabelKey, type Page } from "./navigation";
import { Button } from "../components/Button";
import { ConfirmSheet } from "../components/ConfirmSheet";
import { Tooltip } from "../components/Tooltip";
import { UpdateButton } from "../components/UpdateButton";
import type { ApplicationUpdateControl } from "./update-state";
import { SideNavIndicator } from "./SideNavIndicator";
import {
  ClientConfigurationIcon,
  ExtensionsIcon,
  FeedbackIcon,
  GatewayNavigationIcon,
  ProviderSwitchIcon,
  SessionsIcon,
  SettingsIcon,
  UsageNavigationIcon,
  CollapseNavigationIcon,
  ReloadIcon,
} from "../components/icons";

/** Icon per top-level page; the mapping sits beside the rail, its single
 * consumer, while the page list itself stays owned by navigation.ts. */
const PAGE_ICONS: Record<Page, NavIcon> = {
  providers: ProviderSwitchIcon,
  gateway: GatewayNavigationIcon,
  clientConfiguration: ClientConfigurationIcon,
  extensions: ExtensionsIcon,
  sessions: SessionsIcon,
  usage: UsageNavigationIcon,
  settings: SettingsIcon,
};

/** Workspaces in the scrollable group; settings is the pinned footer entry. */
const WORKSPACE_PAGES = PAGES.filter((page) => page !== "settings");
const FEEDBACK_URL = "https://github.com/y4Nkk/agent-switchboard/issues";

interface SideNavProps {
  page: Page;
  onPageChange: (page: Page) => void;
  collapsed: boolean | null;
  pending: boolean;
  onToggle: () => void;
  /** App owns the update task; navigation only forwards its snapshot. */
  update: ApplicationUpdateControl;
  onOpenUpdate: () => void;
}

/** Navigation stays mounted across width changes; its group scrolls independently.
 * Each list owns one indicator instance, so the pill only ever moves within
 * the list that holds the current page. */
export function SideNav({ page, onPageChange, collapsed, pending, onToggle, update, onOpenUpdate }: SideNavProps) {
  const { t } = useI18n();
  // A descendant's layout effect can run before the list ref attaches.
  // Publishing the node re-runs indicator setup once the container exists.
  const [group, setGroup] = useState<HTMLUListElement | null>(null);
  const [footer, setFooter] = useState<HTMLUListElement | null>(null);
  return (
    <aside className="asb-sidebar">
      <div className="asb-sidebar-top" data-tauri-drag-region>
        <Button variant="unstyled" className="asb-sidebar-toggle"
          aria-label={t(collapsed === null ? "shell.nav.retry" : collapsed ? "shell.nav.expand" : "shell.nav.collapse")}
          aria-expanded={collapsed === null ? undefined : !collapsed}
          aria-controls="asb-primary-navigation" disabled={pending} aria-busy={pending} onClick={onToggle}>
          {collapsed === null ? <ReloadIcon /> : (
            <span className="asb-sidebar-toggle-glyph" aria-hidden="true"><CollapseNavigationIcon /></span>
          )}
        </Button>
      </div>
      <nav id="asb-primary-navigation" className="asb-sidenav" aria-label={t("shell.nav.aria")}>
        <ul className="asb-sidenav-group" ref={setGroup}>
          {WORKSPACE_PAGES.map((item) => (
            <li key={item}>
              <SideNavButton label={t(pageLabelKey(item))} icon={PAGE_ICONS[item]}
                active={page === item} collapsed={collapsed === true}
                onSelect={() => onPageChange(item)} />
            </li>
          ))}
          <SideNavIndicator list={group} current={page === "settings" ? null : page} />
        </ul>
        <ul className="asb-sidenav-footer" ref={setFooter}>
          <li>
            <UpdateButton update={update} collapsed={collapsed === true} onOpen={onOpenUpdate} />
          </li>
          <li>
            <SideNavFeedback collapsed={collapsed === true} />
          </li>
          <li>
            <SideNavButton label={t(pageLabelKey("settings"))} icon={PAGE_ICONS.settings}
              active={page === "settings"} collapsed={collapsed === true}
              onSelect={() => onPageChange("settings")} />
          </li>
          <SideNavIndicator list={footer} current={page === "settings" ? page : null} />
        </ul>
      </nav>
    </aside>
  );
}

function SideNavFeedback({ collapsed }: { collapsed: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [linkError, setLinkError] = useMessageState();
  const openingRef = useRef(false);

  const openFeedback = async () => {
    if (openingRef.current) return;
    openingRef.current = true;
    setOpening(true);
    setLinkError(null);
    try {
      if (isBrowserDevelopment) window.open(FEEDBACK_URL, "_blank", "noopener,noreferrer");
      else await openUrl(FEEDBACK_URL);
      setOpen(false);
    } catch (error) {
      setLinkError(error);
    } finally {
      openingRef.current = false;
      setOpening(false);
    }
  };

  return <>
    <SideNavButton label={t("shell.feedback.label")} icon={FeedbackIcon} collapsed={collapsed}
      opensDialog onSelect={() => { setLinkError(null); setOpen(true); }} />
    {open && <ConfirmSheet title={t("shell.feedback.title")} confirmLabel={t("shell.feedback.open")}
      busy={opening} onConfirm={() => void openFeedback()} onCancel={() => setOpen(false)}>
      <p>{t("shell.feedback.prompt")}</p>
      {linkError && <div className="asb-fail-text" role="alert">
        {t("shell.feedback.openFailed")}
        <div>{linkError}</div>
      </div>}
    </ConfirmSheet>}
  </>;
}

function SideNavButton({ label, icon, active = false, collapsed, opensDialog = false, onSelect }: {
  label: string;
  icon: NavIcon;
  active?: boolean;
  collapsed: boolean;
  opensDialog?: boolean;
  onSelect: () => void;
}) {
  return (
    <Tooltip label={label} side="right" enabled={collapsed}>
      <Button
        variant="unstyled"
        className="asb-sidenav-item"
        aria-label={label}
        aria-current={active ? "page" : undefined}
        aria-haspopup={opensDialog ? "dialog" : undefined}
        onClick={onSelect}
      >
        <SideNavGlyph icon={icon} active={active} />
        <span className="asb-sidenav-label" aria-hidden="true">{label}</span>
      </Button>
    </Tooltip>
  );
}

function SideNavGlyph({ icon: Icon, active }: { icon: NavIcon; active: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const wasActive = useRef(active);
  useLayoutEffect(() => {
    const entering = active && !wasActive.current;
    wasActive.current = active;
    const node = ref.current;
    node?.toggleAttribute("data-entering", entering);
  }, [active]);
  return (
    <span ref={ref} className="asb-sidenav-glyph" aria-hidden="true">
      <Icon size={24} weight="regular" focusable="false" />
      <Icon size={24} weight="fill" focusable="false" />
    </span>
  );
}
