import { useCallback, useEffect, useRef, useState } from "react";
import { fetchDocumentContent, getDocumentPage } from "../../api";
import { ConfirmDeleteDialog, Modal } from "../../components/ui/shared";
import { ErrorSummary } from "../../components/ui/primitives";
import { PencilIcon, TrashIcon } from "../../components/ui/dashboard";
import { errorToMessage, mapFieldErrors } from "../../utils/apiErrors";

// ----- Komponen panel Sumber -----

/** Ikon dokumen: warna dan label mengikuti format file (pdf, pptx, docx, txt). */
function FileIcon({ type = "" }) {
  const fileType = String(type).toLowerCase();

  switch (fileType) {
    case "pdf":
      return (
        <svg
          className="file-icon"
          viewBox="0 0 100 100"
          width="24"
          height="24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Frame Sudut Kiri Bawah & Kanan Atas */}
          <path
            d="M10 30V90H70"
            stroke="#E53935"
            strokeWidth="4"
            strokeLinecap="square"
          />
          <path
            d="M30 10H90V70"
            stroke="#E53935"
            strokeWidth="4"
            strokeLinecap="square"
          />
          {/* Teks PDF */}
          <text
            x="50"
            y="57"
            textAnchor="middle"
            fill="#E53935"
            fontSize="24"
            fontWeight="600"
            fontFamily="sans-serif"
          >
            PDF
          </text>
        </svg>
      );

    case "docx":
      return (
        <svg
          className="file-icon"
          viewBox="0 0 100 100"
          width="24"
          height="24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Dokumen dengan Lipatan Kanan Atas */}
          <path
            d="M15 10H68L85 27V90H15V10Z"
            stroke="#2B579A"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          {/* Teks DOCX */}
          <text
            x="50"
            y="58"
            textAnchor="middle"
            fill="#2B579A"
            fontSize="19"
            fontWeight="600"
            fontFamily="sans-serif"
          >
            DOCX
          </text>
        </svg>
      );

    case "pptx":
      return (
        <svg
          className="file-icon"
          viewBox="0 0 100 100"
          width="24"
          height="24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Layar Presentasi / Stand */}
          <rect
            x="12"
            y="12"
            width="76"
            height="56"
            stroke="#E06B43"
            strokeWidth="4"
            fill="none"
          />
          <path
            d="M50 68V80M28 88H72"
            stroke="#E06B43"
            strokeWidth="4"
            strokeLinecap="square"
          />
          {/* Teks PPTX */}
          <text
            x="50"
            y="49"
            textAnchor="middle"
            fill="#E06B43"
            fontSize="19"
            fontWeight="600"
            fontFamily="sans-serif"
          >
            PPTX
          </text>
        </svg>
      );

    case "txt":
      return (
        <svg
          className="file-icon"
          viewBox="0 0 100 100"
          width="24"
          height="24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Bingkai Kotak Hitam & Garis Atas-Bawah */}
          <rect
            x="12"
            y="12"
            width="76"
            height="76"
            stroke="currentColor"
            strokeWidth="4"
            fill="none"
          />
          <line
            x1="20"
            y1="26"
            x2="80"
            y2="26"
            stroke="currentColor"
            strokeWidth="6"
          />
          <line
            x1="20"
            y1="74"
            x2="80"
            y2="74"
            stroke="currentColor"
            strokeWidth="6"
          />
          {/* Teks TXT */}
          <text
            x="50"
            y="57"
            textAnchor="middle"
            fill="currentColor"
            fontSize="22"
            fontWeight="600"
            fontFamily="sans-serif"
          >
            TXT
          </text>
        </svg>
      );

    default:
      return (
        <svg
          className="file-icon"
          viewBox="0 0 100 100"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          aria-hidden="true"
        >
          <rect x="15" y="10" width="70" height="80" rx="4" />
        </svg>
      );
  }
}

