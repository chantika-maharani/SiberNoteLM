import { useEffect } from "react";

const TOAST_DURATION_MS = 5000;

export function Toast({ toast, onDismiss }) {
  // Hilang sendiri setelah beberapa detik.
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const isSuccess = toast.type === "success";

  return (
    <div
      className={`toast${isSuccess ? " toast--success" : ""}`}
      role={isSuccess ? "status" : "alert"}
    >
      {/* Ikon peringatan hanya untuk toast error */}
      {!isSuccess && <span className="toast-icon" aria-hidden="true">⚠️</span>}
      <span>{toast.message}</span>
    </div>
  );
}

export function ToastStack({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-stack">
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

