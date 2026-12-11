import React from "react";

/**
 * Enterprise SaaS Select Dropdown Component
 * Theme-aware native select with custom chevron indicator and validation states.
 */
export default function Select({
  label,
  id,
  name,
  value,
  onChange,
  options = [],
  placeholder = "",
  error = "",
  helperText = "",
  required = false,
  disabled = false,
  className = "",
  containerClassName = "",
  ...props
}) {
  const selectId = id || name || `select-${Math.random().toString(36).substr(2, 9)}`;

  return (
    <div className={`flex flex-col gap-1 text-left ${containerClassName}`}>
      {label && (
        <label
          htmlFor={selectId}
          className="text-[11px] font-black uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1"
        >
          <span>{label}</span>
          {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        <select
          id={selectId}
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          disabled={disabled}
          className={`w-full px-3.5 py-2 pr-9 rounded-xl text-xs font-semibold appearance-none transition-all duration-150 outline-none cursor-pointer
            bg-[var(--bg-surface)] text-[var(--text-primary)] border
            ${
              error
                ? "border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                : "border-[var(--border-color)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15"
            }
            disabled:opacity-50 disabled:cursor-not-allowed
            ${className}`}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt, index) => {
            const isObj = typeof opt === "object" && opt !== null;
            const val = isObj ? opt.value : opt;
            const lbl = isObj ? opt.label : opt;
            return (
              <option key={`${val}-${index}`} value={val} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                {lbl}
              </option>
            );
          })}
        </select>

        <span className="absolute right-3 text-[var(--text-muted)] pointer-events-none flex items-center">
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
              clipRule="evenodd"
            />
          </svg>
        </span>
      </div>

      {error ? (
        <p className="text-[11px] font-bold text-rose-500 flex items-center gap-1 mt-0.5">
          <span>⚠️</span>
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p className="text-[11px] font-medium text-[var(--text-muted)] mt-0.5">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
