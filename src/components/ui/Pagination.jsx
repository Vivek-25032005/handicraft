import React from "react";
import Button from "./Button";

/**
 * Enterprise SaaS Pagination Component
 * Standard responsive pagination bar with items count, prev/next controls, and page indicator.
 */
export default function Pagination({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 10,
  onPageChange,
  className = "",
}) {
  if (totalPages <= 1 && totalItems <= pageSize) return null;

  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] select-none ${className}`}
    >
      <div className="font-medium text-center sm:text-left">
        Showing <span className="font-bold text-[var(--text-primary)]">{startItem}</span> to{" "}
        <span className="font-bold text-[var(--text-primary)]">{endItem}</span> of{" "}
        <span className="font-bold text-[var(--text-primary)]">{totalItems}</span> entries
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          Previous
        </Button>

        <span className="px-3 py-1 font-bold text-[11px] rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-primary)]">
          {currentPage} / {totalPages || 1}
        </span>

        <Button
          variant="secondary"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
