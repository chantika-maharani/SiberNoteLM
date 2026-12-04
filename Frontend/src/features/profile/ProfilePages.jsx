import { useRef, useState } from "react";
import { updatePassword, updateProfile } from "../../api";
import { Avatar } from "../../components/ui/dashboard";
import { AppHeader } from "../../components/ui/shared";
import { ErrorSummary, Field, LogoIcon, TextInput } from "../../components/ui/primitives";
import { errorToMessage, mapFieldErrors } from "../../utils/apiErrors";
import { validateUsername } from "../../utils/validation";
import { normalizeProfile, validateAvatarFile } from "../../hooks/useProfile";

const MSG_AVATAR_SAVED = "Foto profil berhasil diperbarui";
const MSG_USERNAME_SAVED = "Username berhasil diperbarui";

function ChevronRightIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
         strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

/**
 * Halaman Profil.
 * Username hanya ditampilkan (tombol menuju halaman ubah username); nilainya berubah
 * hanya setelah halaman ubah username berhasil menyimpan lewat API.
 * Foto langsung diunggah begitu dipilih.
 */
export function ProfilePage({
  accessToken,
  profile,
  loading,
  error,
  notify,
  onReload,
  onProfileUpdated,
  onEditUsername,
  onEditPassword,
  onBack,
  onLogout,
  onEditProfile,
}) {
  const fileInputRef = useRef(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const [uploading, setUploading] = useState(false);

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // supaya file yang sama bisa dipilih lagi
    if (!file || uploading) return;

    const message = validateAvatarFile(file);
    setAvatarError(message);
    if (message) return;

    const previewUrl = URL.createObjectURL(file);
    setAvatarPreview(previewUrl);
    setUploading(true);
    try {
      const data = await updateProfile({ avatar: file }, accessToken);
      const updatedProfile = normalizeProfile(data?.user ?? profile);
      if (updatedProfile.avatarUrl) {
        const separator = updatedProfile.avatarUrl.includes("?") ? "&" : "?";
        updatedProfile.avatarUrl = `${updatedProfile.avatarUrl}${separator}v=${Date.now()}`;
      }
      onProfileUpdated(updatedProfile);
      notify(MSG_AVATAR_SAVED, "success");
    } catch (err) {
      setAvatarError(errorToMessage(err));
    } finally {
      URL.revokeObjectURL(previewUrl);
      setAvatarPreview("");
      setUploading(false);
    }
  }

  

  return (
    <>
      <AppHeader
        onLogout={onLogout}
        onBrandClick={onBack}
        onEditProfile={onEditProfile}
        profile={profile}
        showProfileMenu={false}
      />
      <main className="auth">
        <h1>Profil</h1>

        {loading ? (
          <p className="empty-state">Memuat profil...</p>
        ) : error ? (
          <>
            <ErrorSummary messages={[error]} />
            <button type="button" className="link" onClick={onReload}>Coba lagi</button>
          </>
        ) : (
          profile && (
            <>
              <div className="profile-avatar">
                <div className="profile-avatar-wrapper">
                  
                  <div className="profile-avatar-img">
                    <Avatar src={avatarPreview || profile.avatarUrl} size={80} />
                  </div>
                  
                  {/* 2. Tombol badge ikon pensil */}
                  <button
                    type="button"
                    className="edit-avatar-badge"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    aria-label="Ganti foto profil"
                  >
                    {uploading ? (
                      <span style={{ fontSize: '10px' }}>...</span>
                    ) : (
                      // Ikon pensil SVG sederhana
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                      </svg>
                    )}
                  </button>

                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,image/jpeg"
                  hidden
                  onChange={handleAvatarChange}
                />
                
                {avatarError && (
                  <p className="msg-error" role="alert" style={{ marginTop: '8px' }}>{avatarError}</p>
                )}
              </div>

              <div className="field">
                <span className="field-label" id="profile-username-label">Username</span>
                {/* Klik: buka halaman ubah username */}
                <button
                  type="button"
                  className="input input--button"
                  aria-labelledby="profile-username-label profile-username-value"
                  onClick={onEditUsername}
                >
                  <span id="profile-username-value" className="input-button-value">
                    {profile.username}
                  </span>
                  <ChevronRightIcon />
                </button>
              </div>

              {/* Email tidak bisa diubah: readOnly (tetap bisa disorot & disalin) */}
              <Field id="profile-email" label="Email" showMessage={false}>
                <TextInput
                  id="profile-email"
                  name="email"
                  type="email"
                  className="input input--readonly"
                  value={profile.email}
                  readOnly
                  aria-readonly="true"
                />
              </Field>
              <div className="field">
                <span className="field-label" id="profile-password-label">Password</span>
                <button
                  type="button"
                  className="input input--button"
                  aria-labelledby="profile-password-label profile-password-value"
                  onClick={onEditPassword}
                >
                  <span id="profile-password-value" className="input-button-value">
                    ••••••••
                  </span>
                  <ChevronRightIcon />
                </button>
              </div>
            </>
          )
        )}
      </main>
    </>
  );
}

/**
 * Halaman ubah username. Kolom terisi username saat ini.
 * Validasi client-side dijalankan saat "Simpan" ditekan; error dari API (mis. username
 * sudah dipakai) tampil inline di bawah kolom. Data profil di induk baru diganti lewat
 * onSaved setelah API sukses, jadi kembali tanpa menyimpan tidak mengubah apa pun.
 */
