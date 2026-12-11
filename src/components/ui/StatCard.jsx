import React from "react";

/**
 * Enterprise SaaS StatCard Component
 * High-visibility metric card with responsive layout, subtle borders and optional click filter.
 */
export default function StatCard({
  title,
  value,
  subtitle = "",
  icon = null,
  trend = null,
  trendDirection = "up",
  color = "blue",
  accent: accentProp = null,
  active = false,
  onClick = null,
  className = "",
}) {
  const colorAccents = {
    blue: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20",
    primary: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20",
    orange: "text-orange-600 dark:text-orange-400 bg-orange-500/10 border-orange-500/20",
    emerald: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    purple: "text-purple-600 dark:text-purple-400 bg-purple-500/10 border-purple-500/20",
    rose: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20",
    amber: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
  };

  const accent = colorAccents[accentProp || color] || colorAccents.blue;

  return (
    <div
      onClick={onClick}
      className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 text-left select-none
        bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm
        ${
          onClick
            ? "cursor-pointer hover:border-[var(--primary)] hover:shadow-md active:scale-[0.99]"
            : ""
        }
        ${
          active
            ? "ring-2 ring-[var(--primary)] border-[var(--primary)] shadow-md"
            : ""
        }
        ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <span className="text-[11px] font-black uppercase tracking-wider text-[var(--text-secondary)] block truncate">
            {title}
          </span>
          <div className="text-xl sm:text-2xl font-black text-[var(--text-primary)] tracking-tight">
            {value}
          </div>
        </div>

        {icon && (
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-base sm:text-lg border ${accent}`}
          >
            {icon}
          </div>
        )}
      </div>

      {(subtitle || trend) && (
        <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px]">
          {subtitle && (
            <span className="text-[var(--text-muted)] font-medium truncate">
              {subtitle}
            </span>
          )}
          {trend && (
            <span
              className={`font-black flex items-center gap-0.5 ml-auto ${
                trendDirection === "up"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              <span>{trendDirection === "up" ? "↑" : "↓"}</span>
              <span>{trend}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
