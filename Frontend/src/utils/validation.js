export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const USERNAME_RE = /^[a-zA-Z0-9_-]{1,16}$/;
export const PASSWORD_RE = /^[a-zA-Z0-9]{8,16}$/;

export function validateUsername(username) {
  if (!username.trim()) return "Username tidak boleh kosong.";
  if (!USERNAME_RE.test(username.trim()))
    return "Username 1–16 karakter, hanya huruf, angka, _ dan -.";
  return "";
}

export function validatePassword(password, username) {
  if (!password) return "Password tidak boleh kosong.";
  if (!PASSWORD_RE.test(password))
    return "Password 8–16 karakter, hanya huruf dan angka.";
  if (username && password.toLowerCase().includes(username.trim().toLowerCase()))
    return "Password tidak boleh mengandung username.";
  return "";
}
