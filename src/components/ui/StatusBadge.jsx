import React from "react";

/**
 * Enterprise SaaS StatusBadge Component
 * Semantic color badges for ERP stages, orders, stock alerts, and statuses.
 */
export default function StatusBadge({
  status,
  variant,
  dot = true,
  size = "md",
  className = "",
}) {
  // Infer variant from common manufacturing status keywords if not explicitly provided
  const resolvedVariant = (() => {
    if (variant) return variant;
    const s = String(status || "").toLowerCase().trim();
    if (["active", "completed", "passed", "paid", "in-stock", "approved", "delivered"].includes(s))
      return "success";
    if (["pending", "in-progress", "in progress", "wip", "processing", "low stock", "partially paid"].includes(s))
      return "warning";
    if (["cancelled", "failed", "rejected", "out of stock", "overdue", "damaged"].includes(s))
      return "danger";
    if (["draft", "planned", "scheduled", "ordered"].includes(s))
      return "info";
    if (["job work", "outsourced", "under inspection"].includes(s))
      return "purple";
    return "neutral";
  })();

  const sizeClasses = {
    sm: "px-2 py-0.5 text-[10px] gap-1",
    md: "px-2.5 py-1 text-[11px] gap-1.5",
    lg: "px-3 py-1.5 text-xs gap-2",
  };

  const variantStyles = {
    success: {
      badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25",
      dot: "bg-emerald-500",
    },
    warning: {
      badge: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25",
      dot: "bg-amber-500",
    },
    danger: {
      badge: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/25",
      dot: "bg-rose-500",
    },
    info: {
      badge: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/25",
      dot: "bg-blue-500",
    },
    purple: {
      badge: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/25",
      dot: "bg-purple-500",
    },
    neutral: {
      badge: "bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)]",
      dot: "bg-[var(--text-muted)]",
    },
  };

  const currentStyle = variantStyles[resolvedVariant] || variantStyles.neutral;

  return (
    <span
      className={`inline-flex items-center font-extrabold uppercase tracking-wider rounded-full border select-none ${
        sizeClasses[size] || sizeClasses.md
      } ${currentStyle.badge} ${className}`}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${currentStyle.dot} ${
            resolvedVariant === "warning" || resolvedVariant === "success" ? "animate-pulse" : ""
          }`}
        />
      )}
      <span>{status}</span>
    </span>
  );
}
