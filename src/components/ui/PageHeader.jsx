import React from "react";
import Button from "./Button";

/**
 * Enterprise SaaS PageHeader Component
 * Standardized header across all 35+ ERP screens with responsive action buttons and metadata.
 */
export default function PageHeader({
  title,
  subtitle = "",
  description = "",
  badge = null,
  category = "",
  primaryAction = null,
  secondaryActions = null,
  actions = null,
  children = null,
  className = "",
}) {
  const effectiveSubtitle = subtitle || description;
  return (
    <div
      className={`flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1 border-b border-[var(--border-subtle)] text-left ${className}`}
    >
      <div className="space-y-0.5 min-w-0">
        {category && (
          <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-[var(--primary)] block">
            {category}
          </span>
        )}

        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] tracking-tight">
            {title}
          </h1>
          {badge && <div className="flex-shrink-0">{badge}</div>}
        </div>

        {effectiveSubtitle && (
          <p className="text-xs text-[var(--text-secondary)] font-medium max-w-3xl leading-relaxed">
            {effectiveSubtitle}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2.5 flex-wrap self-start md:self-auto flex-shrink-0">
        {secondaryActions}
        {actions}

        {primaryAction && (
          typeof primaryAction === "object" && primaryAction.label ? (
            <Button
              variant={primaryAction.variant || "primary"}
              size={primaryAction.size || "md"}
              icon={primaryAction.icon || <span>+</span>}
              onClick={primaryAction.onClick}
              loading={primaryAction.loading}
              disabled={primaryAction.disabled}
            >
              {primaryAction.label}
            </Button>
          ) : (
            primaryAction
          )
        )}

        {children}
      </div>
    </div>
  );
}
