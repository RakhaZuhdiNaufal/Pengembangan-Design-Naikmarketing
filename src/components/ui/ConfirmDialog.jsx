import { Modal } from "./Modal";
import { Button } from "./Button";

// Dialog konfirmasi untuk aksi berisiko (Bagian 7.5)
export function ConfirmDialog({ open, title, message, confirmLabel = "Ya, lanjutkan", tone = "danger", loading, onConfirm, onClose }) {
  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      width="max-w-md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Batal
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm leading-relaxed text-text-mut">{message}</div>
    </Modal>
  );
}
