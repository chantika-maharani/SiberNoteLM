import { refreshToken } from "../api";

/* ---------- Pemulihan sesi saat halaman di-refresh ---------- */

// accessToken hanya hidup di memori, jadi hilang saat halaman di-refresh. Yang bertahan adalah
// refresh token (localStorage). Saat aplikasi dibuka, refresh token ditukar dengan accessToken
// baru (POST /user/refresh), lalu pengguna dikembalikan ke halaman terakhirnya.
const LAST_VIEW_KEY = "sibernotelm_last_view";

export function saveLastView(view, notebook) {
  try {
    sessionStorage.setItem(LAST_VIEW_KEY, JSON.stringify({ view, notebook: notebook || null }));
  } catch {
    /* penyimpanan tidak tersedia: abaikan, pengguna cukup kembali ke dashboard */
  }
}

export function loadLastView() {
  try {
    return JSON.parse(sessionStorage.getItem(LAST_VIEW_KEY)) || null;
  } catch {
    return null;
  }
}

export function clearLastView() {
  try {
    sessionStorage.removeItem(LAST_VIEW_KEY);
  } catch {
    /* abaikan */
  }
}

// Satu permintaan refresh dipakai bersama, supaya mode dev (StrictMode) tidak memanggilnya dua kali.
let restoreRequest = null;
export function restoreSession() {
  if (!restoreRequest) {
    restoreRequest = refreshToken().finally(() => {
      restoreRequest = null;
    });
  }
  return restoreRequest;
}

