import React from "react";

/**
 * Enterprise SaaS LoadingSkeleton Component
 * Provides clean shimmer placeholders during async data fetch.
 */
export default function LoadingSkeleton({
  type = "table",
  count = 3,
  rows = null,
  className = "",
}) {
  const items = Array.from({ length: rows ?? count });

  if (type === "stat") {
    return (
      <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ${className}`}>
        {items.map((_, i) => (
          <div
            key={i}
            className="p-5 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] animate-pulse space-y-3"
          >
            <div className="flex justify-between items-center">
              <div className="h-3 w-24 bg-[var(--bg-secondary)] rounded-md" />
              <div className="h-8 w-8 bg-[var(--bg-secondary)] rounded-xl" />
            </div>
            <div className="h-7 w-20 bg-[var(--bg-secondary)] rounded-md" />
            <div className="h-2.5 w-32 bg-[var(--bg-secondary)] rounded-md" />
          </div>
        ))}
      </div>
    );
  }

  if (type === "card") {
    return (
      <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 ${className}`}>
        {items.map((_, i) => (
          <div
            key={i}
            className="p-5 rounded-3xl border border-[var(--border-color)] bg-[var(--bg-surface)] animate-pulse space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-[var(--bg-secondary)] rounded-2xl flex-shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-4 w-3/4 bg-[var(--bg-secondary)] rounded-md" />
                <div className="h-3 w-1/2 bg-[var(--bg-secondary)] rounded-md" />
              </div>
            </div>
            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="h-3 w-full bg-[var(--bg-secondary)] rounded-md" />
              <div className="h-3 w-2/3 bg-[var(--bg-secondary)] rounded-md" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Default: Table skeleton
  return (
    <div
      className={`rounded-3xl border border-[var(--border-color)] bg-[var(--bg-surface)] overflow-hidden shadow-sm animate-pulse ${className}`}
    >
      <div className="p-4 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] flex gap-4">
        <div className="h-4 w-1/4 bg-[var(--border-color)] rounded-md" />
        <div className="h-4 w-1/4 bg-[var(--border-color)] rounded-md" />
        <div className="h-4 w-1/4 bg-[var(--border-color)] rounded-md" />
        <div className="h-4 w-1/4 bg-[var(--border-color)] rounded-md" />
      </div>
      <div className="divide-y divide-[var(--border-subtle)]">
        {items.map((_, i) => (
          <div key={i} className="p-4 flex gap-4 items-center">
            <div className="h-3.5 w-1/4 bg-[var(--bg-secondary)] rounded-md" />
            <div className="h-3.5 w-1/4 bg-[var(--bg-secondary)] rounded-md" />
            <div className="h-3.5 w-1/4 bg-[var(--bg-secondary)] rounded-md" />
            <div className="h-3.5 w-1/4 bg-[var(--bg-secondary)] rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
