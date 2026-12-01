import { useId, type ComponentPropsWithRef, type ReactNode } from "react";

export function SettingsLayout({ className, ...props }: ComponentPropsWithRef<"div">) {
  return <div {...props} className={["asb-settings-layout", className].filter(Boolean).join(" ")} />;
}

export function SettingsGroup({ title, titleAction, description, actions, busy, className, children }: {
  title: ReactNode;
  titleAction?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  busy?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const heading = useId();
  const headingTitle = <h3 className="asb-section-title" id={heading}>{title}</h3>;
  return (
    <section className={["asb-settings-group", className].filter(Boolean).join(" ")}
      aria-labelledby={heading} aria-busy={busy || undefined}>
      <div className="asb-settings-group-heading">
        <div className="asb-settings-row-copy">
          {titleAction ? <div className="asb-settings-group-title">{headingTitle}{titleAction}</div> : headingTitle}
          {description && <div className="asb-settings-row-description">{description}</div>}
        </div>
        {actions && <div className="asb-settings-group-actions">{actions}</div>}
      </div>
      {children != null && <div className="asb-settings-group-body">{children}</div>}
    </section>
  );
}

export function SettingsRow({ label, description, labelId, descriptionId, field, details, wide, children }: {
  label: ReactNode;
  description?: ReactNode;
  labelId?: string;
  descriptionId?: string;
  field?: ReactNode;
  details?: ReactNode;
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="asb-settings-row" data-wide={wide || undefined}>
      <div className="asb-settings-row-copy">
        <div className="asb-settings-row-label"><span id={labelId}>{label}</span></div>
        {description && <div id={descriptionId} className="asb-settings-row-description">{description}</div>}
      </div>
      {field && <div className="asb-settings-row-field">{field}</div>}
      {children != null && <div className="asb-settings-row-controls">{children}</div>}
      {details && <div className="asb-settings-row-details">{details}</div>}
    </div>
  );
}
