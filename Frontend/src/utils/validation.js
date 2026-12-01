export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const USERNAME_RE = /^[a-zA-Z0-9_-]{1,16}$/;
export const PASSWORD_RE = /^[a-zA-Z0-9]{8,16}$/;

export function validateUsername(username) {
  const trimmedUsername = username.trim();
  if (!trimmedUsername) return "Username tidak boleh kosong.";
  if (trimmedUsername.length > 16) return "username maksimal 16 karakter";
  if (!USERNAME_RE.test(trimmedUsername))
    return "Username hanya boleh huruf ,angka, underscore (_), dan strip (-)";
  return "";
}

export function validatePassword(password, username) {
  if (!password) return "Password tidak boleh kosong.";
  if (password.length < 8) return "password minimal 8 karakter";
  if (password.length > 16) return "password maksimal 16 karakter";
  if (username && password === username.trim())
    return "password tidak boleh sama dengan username";
  if (!PASSWORD_RE.test(password))
    return "Password 8–16 karakter, hanya huruf dan angka.";
  return "";
}
