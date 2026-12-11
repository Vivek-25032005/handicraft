import EmptyState from "./EmptyState";

/**
 * Enterprise SaaS DataTable Component
 * Responsive wrapper with search/filter slots, zebra/hover rows, and integrated empty states.
 */
export default function DataTable({
  columns = [],
  data = [],
  loading = false,
  emptyIcon = "📋",
  emptyTitle = "No records found",
  emptyMessage = "No matching records found in this view.",
  onEmptyAction = null,
  emptyActionLabel = "",
  searchSlot = null,
  filterSlot = null,
  actionsSlot = null,
  pagination = null,
  className = "",
}) {
  return (
    <div className={`space-y-3.5 text-left ${className}`}>
      {/* Table Toolbar */}
      {(searchSlot || filterSlot || actionsSlot) && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 sm:p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
            {searchSlot}
            {filterSlot}
          </div>
          {actionsSlot && (
            <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-auto">
              {actionsSlot}
            </div>
          )}
        </div>
      )}

      {/* Table Canvas with Responsive Scrolling */}
      <div className="rounded-3xl border overflow-hidden shadow-sm bg-[var(--bg-surface)] border-[var(--border-color)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs" aria-label="Data table">
            <thead>
              <tr className="border-b border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] font-black uppercase tracking-wider text-[10px]">
                {columns.map((col, idx) => (
                  <th
                    key={col.key || idx}
                    scope="col"
                    className={`py-3.5 px-4 whitespace-nowrap ${col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"} ${col.headerClassName || ""}`}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-[var(--border-subtle)] font-medium">
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="py-12 text-center text-[var(--text-secondary)] font-bold">
                    <div className="flex items-center justify-center gap-2.5">
                      <svg className="animate-spin h-4 w-4 text-[var(--primary)]" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span>Loading records...</span>
                    </div>
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="py-8">
                    <EmptyState
                      icon={emptyIcon}
                      title={emptyTitle}
                      message={emptyMessage}
                      actionLabel={emptyActionLabel}
                      onAction={onEmptyAction}
                      className="border-0 shadow-none my-0 py-6"
                    />
                  </td>
                </tr>
              ) : (
                data.map((row, rowIdx) => (
                  <tr
                    key={row.id || row._id || rowIdx}
                    className="hover:bg-[var(--bg-secondary)]/70 transition-colors"
                  >
                    {columns.map((col, colIdx) => (
                      <td
                        key={col.key || colIdx}
                        className={`py-3 px-4 text-[var(--text-primary)] ${col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"} ${col.cellClassName || ""}`}
                      >
                        {col.render ? col.render(row[col.key], row, rowIdx) : row[col.key]}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Optional Pagination Footer */}
        {pagination && (
          <div className="p-3 sm:p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 w-full text-xs font-semibold text-[var(--text-secondary)]">
            {pagination}
          </div>
        )}
      </div>
    </div>
  );
}
