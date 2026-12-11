import React from "react";

/**
 * Enterprise SaaS FormSection Component
 * Visual divider grouping related form fields with clear title, subtitle, and badge.
 */
export default function FormSection({
  title,
  description = "",
  badge = null,
  children,
  className = "",
}) {
  return (
    <div className={`p-4 sm:p-5 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] space-y-4 text-left ${className}`}>
      <div className="border-b border-[var(--border-subtle)] pb-3 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-black text-[var(--text-primary)] tracking-tight">
              {title}
            </h3>
            {badge && <span>{badge}</span>}
          </div>
          {description && (
            <p className="text-xs text-[var(--text-secondary)] font-medium mt-0.5">
              {description}
            </p>
          )}
        </div>
      </div>
      <div>{children}</div>
    </div>
  );
}
