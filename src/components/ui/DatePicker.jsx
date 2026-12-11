import React from "react";

/**
 * Enterprise SaaS DatePicker Component
 * Theme-aware input wrapper for date and date-range inputs.
 */
export default function DatePicker({
  label,
  value,
  onChange,
  error = "",
  helperText = "",
  min = undefined,
  max = undefined,
  required = false,
  disabled = false,
  id = undefined,
  className = "",
  ...props
}) {
  const inputId = id || (label ? `date-${label.toLowerCase().replace(/\s+/g, "-")}` : undefined);

  return (
    <div className={`space-y-1.5 text-left ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[11px] font-black uppercase tracking-wider text-[var(--text-secondary)]"
        >
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative">
        <input
          id={inputId}
          type="date"
          value={value}
          onChange={onChange}
          min={min}
          max={max}
          required={required}
          disabled={disabled}
          className={`w-full px-3.5 py-2 rounded-xl text-xs font-mono font-medium transition-all duration-150
            bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-primary)]
            focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent
            disabled:opacity-50 disabled:cursor-not-allowed
            ${error ? "!border-rose-500 focus:!ring-rose-500" : ""}`}
          {...props}
        />
      </div>

      {error ? (
        <p className="text-[11px] font-semibold text-rose-500 flex items-center gap-1 mt-1">
          <span>⚠️</span> {error}
        </p>
      ) : helperText ? (
        <p className="text-[11px] text-[var(--text-muted)] font-medium mt-1">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