export function ToggleSidebarIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
         strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="6" width="18" height="12" rx="3" />
      <path d="M9 6v12" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
         strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function ClosePreviewIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="6.81836" y="8.18188" width="6.81818" height="1.36364" transform="rotate(90 6.81836 8.18188)" fill="#CECECE"/>
      <rect y="8.18188" width="6.81818" height="1.36364" fill="#CECECE"/>
      <rect x="8.18164" y="6.81812" width="6.81818" height="1.36364" transform="rotate(-90 8.18164 6.81812)" fill="#CECECE"/>
      <rect x="15" y="6.81812" width="6.81818" height="1.36364" transform="rotate(-180 15 6.81812)" fill="#CECECE"/>
    </svg>

  );
}

export function X() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12.75 4.25L8.5 8.5M8.5 8.5L4.25 12.75M8.5 8.5L4.25 4.25M8.5 8.5L12.75 12.75" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" stroke="#B81B1B"/>
    </svg>
  );
}


function DocumentPreview({ previewData, onBack, accessToken }) {
  const [pages, setPages] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingNext, setLoadingNext] = useState(false);
  const [error, setError] = useState("");
  const scrollContainerRef = useRef(null);
  const loadingRef = useRef(false);

  const cleanTitle = (title) => {
    if (!title) return "";
    return title.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  };

  const formatDocumentContent = (text) => {
    if (!text) return "";
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
    const temp = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^\d+$/.test(line) && lines[i + 1]) {
        temp.push(`\n${line}. ${lines[i + 1]}`);
        i++;
      } else {
        temp.push(line);
      }
    }

    return temp.join("\n");
  };

  // 1. Muat halaman awal (dari daftar Sumber atau dari tag sitasi)
  useEffect(() => {
    let cancelled = false;
    setError("");
    setPages([]);

    // Jika dibuka dari klik nama dokumen di daftar Sumber (sudah bawa data halaman 1)
    if (previewData.initialPageData) {
      setPages([previewData.initialPageData]);
      setTotalPages(previewData.initialPageData.totalPages || 1);
      setLoading(false);
      loadingRef.current = false;
      return () => {
        cancelled = true;
      };
    }

    // Jika dibuka dari tag sitasi [1] di Chat AI
    setLoading(true);
    loadingRef.current = true;
    const startPage = previewData.pageStart || 1;

    getDocumentPage(previewData.documentId, startPage, accessToken)
      .then((res) => {
        if (!cancelled && res?.data) {
          setPages([res.data]);
          setTotalPages(res.data.totalPages || 1);
        }
      })
      .catch(() => {
        // Fallback ke endpoint sitasi jika documentId belum berbentuk ObjectId
        return fetchDocumentContent(previewData.messageId, previewData.citationIndex, accessToken)
          .then((res) => {
            if (!cancelled) {
              const textContent = res?.data?.citation?.chunkContent || "Isi dokumen tidak tersedia.";
              setPages([{ page: startPage, totalPages: startPage, content: textContent }]);
              setTotalPages(startPage);
            }
          });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Gagal memuat pratinjau dokumen.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          loadingRef.current = false;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [previewData, accessToken]);

  // 2. Fungsi memuat halaman berikutnya secara berurutan (halaman 2 .. totalPages)
  const loadNextPage = useCallback(async () => {
    if (loadingRef.current || pages.length === 0) return;

    const lastLoadedPage = pages[pages.length - 1].page;
    if (lastLoadedPage >= totalPages) return;

    const nextPage = lastLoadedPage + 1;
    loadingRef.current = true;
    setLoadingNext(true);

    try {
      const res = await getDocumentPage(previewData.documentId, nextPage, accessToken);
      if (res?.data) {
        setPages((prev) => {
          if (prev.some((p) => p.page === res.data.page)) return prev;
          return [...prev, res.data];
        });
        setTotalPages(res.data.totalPages || totalPages);
      }
    } catch (err) {
      setError(
        !navigator.onLine || err.name === "TypeError"
          ? "Koneksi terputus. Silakan periksa jaringan internet Anda."
          : "Gagal memuat halaman berikutnya."
      );
    } finally {
      loadingRef.current = false;
      setLoadingNext(false);
    }
  }, [pages, totalPages, previewData.documentId, accessToken]);

  // 3. Deteksi saat user menggulir ke bawah
  const handleScroll = (e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    if (scrollHeight - scrollTop - clientHeight < 120) {
      loadNextPage();
    }
  };

  // 4. Jika halaman 1 pendek dan belum memunculkan scrollbar, otomatis muat halaman 2
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || loading || loadingNext || pages.length === 0) return;
    const lastPage = pages[pages.length - 1].page;
    if (lastPage < totalPages && el.scrollHeight <= el.clientHeight) {
      loadNextPage();
    }
  }, [pages, totalPages, loading, loadingNext, loadNextPage]);

  return (
    <div
      className="source-preview-container"
      ref={scrollContainerRef}
      onScroll={handleScroll}
      style={{ overflowY: "auto", flex: 1, minHeight: 0 }}
    >
      <h3 className="source-preview-doc-title" title={previewData.documentTitle}>
        {cleanTitle(previewData.documentTitle)}
      </h3>

      {loading ? (
        <p className="empty-state">Memuat isi halaman...</p>
      ) : (
        <>
          {pages.map((item) => (
            <div key={item.page} style={{ marginBottom: "24px" }}>
              <div className="source-preview-page-info">
                {previewData.fileType === "pptx"
                  ? `Slide ${item.page} dari ${totalPages}`
                  : `Halaman ${item.page} dari ${totalPages}`}
              </div>
              <div className="source-preview-content">
                <div className="source-preview-quote" style={{ whiteSpace: "pre-wrap" }}>
                  "{formatDocumentContent(item.content || "Isi dokumen tidak tersedia.")}"
                </div>
              </div>
            </div>
          ))}

          {loadingNext && (
            <p className="empty-state" role="status">
              Memuat halaman berikutnya...
            </p>
          )}

          {error && <p className="msg-error">{error}</p>}
        </>
      )}
    </div>
  );
}