export function EditUsernamePage({ accessToken, profile, notify, onSaved, onCancel }) {
  const [username, setUsername] = useState(profile?.username ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;

    // Kosong, > 16 karakter, atau karakter selain huruf, angka, _ dan -.
    const message = validateUsername(username);
    if (message) {
      setError(message);
      return;
    }

    const trimmed = username.trim();
    if (trimmed === profile.username) {
      onCancel(); // tidak ada perubahan, tidak perlu request
      return;
    }

    setSaving(true);
    setError("");
    try {
      const data = await updateProfile({ username: trimmed }, accessToken);
      // Halaman ini langsung ditutup oleh onSaved, jadi saving tidak perlu di-reset.
      onSaved(normalizeProfile(data?.user ?? { ...profile, username: trimmed }));
      notify(MSG_USERNAME_SAVED, "success");
    } catch (err) {
      const messages = Object.values(mapFieldErrors(err));
      setError(messages.length ? messages.join(" ") : errorToMessage(err));
      setSaving(false);
    }
  }

  return (
    <div className="edit-username-page">
      {/* Sesuai desain: header hanya logo + nama aplikasi (tanpa avatar). Klik = kembali ke Profil. */}
      <header className="topbar">
        <button
          type="button"
          className="brand-link"
          onClick={onCancel}
          disabled={saving}
          aria-label="Kembali ke profil"
        >
          <LogoIcon size={32} />
          <span className="brand">SiberNoteLM</span>
        </button>
      </header>

      <form className="edit-username-form" onSubmit={handleSubmit} noValidate>
        <Field id="edit-username" label="Username" error={error}>
          <TextInput
            id="edit-username"
            name="username"
            autoComplete="username"
            placeholder="Masukkan username"
            value={username}
            onChange={(e) => { setUsername(e.target.value); setError(""); }}
            error={error}
            autoFocus
          />
        </Field>

        <button className="btn edit-username-save" type="submit" disabled={saving}>
          {saving ? "Memproses..." : "Simpan"}
        </button>
      </form>
    </div>
  );
}

export function EditPasswordPage({ accessToken, notify, onSaved, onCancel }) {
  const [passwordLama, setPasswordLama] = useState("");
  const [passwordBaru, setPasswordBaru] = useState("");
  const [konfirmasiPassword, setKonfirmasiPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;

    // Validasi client-side sesuai aturan API & field konfirmasi
    const nextErrors = {};
    if (!passwordLama || !passwordBaru || !konfirmasiPassword) {
      if (!passwordLama) nextErrors.passwordLama = "Kolom password tidak boleh kosong";
      if (!passwordBaru) nextErrors.passwordBaru = "Kolom password tidak boleh kosong";
      if (!konfirmasiPassword) nextErrors.konfirmasiPassword = "Kolom password tidak boleh kosong";
    } else if (passwordBaru.length < 8) {
      nextErrors.passwordBaru = "Password minimal 8 karakter";
    } else if (passwordBaru !== konfirmasiPassword) {
      nextErrors.konfirmasiPassword = "Konfirmasi password tidak cocok";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await updatePassword({ passwordLama, passwordBaru }, accessToken);
      notify("Password berhasil diperbarui", "success");
      onSaved(); // Kembali ke halaman profil setelah berhasil
    } catch (err) {
      const msg = errorToMessage(err);
      // Arahkan error ke field yang relevan berdasarkan pesan dari API
      if (msg.toLowerCase().includes("lama")) {
        setErrors({ passwordLama: msg });
      } else if (msg.toLowerCase().includes("minimal 8")) {
        setErrors({ passwordBaru: msg });
      } else {
        setErrors({ konfirmasiPassword: msg });
      }
      setSaving(false);
    }
  }

  return (
    <div className="edit-username-page">
      {/* Header tetap sama persis dengan EditUsernamePage */}
      <header className="topbar">
        <button
          type="button"
          className="brand-link"
          onClick={onCancel}
          disabled={saving}
          aria-label="Kembali ke profil"
        >
          <LogoIcon size={32} />
          <span className="brand">SiberNoteLM</span>
        </button>
      </header>

      <form className="edit-username-form" onSubmit={handleSubmit} noValidate>
        <Field id="old-password" label="Password lama" error={errors.passwordLama}>
          <TextInput
            id="old-password"
            name="passwordLama"
            type="password"
            autoComplete="current-password"
            placeholder="Masukkan password lama"
            value={passwordLama}
            onChange={(e) => {
              setPasswordLama(e.target.value);
              setErrors((prev) => ({ ...prev, passwordLama: "" }));
            }}
            error={errors.passwordLama}
            autoFocus
          />
        </Field>

        <Field id="new-password" label="Password baru" error={errors.passwordBaru}>
          <TextInput
            id="new-password"
            name="passwordBaru"
            type="password"
            autoComplete="new-password"
            placeholder="Masukkan password baru"
            value={passwordBaru}
            onChange={(e) => {
              setPasswordBaru(e.target.value);
              setErrors((prev) => ({ ...prev, passwordBaru: "" }));
            }}
            error={errors.passwordBaru}
          />
        </Field>

        <Field id="confirm-password" label="Konfirmasi password baru" error={errors.konfirmasiPassword}>
          <TextInput
            id="confirm-password"
            name="konfirmasiPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Ulangi password baru"
            value={konfirmasiPassword}
            onChange={(e) => {
              setKonfirmasiPassword(e.target.value);
              setErrors((prev) => ({ ...prev, konfirmasiPassword: "" }));
            }}
            error={errors.konfirmasiPassword}
          />
        </Field>

        <button
          className="btn edit-username-save"
          type="submit"
          disabled={saving}
          style={{ marginTop: "32px" }}
        >
          {saving ? "Memproses..." : "Simpan"}
        </button>
      </form>
    </div>
  );
}

