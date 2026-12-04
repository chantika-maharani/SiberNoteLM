import { useEffect, useRef, useState } from "react";
import { Avatar } from "./dashboard";
import { ErrorSummary, LogoIcon } from "./primitives";
import { mapFieldErrors } from "../../utils/apiErrors";

export function AppHeader({ onLogout, onBrandClick, onEditProfile, profile, actions, showProfileMenu = true }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const brand = (
    <>
      <LogoIcon size={32} />
      <span className="brand">SiberNoteLM</span>
    </>
  );

  return (
    <header className="topbar app-topbar">
      <div className="topbar-left">
        {onBrandClick ? (
          <button
            type="button"
            className="brand-link"
            onClick={onBrandClick}
            aria-label="Kembali ke dashboard"
          >
            {brand}
          </button>
        ) : (
          brand
        )}
      </div>

      <div className="topbar-right">
        {actions}
        {showProfileMenu && (
          <div className="menu-wrap">
            <button
              type="button"
              className="avatar"
              aria-label="Menu profil"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <Avatar src={profile?.avatarUrl} size={32} />
            </button>
            {menuOpen && (
              <>
                <div className="menu-backdrop" onClick={() => setMenuOpen()} />
                <div className="dropdown-menu dropdown-menu--right" role="menu">
                  {/* {profile && (
                    <div className="dropdown-account">
                      <span className="dropdown-account-name">{profile.username}</span>
                      <span className="dropdown-account-email">{profile.email}</span>
                    </div>
                  )} */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setMenuOpen(false); onEditProfile(); }}
                  >
                    Edit Profil
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setMenuOpen(false); onLogout(); }}
                  >
                    Logout
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

/**
 * Pembungkus popup modal memakai elemen <dialog> bawaan browser, sehingga tombol Esc,
 * fokus keyboard, dan lapisan gelap di belakangnya ditangani browser.
 * canClose=false menahan popup agar tidak bisa ditutup (misalnya saat proses simpan berjalan).
 */
export function Modal({ label, className = "", canClose = true, onClose, children }) {
  const dialogRef = useRef(null);

  // Tampilkan sebagai popup modal saat pertama kali muncul.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`modal ${className}`.trim()}
      aria-label={label}
      onCancel={(e) => {
        // Tombol Esc: ditutup lewat state supaya popup ikut dilepas dari halaman.
        e.preventDefault();
        if (canClose) onClose();
      }}
      onClose={onClose}
      onClick={(e) => {
        // Klik di area gelap (di luar kotak popup) menutup popup.
        if (e.target === dialogRef.current && canClose) onClose();
      }}
    >
      {children}
    </dialog>
  );
}

/**
 * Popup untuk membuat catatan baru.
 * onCreate(title) harus mengembalikan Promise; kalau gagal (throw), pesan
 * errornya ditampilkan di dalam popup.
 */
export function CreateNotebookDialog({ onClose, onCreate }) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;

    const trimmed = title.trim();
    if (!trimmed) {
      setError("Judul tidak boleh kosong.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onCreate(trimmed);
      onClose();
    } catch (err) {
      const messages = Object.values(mapFieldErrors(err));
      setError(messages.length ? messages.join(" ") : err.message);
      setSaving(false);
    }
  }

  return (
    <Modal label="Catatan baru" canClose={!saving} onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="new-notebook-title" className="modal-label">Judul Catatan</label>
        <input
          id="new-notebook-title"
          className="input modal-input"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(""); // pesan error hilang begitu pengguna mulai mengetik
          }}
          placeholder="Judul Catatan"
          aria-invalid={error ? "true" : undefined}
          autoComplete="off"
        />
        <ErrorSummary messages={error ? [error] : []} />
        <div className="modal-actions">
          <button type="button" className="modal-cancel" onClick={onClose} disabled={saving}>
            Batal
          </button>
          <button type="submit" className="modal-save" disabled={saving}>
            Simpan
          </button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Popup ganti nama catatan.
 * onRename(notebook, judul) boleh async; kalau gagal (throw), pesan errornya tampil di popup.
 */
export function RenameNotebookDialog({ notebook, onClose, onRename }) {
  const [title, setTitle] = useState(notebook.title);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;

    const trimmed = title.trim();
    if (!trimmed) {
      setError("Judul tidak boleh kosong.");
      return;
    }
    if (trimmed === notebook.title) {
      onClose(); // tidak ada perubahan, tidak perlu request
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onRename(notebook, trimmed);
      onClose();
    } catch (err) {
      const messages = Object.values(mapFieldErrors(err));
      setError(messages.length ? messages.join(" ") : err.message);
      setSaving(false);
    }
  }

  return (
    <Modal label="Ganti nama catatan" canClose={!saving} onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="rename-notebook-title" className="modal-label">Judul Catatan</label>
        <input
          id="rename-notebook-title"
          className="input modal-input"
          value={title}
          //maxLength={100}
          onChange={(e) => {
            setTitle(e.target.value);
            setError("");
          }}
          onFocus={(e) => e.target.select()}
          placeholder="Judul Catatan"
          aria-invalid={error ? "true" : undefined}
          autoComplete="off"
        />
        <ErrorSummary messages={error ? [error] : []} />
        <div className="modal-actions">
          <button type="button" className="modal-cancel" onClick={onClose} disabled={saving}>
            Batal
          </button>
          <button type="submit" className="modal-save" disabled={saving}>
            Simpan
          </button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Popup konfirmasi hapus (menggantikan dialog konfirmasi bawaan browser).
 * Dipakai untuk hapus catatan dan hapus sumber; isi pertanyaan lewat prop message.
 * onConfirm boleh async dan harus menutup popup sendiri setelah selesai.
 */
export function ConfirmDeleteDialog({ message, onCancel, onConfirm }) {
  const [deleting, setDeleting] = useState(false);

  async function handleConfirm() {
    if (deleting) return;
    setDeleting(true);
    await onConfirm();
  }

  return (
    <Modal label="Konfirmasi hapus" className="modal--confirm" canClose={!deleting} onClose={onCancel}>
      <div className="modal-form">
        <p className="modal-message">{message}</p>
        <div className="modal-actions">
          <button type="button" className="modal-cancel" onClick={onCancel} disabled={deleting}>
            Batal
          </button>
          <button type="button" className="modal-delete" onClick={handleConfirm} disabled={deleting}>
            Yakin
          </button>
        </div>
      </div>
    </Modal>
  );
}

