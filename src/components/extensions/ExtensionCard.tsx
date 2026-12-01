import type { ReactNode } from "react";

export function ExtensionCard({ title, metadata, status, description, children, controls, actions }: {
  title: ReactNode;
  metadata?: ReactNode;
  status?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  controls?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <li className="asb-ext-card">
      <div className="asb-ext-card-body">
        <div className="asb-ext-card-heading">
          <h3 className="asb-section-title">{title}</h3>
          {metadata}
          {status && <div className="asb-ext-card-status">{status}</div>}
        </div>
        {description && <p className="asb-ext-card-description">{description}</p>}
        {children}
      </div>
      <div className="asb-ext-card-footer">
        {controls}
        <div className="asb-ext-card-actions">{actions}</div>
      </div>
    </li>
  );
}
