import React, { useState, useRef, useEffect } from "react";
import { useTheme } from "../context/ThemeContext";

/**
 * ThemeToggle Component
 * Displays a single theme button that reveals two buttons (Light & Dark) on click.
 */
export default function ThemeToggle({ className = "" }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Close dropdown when clicking outside or pressing Escape
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const isDark = resolvedTheme === "dark";

  return (
    <div className={`relative inline-block ${className}`} ref={containerRef}>
      {/* ── Single Trigger Button ── */}
      <button
        type="button"
        id="theme-toggle-btn"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label={`Theme options. Current: ${isDark ? "Dark" : "Light"} mode.`}
        title={`Theme: ${isDark ? "Dark" : "Light"} (Click to choose)`}
        className="h-9 px-3 rounded-xl flex items-center gap-2 border transition-all duration-200 cursor-pointer shadow-sm
          bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] border-[var(--border-color)] text-[var(--text-primary)]
          focus:outline-none focus:ring-2 focus:ring-[var(--primary)] select-none"
      >
        {isDark ? (
          <span className="flex items-center text-amber-400 text-sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="w-4 h-4 text-amber-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </span>
        ) : (
          <span className="flex items-center text-blue-600 text-sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="w-4 h-4 text-blue-600">
              <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          </span>
        )}
        <span className="text-xs font-bold capitalize hidden sm:inline">
          {isDark ? "Dark" : "Light"}
        </span>
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          className={`w-3.5 h-3.5 text-[var(--text-secondary)] transition-transform duration-200 ${
            isOpen ? "rotate-180" : "rotate-0"
          }`}
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {/* ── Two Buttons Revealed On Click ── */}
      {isOpen && (
        <div
          role="menu"
          aria-label="Theme options"
          className="absolute right-0 mt-2 w-44 rounded-2xl shadow-xl border p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150
            bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)]"
        >
          <div className="px-2 py-1 text-[10px] font-black tracking-wider uppercase text-[var(--text-secondary)]">
            Select Theme
          </div>

          <div className="flex flex-col gap-1 mt-0.5">
            {/* Button 1: Light Mode */}
            <button
              type="button"
              role="menuitem"
              id="theme-btn-light"
              onClick={() => {
                setTheme("light");
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer ${
                theme === "light"
                  ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-black"
                  : "hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-base">☀️</span>
                <span>Light Mode</span>
              </div>
              {theme === "light" && (
                <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-blue-600 dark:text-blue-400">
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
              )}
            </button>

            {/* Button 2: Dark Mode */}
            <button
              type="button"
              role="menuitem"
              id="theme-btn-dark"
              onClick={() => {
                setTheme("dark");
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer ${
                theme === "dark"
                  ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-black"
                  : "hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-base">🌙</span>
                <span>Dark Mode</span>
              </div>
              {theme === "dark" && (
                <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-blue-600 dark:text-blue-400">
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
