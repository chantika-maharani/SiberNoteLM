import { useCallback, useEffect, useState } from "react";
import { ApiError, deleteDocument, getDocumentStatus, getDocuments, updateDocumentTitle, uploadDocument } from "../api";
import { errorToMessage } from "../utils/apiErrors";
import { getFileExtension } from "../utils/files";

const ALLOWED_EXTENSIONS = ["pdf", "pptx", "docx", "txt"];
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB
const TOAST_DURATION_MS = 5000;
const SOURCE_ERROR_DURATION_MS = 5000; // lama pesan error sumber tampil di dasar panel Sumber
const POLL_INTERVAL_MS = 2000; // jeda cek status OCR dokumen di backend

const MSG_FORMAT_NOT_SUPPORTED = "Format tidak didukung, hanya PDF, PPTX, DOCX, dan TXT";
const MSG_FILE_TOO_LARGE = "Ukuran file melebihi batas maksimal 20 MB";
const MSG_UPLOAD_FAILED = "Upload gagal, silakan coba lagi";
const MSG_FORBIDDEN = "Anda tidak memiliki akses ke notebook ini";
const MSG_OCR_FAILED = "Gagal membaca dokumen, kualitas gambar terlalu rendah";
const MSG_GENERIC_ERROR = "Terjadi kesalahan, silakan coba lagi.";

const FILE_TYPE_COLORS = {
  pdf: "#e5484d",
  docx: "#3b82f6",
  pptx: "#f59e0b",
  txt: "#9ca3af",
};

/** Mengembalikan pesan error (string) kalau file tidak boleh diunggah, atau "" kalau lolos. */
function validateUploadFile(file) {
  if (!ALLOWED_EXTENSIONS.includes(getFileExtension(file.name))) return MSG_FORMAT_NOT_SUPPORTED;
  if (file.size > MAX_FILE_SIZE) return MSG_FILE_TOO_LARGE;
  return "";
}

/** Mengubah dokumen dari backend ke bentuk yang dipakai tampilan. */
function normalizeDocument(d) {
  return {
    id: d._id,
    title: d.title,
    type: String(d.fileType || "").toLowerCase(),
    parseStatus: d.parseStatus, // "pending" | "done" | "error"
    parseError: d.parseError || "",
    totalPages: d.totalPages,
  };
}

/** Pesan toast saat upload gagal: 403 -> pesan akses, selain itu (koneksi putus, 500, dll) -> gagal upload. */
function uploadErrorToMessage(err) {
  if (err instanceof ApiError && err.status === 403) return MSG_FORBIDDEN;
  return MSG_UPLOAD_FAILED;
}

export function useSources({ notebookId, accessToken }) {
  const [documents, setDocuments] = useState([]); // urutan dari backend: terbaru di atas
  const [uploads, setUploads] = useState([]); // file yang sedang dikirim ke server

  // Semua error terkait sumber (format/ukuran file, upload gagal, akses ditolak, OCR gagal, gagal
  // memuat daftar, gagal hapus) tampil sebagai pil merah di dasar panel Sumber, bukan sebagai toast,
  // dan hilang sendiri setelah beberapa detik. Disimpan sebagai { id, message } supaya pesan yang
  // sama berturut-turut tetap memulai ulang timernya.
  const [sourceError, setSourceError] = useState(null);

  const showSourceError = useCallback((message) => {
    setSourceError({ id: `${Date.now()}-${Math.random()}`, message });
  }, []);

  useEffect(() => {
    if (!sourceError) return undefined;
    const timer = setTimeout(() => setSourceError(null), SOURCE_ERROR_DURATION_MS);
    return () => clearTimeout(timer);
  }, [sourceError]);

  // Muat daftar dokumen setiap workspace dibuka.
  useEffect(() => {
    let cancelled = false;
    getDocuments(notebookId, accessToken)
      .then((data) => {
        if (!cancelled) setDocuments((data?.documents || []).map(normalizeDocument));
      })
      .catch((err) => {
        if (!cancelled) showSourceError(errorToMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [notebookId, accessToken, showSourceError]);

  // OCR/embedding berjalan di background backend. Selama ada dokumen "pending",
  // cek statusnya berkala sampai selesai ("done") atau gagal ("error").
  const pendingKey = documents
    .filter((d) => d.parseStatus === "pending")
    .map((d) => d.id)
    .join(",");

  useEffect(() => {
    if (!pendingKey) return undefined;
    const ids = pendingKey.split(",");
    let cancelled = false;
    let timer;

    async function check() {
      for (const id of ids) {
        if (cancelled) return;
        try {
          const status = await getDocumentStatus(id, accessToken);
          if (cancelled) return;
          if (status?.parseStatus === "done") {
            setDocuments((list) =>
              list.map((d) =>
                d.id === id ? { ...d, parseStatus: "done", totalPages: status.totalPages } : d
              )
            );
          } else if (status?.parseStatus === "error") {
            setDocuments((list) =>
              list.map((d) =>
                d.id === id ? { ...d, parseStatus: "error", parseError: status.parseError || "" } : d
              )
            );
            showSourceError(MSG_OCR_FAILED);
          }
        } catch (err) {
          if (cancelled) return;
          if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
            // Dokumen tidak bisa diakses lagi: lepaskan dari daftar supaya pengecekan berhenti.
            setDocuments((list) => list.filter((d) => d.id !== id));
            if (err.status === 403) showSourceError(MSG_FORBIDDEN);
          }
          // Error lain (mis. koneksi putus): coba lagi pada putaran berikutnya.
        }
      }
      if (!cancelled) timer = setTimeout(check, POLL_INTERVAL_MS);
    }

    timer = setTimeout(check, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pendingKey, accessToken, showSourceError]);

  async function addFile(file) {
    const message = validateUploadFile(file);
    if (message) {
      showSourceError(message);
      return;
    }
    setSourceError(null); // upload baru dimulai: pesan sebelumnya dihapus

    const uploadId = `u${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setUploads((list) => [
      { id: uploadId, name: file.name, type: getFileExtension(file.name), progress: 0 },
      ...list,
    ]);
    const setProgress = (progress) =>
      setUploads((list) => list.map((u) => (u.id === uploadId ? { ...u, progress } : u)));

    try {
      const data = await uploadDocument(notebookId, file, accessToken, { onProgress: setProgress });
      if (data?.document) {
        // Dokumen baru ditaruh di atas (sama dengan urutan backend). Statusnya "pending"
        // sampai OCR selesai, lalu dicek otomatis oleh efek di atas.
        setDocuments((list) => [normalizeDocument(data.document), ...list]);
      }
    } catch (err) {
      showSourceError(uploadErrorToMessage(err));
    } finally {
      setUploads((list) => list.filter((u) => u.id !== uploadId));
    }
  }

  // Melempar error kalau gagal; popup ganti nama menampilkan pesannya.
  async function renameDocument(id, name) {
    const data = await updateDocumentTitle(id, name, accessToken);
    const title = data?.document?.title ?? name;
    setDocuments((list) => list.map((d) => (d.id === id ? { ...d, title } : d)));
  }

  // Tidak melempar error: kalau gagal, tampil sebagai toast.
  async function removeDocument(id) {
    try {
      await deleteDocument(id, accessToken);
      setDocuments((list) => list.filter((d) => d.id !== id));
    } catch (err) {
      showSourceError(errorToMessage(err));
    }
  }

  return { documents, uploads, sourceError, addFile, renameDocument, removeDocument };
}

