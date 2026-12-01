import { useState } from "react";
import { login, register, saveRefreshToken } from "../api";
import { ButtonSpinner, ErrorSummary, Field, PasswordInput, TextInput } from "../components/ui/primitives";
import { ToastStack } from "../components/ui/ToastStack";
import { useToasts } from "../hooks/useToasts";
import { mapFieldErrors } from "../utils/apiErrors";
import { EMAIL_RE, validatePassword, validateUsername } from "../utils/validation";

/* ---------- Halaman Login (terhubung ke POST /user/login) ---------- */
function validateLoginField(name, value) {
  if (name === "email") {
    if (!value.trim()) return "Email tidak boleh kosong";
    if (!EMAIL_RE.test(value.trim())) return "Format email tidak valid";
    return "";
  }
  if (name === "password") {
    if (!value) return "Password tidak boleh kosong";
    return "";
  }
  return "";
}

export function LoginPage({ goRegister, notice, onLoginSuccess }) {
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);
  const { toasts, notify, dismiss } = useToasts();

  // Kotak di bawah judul "Login" HANYA muncul saat apiError terisi ("Email atau password salah")
  const errorMessages = apiError ? [apiError] : [];

  function update(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
    if (apiError) {
      setApiError("");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const nextErrors = {};
    const emailErr = validateLoginField("email", form.email);
    const passwordErr = validateLoginField("password", form.password);

    if (emailErr) nextErrors.email = emailErr;
    if (passwordErr) nextErrors.password = passwordErr;

    setErrors(nextErrors);
    setApiError("");

    // Jika ada error di kolom Email/Password -> tampil di bawah kolom masing-masing, BUKAN di bawah judul Login
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const data = await login({
        email: form.email.trim(),
        password: form.password,
      });
      saveRefreshToken(data.refreshToken);
      onLoginSuccess(data.accessToken);
    } catch (err) {
      setErrors({});
      if (err?.status === 0) {
        notify(err.message);
      } else {
        setApiError("Email atau password salah");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth">
      <h1>Login</h1>
      {notice && (
        <p className="msg-success" role="status">
          {notice}
        </p>
      )}
      <ErrorSummary messages={errorMessages} />
      <form onSubmit={handleSubmit} noValidate>
        <Field id="email" label="Email" error={errors.email} showMessage={true}>
          <TextInput
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="Masukkan email"
            value={form.email}
            onChange={update}
            error={errors.email}
          />
        </Field>

        <Field id="password" label="Password" error={errors.password} showMessage={true}>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            placeholder="Masukkan password"
            value={form.password}
            onChange={update}
            error={errors.password}
          />
        </Field>

        <button className="btn" type="submit" disabled={loading}>
          <span>Login</span>
          {loading && <ButtonSpinner />}
        </button>
      </form>
      <p className="switch">
        Belum memiliki akun?{" "}
        <button type="button" className="link" onClick={goRegister}>
          Register
        </button>
      </p>
      <ToastStack
        toasts={toasts}
        onDismiss={dismiss}
        className="toast-stack--below-header"
      />
    </main>
  );
}

/* ---------- Halaman Register (terhubung ke POST /user/register) ---------- */

/** Validasi satu field secara terpisah, dipakai untuk validasi real-time. */

function validateField(name, value, form) {
  switch (name) {
    case "username":
      return validateUsername(value);
    case "email":
      if (!value.trim()) return "email tidak boleh kosong";
      if (!EMAIL_RE.test(value.trim())) return "format email tidak valid";
      return "";
    case "password":
      return validatePassword(value, form.username);
    case "confirm":
      if (!value) return "konfirmasi password tidak boleh kosong";
      if (value !== form.password) return "Password dan konfirmasi password tidak sama";
      return "";
    default:
      return "";
  }
}

export function RegisterPage({ goLogin, onRegistered }) {
  const [form, setForm] = useState({ username: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const { toasts, notify, dismiss } = useToasts();

  function update(e) {
    const { name, value } = e.target;
    const nextForm = { ...form, [name]: value };
    setForm(nextForm);

    setErrors((prevErrors) => {
      const nextErrors = { ...prevErrors };
      if (touched[name] || prevErrors[name]) {
        nextErrors[name] = validateField(name, value, nextForm);
      }
      if (name === "username" && (touched.password || prevErrors.password)) {
        nextErrors.password = validateField("password", nextForm.password, nextForm);
      }
      if (name === "password" && (touched.confirm || prevErrors.confirm)) {
        nextErrors.confirm = validateField("confirm", nextForm.confirm, nextForm);
      }
      return nextErrors;
    });
  }

  function handleBlur(e) {
    const { name, value } = e.target;
    setTouched((t) => ({ ...t, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value, form) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    // Validasi seluruh kolom sekaligus (Skenario 1, 2, dan 4)
    const next = {};
    for (const name of ["username", "email", "password", "confirm"]) {
      const errMsg = validateField(name, form[name], form);
      if (errMsg) next[name] = errMsg;
    }

    setErrors(next);
    setTouched({ username: true, email: true, password: true, confirm: true });
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    try {
      await register({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      onRegistered();
    } catch (err) {
      if (err?.status === 0) {
        notify(err.message);
        return;
      }

      // Skenario 3: Tangani error dari server ("username sudah terdaftar" / "email sudah terdaftar")
      const serverFieldErrors = mapFieldErrors(err);
      const nextServerErrors = {};

      if (serverFieldErrors.username) {
        nextServerErrors.username = serverFieldErrors.username.toLowerCase().includes("username")
          ? "username sudah terdaftar"
          : serverFieldErrors.username;
      }

      if (serverFieldErrors.email) {
        nextServerErrors.email = serverFieldErrors.email.toLowerCase().includes("email")
          ? "email sudah terdaftar"
          : serverFieldErrors.email;
      }

      // Jika backend tidak mengirim fieldErrors terstruktur, cek teks err.message
      if (Object.keys(nextServerErrors).length === 0) {
        const rawMsg = (err.message || "").toLowerCase();
        if (rawMsg.includes("username")) {
          nextServerErrors.username = "username sudah terdaftar";
        }
        if (rawMsg.includes("email")) {
          nextServerErrors.email = "email sudah terdaftar";
        }
        if (Object.keys(nextServerErrors).length === 0) {
          nextServerErrors.username = err.message || "Registrasi gagal, silakan coba lagi.";
        }
      }

      setErrors(nextServerErrors);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth">
      <h1>Register</h1>
      <form onSubmit={handleSubmit} noValidate>
        <Field id="username" label="Username" error={errors.username} showMessage={true}>
          <TextInput
            id="username"
            name="username"
            autoComplete="username"
            placeholder="Masukkan username"
            value={form.username}
            onChange={update}
            onBlur={handleBlur}
            error={errors.username}
          />
        </Field>

        <Field id="reg-email" label="Email" error={errors.email} showMessage={true}>
          <TextInput
            id="reg-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="Masukkan email"
            value={form.email}
            onChange={update}
            onBlur={handleBlur}
            error={errors.email}
          />
        </Field>

        <Field id="reg-password" label="Password" error={errors.password} showMessage={true}>
          <PasswordInput
            id="reg-password"
            name="password"
            autoComplete="new-password"
            placeholder="Masukkan password"
            value={form.password}
            onChange={update}
            onBlur={handleBlur}
            error={errors.password}
          />
        </Field>

        <Field id="confirm" label="Konfirmasi password" error={errors.confirm} showMessage={true}>
          <PasswordInput
            id="confirm"
            name="confirm"
            autoComplete="new-password"
            placeholder="Konfirmasi password"
            value={form.confirm}
            onChange={update}
            onBlur={handleBlur}
            error={errors.confirm}
          />
        </Field>

        <button className="btn" type="submit" disabled={loading}>
          <span>Register</span>
          {loading && <ButtonSpinner />}
        </button>
      </form>
      <p className="switch">
        Sudah memiliki akun?{" "}
        <button type="button" className="link" onClick={goLogin}>
          Login
        </button>
      </p>
      <ToastStack
        toasts={toasts}
        onDismiss={dismiss}
        className="toast-stack--below-header"
      />
    </main>
  );
}

