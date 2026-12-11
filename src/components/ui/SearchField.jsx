import { useId } from "react";

/**
 * Enterprise SaaS SearchField Component
 * Standardized search input with search icon, clear button, and accessible keyboard shortcut indicator.
 */
export default function SearchField({
  value,
  onChange,
  placeholder = "Search...",
  onClear = null,
  className = "",
  autoFocus = false,
  id = undefined,
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  return (
    <div className={`relative flex items-center min-w-[200px] w-full sm:w-72 ${className}`}>
      <span className="absolute left-3 text-[var(--text-muted)] pointer-events-none flex items-center">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </span>

      <input
        id={inputId}
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full pl-9 pr-8 py-2 rounded-xl text-xs font-medium transition-all duration-150
          bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-muted)]
          focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent"
      />

      {value ? (
        <button
          type="button"
          onClick={() => {
            if (onClear) onClear();
            else if (onChange) onChange({ target: { value: "" } });
          }}
          className="absolute right-2.5 p-0.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] transition"
          title="Clear search"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-3.5 h-3.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}
