import { ApiError } from "../api";

/** Ubah array errors dari backend ([{field, message}]) jadi { [field]: message }. */
export function mapFieldErrors(err) {
  const map = {};
  if (err instanceof ApiError && Array.isArray(err.fieldErrors)) {
    for (const fe of err.fieldErrors) {
      if (fe?.field) map[fe.field] = fe.message;
    }
  }
  return map;
}

export function errorToMessage(err) {
  if (err instanceof ApiError && err.status === 403) return "Anda tidak memiliki akses ke notebook ini";
  return err?.message || "Terjadi kesalahan, silakan coba lagi.";
}