export function SourcesPanel({
  collapsed,
  onToggle,
  sumberView,
  activePreview,
  onClosePreview,
  documents,
  uploads,
  sourceError,
  onAddFile,
  onPreview,
  onRename,
  onDelete,
  accessToken
}) {
  const fileInputRef = useRef(null);
  const listRef = useRef(null);
  const [menu, setMenu] = useState(null); // { id, top, right }

  const isPreviewMode = !collapsed && sumberView === "preview" && activePreview;

  const [isDragging, setIsDragging] = useState(false);
  const [dropError, setDropError] = useState("");

  // Fungsi validasi terpusat (Format, Ukuran, dan Duplikat Nama)
  const processSelectedFile = (file) => {
    const validExtensions = ["pdf", "pptx", "docx", "txt"];
    const fileExtension = file.name.split(".").pop().toLowerCase();

    if (!validExtensions.includes(fileExtension)) {
      setDropError("Format tidak didukung, hanya PDF, PPTX, DOCX, dan TXT");
      return;
    }

    const maxSize = 20 * 1024 * 1024; // 20 MB
    if (file.size > maxSize) {
      setDropError("Ukuran file melebihi batas maksimal 20 MB");
      return;
    }

    const isDuplicate =
      documents.some((doc) => doc.title === file.name) ||
      uploads.some((u) => u.name === file.name);

    if (isDuplicate) {
      setDropError("File dengan nama ini sudah ditambahkan sebelumnya");
      return;
    }

    setDropError("");
    onAddFile(file);
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!collapsed) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!collapsed) setIsDragging(true);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    setDropError("");

    if (collapsed) return;

    const files = e.dataTransfer.files;
    if (files.length === 0) return;

    if (files.length > 1) {
      setDropError("Unggah satu file dalam satu waktu");
      return;
    }

    processSelectedFile(files[0]);
  };

  useEffect(() => {
    if (uploads.length > 0 && listRef.current) listRef.current.scrollTop = 0;
  }, [uploads.length]);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      processSelectedFile(file);
    }
  }

  const collapsedRef = useRef(collapsed);
  const onToggleRef = useRef(onToggle);
  collapsedRef.current = collapsed;
  onToggleRef.current = onToggle;
  useEffect(() => {
    if (sourceError && collapsedRef.current) onToggleRef.current();
  }, [sourceError]);

  function toggleMenu(e, id) {
    const rect = e.currentTarget.getBoundingClientRect();
    setMenu((current) =>
      current?.id === id ? null : { id, top: rect.bottom + 4, right: window.innerWidth - rect.right }
    );
  }

  const menuDoc = menu ? documents.find((d) => d.id === menu.id) : null;

  function pick(action) {
    const doc = menuDoc;
    setMenu(null);
    if (doc) action(doc);
  }

  return (
    <section
      className={`panel panel-sources${collapsed ? " is-collapsed" : ""}${isDragging ? " dragging-active" : ""}`}
      aria-label="Sumber"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{ position: "relative" }}
    >
      {isDragging && !collapsed && (
        <div className="drag-drop-overlay">
          <div className="drag-drop-content">
            <p>Lepaskan file di sini</p>
          </div>
        </div>
      )}

      <div className="panel-head">
        {!collapsed && <h2 className="panel-title">Sumber</h2>}
        <button
          type="button"
          className="panel-toggle"
          onClick={isPreviewMode ? onClosePreview : onToggle}
          aria-label={
            isPreviewMode
              ? "Tutup pratinjau dokumen"
              : collapsed
              ? "Perluas panel Sumber"
              : "Ciutkan panel Sumber"
          }
          aria-expanded={!collapsed}
        >
          {isPreviewMode ? <ClosePreviewIcon /> : <ToggleSidebarIcon />}
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.pptx,.docx,.txt"
        hidden
        onChange={handleFileChange}
      />

      {/* Panel menyusut */}
      {collapsed && (
        <ul className="panel-rail" aria-label="Daftar sumber">
          <li>
            <button
              type="button"
              className="rail-add"
              aria-label="Tambah sumber"
              title="Tambah sumber"
              onClick={() => fileInputRef.current?.click()}
            >
              <PlusIcon />
            </button>
          </li>
          {uploads.map((u) => (
            <li key={u.id}>
              <span
                className="rail-item is-processing"
                role="img"
                aria-label={`Mengunggah ${u.name}`}
                title={`Mengunggah ${u.name}`}
              >
                <FileIcon type={u.type} />
              </span>
            </li>
          ))}
          {documents.map((doc) => (
            <li key={doc.id}>
              <span
                className={`rail-item${doc.parseStatus === "pending" ? " is-processing" : ""}`}
                role="img"
                aria-label={doc.title}
                title={doc.title}
              >
                <FileIcon type={doc.type} />
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Panel diperluas */}
      {!collapsed && (
        <>
          {isPreviewMode ? (
            <DocumentPreview
              previewData={activePreview}
              onBack={onClosePreview}
              accessToken={accessToken}
            />
          ) : (
            <>
              <button type="button" className="upload-btn" onClick={() => fileInputRef.current?.click()}>
                Tambah Sumber +
              </button>

              {dropError && (
                <p
                  className="msg-error"
                  style={{
                    color: "#E53935",
                    margin: "12px 16px 0 16px",
                    fontSize: "0.9rem",
                    textAlign: "center",
                  }}
                >
                  {dropError}
                </p>
              )}

              <ul className="source-list" ref={listRef}>
                {uploads.map((u) => (
                  <li key={u.id} className="source-item source-item--processing" aria-busy="true">
                    <FileIcon type={u.type} />
                    <div className="source-processing">
                      <span className="source-title" title={u.name}>
                        {u.name}
                      </span>
                      <div
                        className="progress"
                        role="progressbar"
                        aria-label={`Mengunggah ${u.name}`}
                        aria-valuemin={0}
                        aria-valuenow={u.progress}
                      >
                        <div className="progress-bar" style={{ width: `${u.progress}%` }} />
                      </div>
                    </div>
                  </li>
                ))}

                {documents.map((doc) =>
                  doc.parseStatus === "pending" ? (
                    <li key={doc.id} className="source-item source-item--processing" aria-busy="true">
                      <FileIcon type={doc.type} />
                      <div className="source-processing">
                        <span className="source-title" title={doc.title}>
                          {doc.title}
                        </span>
                        <div
                          className="progress"
                          role="progressbar"
                          aria-label={`Mengekstrak teks ${doc.title}`}
                          aria-valuemin={0}
                        >
                          <div className="progress-bar progress-bar--indeterminate" />
                        </div>
                      </div>
                    </li>
                  ) : (
                    <li key={doc.id} className="source-item">
                      {/* Ikon & Judul dapat ditekan untuk pratinjau */}
                      <div
                        className="source-item-main"
                        role="button"
                        tabIndex={0}
                        onClick={() => onPreview && onPreview(doc)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onPreview && onPreview(doc);
                          }
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          flex: 1,
                          minWidth: 0,
                          cursor: "pointer",
                        }}
                      >
                        <FileIcon type={doc.type} />
                        <span className="source-title" title={doc.title}>
                          {doc.title}
                        </span>
                      </div>

                      {/* Menu titik tiga diisolasi agar tidak memicu pratinjau */}
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Opsi untuk ${doc.title}`}
                        aria-haspopup="menu"
                        aria-expanded={menu?.id === doc.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleMenu(e, doc.id);
                        }}
                      >
                        ⋮
                      </button>
                    </li>
                  )
                )}
              </ul>

              {sourceError && (
                <p className="source-error" role="alert">
                  {sourceError.message}
                </p>
              )}

              {menu && menuDoc && (
                <>
                  <div className="menu-backdrop" onClick={() => setMenu(null)} />
                  <div
                    className="dropdown-menu dropdown-menu--fixed"
                    role="menu"
                    style={{ top: menu.top, right: menu.right }}
                  >
                    <button type="button" role="menuitem" className="danger" onClick={() => pick(onDelete)}>
                      <TrashIcon /> Hapus
                    </button>
                    <button type="button" role="menuitem" onClick={() => pick(onRename)}>
                      <PencilIcon /> Ganti judul
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Popup pratinjau: menampilkan teks hasil ekstraksi / OCR dokumen.
 * TODO: kontrak API belum punya endpoint untuk membaca teks hasil ekstraksi
 * (GET /documents hanya mengembalikan metadata). Sementara tampil pesan kosong.
 * Saat endpoint tersedia, isi doc.extractedText sebelum membuka popup ini.
 */

/** Popup ganti nama sumber. onRename(id, nama) boleh async dan melempar error kalau gagal. */
export function RenameDocumentDialog({ doc, onClose, onRename }) {
  const [title, setTitle] = useState(doc.title);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;

    const trimmed = title.trim();
    if (!trimmed) {
      setError("Nama tidak boleh kosong.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onRename(doc.id, trimmed);
      onClose();
    } catch (err) {
      const messages = Object.values(mapFieldErrors(err));
      setError(messages.length ? messages.join(" ") : errorToMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal label="Ganti nama sumber" canClose={!saving} onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="rename-source-title" className="modal-label">Nama Sumber</label>
        <input
          id="rename-source-title"
          className="input modal-input"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setError("");
          }}
          onFocus={(e) => e.target.select()}
          placeholder="Nama Sumber"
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



