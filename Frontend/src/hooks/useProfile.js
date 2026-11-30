import { useCallback, useEffect, useState } from "react";
import { getCurrentUser } from "../api";
import { errorToMessage } from "../utils/apiErrors";
import { getFileExtension } from "../utils/files";

const MAX_AVATAR_SIZE = 5 * 1024 * 1024; // 5 MB
const MSG_AVATAR_FORMAT = "Format foto harus JPG";
const MSG_AVATAR_TOO_LARGE = "Ukuran foto melebihi batas maksimal 5 MB";
const MSG_USERNAME_SAVED = "Username berhasil diperbarui";
const MSG_AVATAR_SAVED = "Foto profil berhasil diperbarui";

/** Mengubah user dari backend ke bentuk yang dipakai tampilan. */
export function normalizeProfile(user) {
  return {
    username: user?.username || "",
    email: user?.email || "",
    avatarUrl: user?.avatarUrl || "",
  };
}

/** Mengembalikan pesan error kalau foto tidak boleh dipakai, atau "" kalau lolos. */
export function validateAvatarFile(file) {
  const ext = getFileExtension(file.name);
  if (file.type !== "image/jpeg" || !["jpg", "jpeg"].includes(ext)) return MSG_AVATAR_FORMAT;
  if (file.size > MAX_AVATAR_SIZE) return MSG_AVATAR_TOO_LARGE;
  return "";
}

// GET /user/me dimuat sekali setelah login, supaya avatar header dan halaman profil memakai data yang sama.
export function useProfile(accessToken) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!accessToken) {
      setProfile(null);
      setError("");
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError("");
    getCurrentUser(accessToken)
      .then((data) => {
        if (!cancelled) setProfile(normalizeProfile(data?.user));
      })
      .catch((err) => {
        if (!cancelled) setError(errorToMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  return { profile, setProfile, loading, error, reload };
}

