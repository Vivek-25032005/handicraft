import Modal from "./Modal";
import Button from "./Button";

/**
 * Enterprise SaaS ConfirmDialog Component
 * Prompts user before destructive or irreversible actions.
 */
export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = "Are you sure?",
  message = "This action cannot be undone.",
  confirmText = "Delete",
  cancelText = "Cancel",
  variant = "danger",
  loading = false,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      closeDisabled={loading}
      title={title}
      size="sm"
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={loading}
          >
            {cancelText}
          </Button>
          <Button
            variant={variant}
            size="sm"
            onClick={onConfirm}
            loading={loading}
          >
            {confirmText}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3 py-1">
        <div
          className={`w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 text-lg border ${
            variant === "danger"
              ? "bg-rose-500/10 text-rose-600 border-rose-500/20"
              : "bg-amber-500/10 text-amber-600 border-amber-500/20"
          }`}
        >
          {variant === "danger" ? "🗑️" : "⚠️"}
        </div>
        <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed pt-1">
          {message}
        </p>
      </div>
    </Modal>
  );
}
