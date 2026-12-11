import React from "react";

/**
 * Enterprise SaaS Input Component
 * Theme-aware, with label, icon support, validation errors and helper text.
 */
export default function Input({
  label,
  id,
  name,
  type = "text",
  value,
  onChange,
  placeholder = "",
  error = "",
  helperText = "",
  required = false,
  disabled = false,
  icon = null,
  iconPosition = "left",
  className = "",
  containerClassName = "",
  ...props
}) {
  const inputId = id || name || `input-${Math.random().toString(36).substr(2, 9)}`;

  return (
    <div className={`flex flex-col gap-1 text-left ${containerClassName}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-[11px] font-black uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1"
        >
          <span>{label}</span>
          {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        {icon && iconPosition === "left" && (
          <span className="absolute left-3 text-[var(--text-muted)] pointer-events-none flex items-center">
            {icon}
          </span>
        )}

        <input
          id={inputId}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          className={`w-full px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-150 outline-none
            bg-[var(--bg-surface)] text-[var(--text-primary)] border
            ${
              error
                ? "border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                : "border-[var(--border-color)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15"
            }
            ${icon && iconPosition === "left" ? "pl-9" : ""}
            ${icon && iconPosition === "right" ? "pr-9" : ""}
            disabled:opacity-50 disabled:cursor-not-allowed
            placeholder:text-[var(--text-muted)]
            ${className}`}
          {...props}
        />

        {icon && iconPosition === "right" && (
          <span className="absolute right-3 text-[var(--text-muted)] pointer-events-none flex items-center">
            {icon}
          </span>
        )}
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
