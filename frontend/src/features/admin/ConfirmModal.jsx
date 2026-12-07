const ConfirmModal = ({ open, title, message, onConfirm, onCancel, danger = true, loading = false }) => {
  if (!open) return null;
  return (
    <div className="adm-modal-backdrop" onClick={onCancel}>
      <div className="adm-modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
        <div className="adm-confirm__icon">{danger ? "⚠️" : "❓"}</div>
        <div className="adm-confirm__title">{title || "Are you sure?"}</div>
        <p className="adm-confirm__msg">{message}</p>
        <div className="adm-modal__footer" style={{ justifyContent: "center", gap: 12 }}>
          <button className="adm-btn adm-btn--secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
          <button
            className={`adm-btn ${danger ? "adm-btn--danger" : "adm-btn--primary"}`}
            onClick={onConfirm} disabled={loading}
          >
            {loading ? "Processing…" : (danger ? "Delete" : "Confirm")}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
