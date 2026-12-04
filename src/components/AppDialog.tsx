import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type ReactNode, type Ref, type RefObject } from "react";
import { UNSAFE_PortalProvider } from "react-aria";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { useI18n } from "../i18n";
import { Button } from "./Button";
import { CloseIcon } from "./icons";
import { OverlayMotionContext } from "./overlay-motion";
import { ScrollArea } from "./ScrollArea";
import { TooltipPortalContext } from "./Tooltip";

interface Props {
  title: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
  navigation?: ReactNode;
  bodyViewportRef?: Ref<HTMLDivElement>;
  footer?: ReactNode;
  wide?: boolean;
  narrow?: boolean;
  tall?: boolean;
}

const AppDialogSuspensionContext = createContext(false);
export const DialogFieldPopupContext = createContext<{
  surface: RefObject<HTMLElement | null>;
  suspended: boolean;
  blockDismissal: () => () => void;
} | null>(null);

export function useDialogFieldScope(suspended: boolean) {
  const surface = useRef<HTMLElement>(null);
  const [dismissalLocks, setDismissalLocks] = useState(0);
  const blockDismissal = useCallback(() => {
    setDismissalLocks((count) => count + 1);
    return () => setDismissalLocks((count) => count - 1);
  }, []);
  const scope = useMemo(() => ({ surface, suspended, blockDismissal }), [suspended, blockDismissal]);
  return { scope, dismissalLocked: dismissalLocks > 0 };
}

export function useDialogFieldPopup(disabled: boolean, blocksDialogDismissal = false) {
  const dialog = useContext(DialogFieldPopupContext);
  const [popup, setPopup] = useState<{ container?: HTMLElement } | null>(null);
  const blocked = disabled || dialog?.suspended === true;
  const open = !blocked && popup !== null;
  useEffect(() => {
    if (blocked) setPopup(null);
  }, [blocked]);
  useLayoutEffect(() => {
    if (open && blocksDialogDismissal) return dialog?.blockDismissal();
  }, [open, blocksDialogDismissal, dialog]);
  const onOpenChange = (nextOpen: boolean) => {
    setPopup(nextOpen && !blocked ? { container: dialog?.surface.current ?? undefined } : null);
  };
  return { open, onOpenChange, container: popup?.container, disabled: blocked };
}

export function AppDialogSuspension({ suspended, children }: {
  suspended: boolean;
  children: ReactNode;
}) {
  const parentSuspended = useContext(AppDialogSuspensionContext);
  return (
    <AppDialogSuspensionContext.Provider value={parentSuspended || suspended}>
      {children}
    </AppDialogSuspensionContext.Provider>
  );
}

/**
 * The app's modal wrapper. Structure and geometry belong to the `.asb-dialog*`
 * skeleton in styles/base/overlays.css — this component only supplies React
 * Aria's focus isolation, the title slot and the close affordance, so every
 * dialog in the app lands on one anatomy and one of three widths.
 */
export function AppDialog({
  title, busy, onClose, children, navigation, bodyViewportRef, footer, wide = false, narrow = false, tall = false,
}: Props) {
  const suspended = useContext(AppDialogSuspensionContext);
  const animate = useContext(OverlayMotionContext);
  const { t } = useI18n();
  const { scope, dismissalLocked } = useDialogFieldScope(suspended);
  const { surface } = scope;
  const dismissable = !busy && !suspended && !dismissalLocked;
  const width = wide ? " is-wide" : narrow ? " is-narrow" : "";
  return (
    <ModalOverlay
      isOpen
      isDismissable={dismissable}
      isKeyboardDismissDisabled={!dismissable}
      onOpenChange={(open) => {
        if (!open && dismissable) onClose();
      }}
      aria-hidden={suspended || undefined}
      data-overlay-motion={animate || undefined}
      className={`asb-dialog-backdrop${suspended ? " is-suspended" : ""}`}
    >
      <Modal className={`asb-dialog${width}${tall ? " is-tall" : ""}`}>
        <Dialog ref={surface} aria-label={title} aria-busy={busy} className="asb-dialog-surface">
          <DialogFieldPopupContext.Provider value={scope}>
            <TooltipPortalContext.Provider value={surface}>
              <header className="asb-dialog-heading">
                <Heading slot="title" className="asb-dialog-title">
                  {title}
                </Heading>
                <Button variant="icon" disabled={!dismissable} aria-label={t("window.closeDialog")} onClick={onClose}>
                  <CloseIcon />
                </Button>
              </header>
              {/* Menus belong to the dialog's focus scope, outside the scrolling body. */}
              <UNSAFE_PortalProvider getContainer={() => surface.current}>
                {navigation && <div className="asb-dialog-navigation">{navigation}</div>}
                <ScrollArea className="asb-dialog-body" aria-label={title} viewportRef={bodyViewportRef}>
                  {children}
                </ScrollArea>
                {footer && <footer className="asb-dialog-footer">{footer}</footer>}
              </UNSAFE_PortalProvider>
            </TooltipPortalContext.Provider>
          </DialogFieldPopupContext.Provider>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
