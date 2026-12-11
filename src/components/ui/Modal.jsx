import { useEffect, useId } from "react";

/**
 * Enterprise SaaS Accessible Modal Component
 * Backdrop blur, ESC key dismiss, body scroll lock, sticky header & footer.
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle = "",
  children,
  footer = null,
  size = "lg",
  closeDisabled = false,
  className = "",
}) {
  const titleId = useId();

  // ESC key listener & body scroll lock
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(e) {
      if (e.key === "Escape" && !closeDisabled) onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose, closeDisabled]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
    "2xl": "max-w-5xl",
    full: "max-w-[95vw] h-[90vh]",
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
    >
      {/* Click backdrop to close */}
      <div
        className="fixed inset-0 -z-10"
        onClick={() => {
          if (!closeDisabled) onClose();
        }}
        aria-hidden="true"
      />

      <div
        className={`relative w-full rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-left
          bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)]
          animate-in zoom-in-95 duration-200 ${sizeClasses[size] || sizeClasses.lg} ${className}`}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-4 sm:p-6 border-b border-[var(--border-subtle)] flex-shrink-0">
          <div className="min-w-0 pr-4">
            <h2 id={titleId} className="text-base sm:text-lg font-black text-[var(--text-primary)] tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--text-secondary)] font-medium mt-0.5">
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={closeDisabled}
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-xl flex items-center justify-center border transition-colors cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] border-[var(--border-color)] flex-shrink-0"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {children}
        </div>

        {/* Optional Footer */}
        {footer && (
          <div className="p-4 sm:p-5 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 flex items-center justify-end gap-2.5 flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
