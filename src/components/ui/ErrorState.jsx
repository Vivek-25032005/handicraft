import React from "react";
import Button from "./Button";

/**
 * Enterprise SaaS ErrorState Component
 * Clean and helpful error display with error icon, details, and optional retry action.
 */
export default function ErrorState({
  title = "Something went wrong",
  message = "An unexpected error occurred while loading this module. Please try again.",
  onRetry = null,
  retryLabel = "Try Again",
  className = "",
}) {
  return (
    <div
      className={`p-6 sm:p-8 rounded-2xl border bg-rose-500/5 border-rose-500/20 text-center max-w-md mx-auto my-6 space-y-3 ${className}`}
    >
      <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto text-xl font-bold border border-rose-500/20">
        ⚠️
      </div>
      <div className="space-y-1">
        <h4 className="text-sm font-black text-rose-600 dark:text-rose-400">
          {title}
        </h4>
        <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
          {message}
        </p>
      </div>
      {onRetry && (
        <div className="pt-2">
          <Button variant="danger" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
