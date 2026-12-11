import React from "react";
import Button from "./Button";

/**
 * Enterprise SaaS EmptyState Component
 * Displays helpful contextual fallback when searches, filters, or datasets return zero items.
 */
export default function EmptyState({
  icon = "📦",
  title = "No records found",
  message = "Try adjusting your search criteria, clearing active filters, or creating a new record.",
  description = "",
  actionLabel = "",
  onAction = null,
  actionIcon = null,
  action = null,
  className = "",
}) {
  const effectiveMessage = description || message;
  return (
    <div
      className={`p-8 sm:p-12 rounded-3xl border text-center flex flex-col items-center justify-center max-w-lg mx-auto my-4
        bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-center text-2xl mb-4 shadow-sm">
        {icon}
      </div>

      <h3 className="text-base font-black text-[var(--text-primary)] tracking-tight">
        {title}
      </h3>

      <p className="text-xs text-[var(--text-secondary)] font-medium max-w-sm mt-1.5 leading-relaxed">
        {effectiveMessage}
      </p>

      {action ? (
        <div className="mt-5">{action}</div>
      ) : (
        actionLabel && onAction && (
          <div className="mt-5">
            <Button
              variant="primary"
              size="sm"
              icon={actionIcon || <span>+</span>}
              onClick={onAction}
            >
              {actionLabel}
            </Button>
          </div>
        )
      )}
    </div>
  );
}
