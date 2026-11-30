import { useEffect, useState } from "react";
import { createNotebook, deleteNotebook, getDocuments, getNotebooks, togglePinNotebook, updateNotebook } from "../../api";
import { AppHeader, ConfirmDeleteDialog, CreateNotebookDialog, RenameNotebookDialog } from "../../components/ui/shared";
import { SearchIcon, SegitigaBawah, PinIcon, PencilIcon, TrashIcon, Titik3Icon, formatDate, formatSourceCount, SORT_OPTIONS, truncateTitle } from "../../components/ui/dashboard";
import { ToastStack } from "../../components/ui/ToastStack";
import { useToasts } from "../../hooks/useToasts";

export function DashboardPage({ accessToken, profile, onLogout, onEditProfile, onOpenNotebook }) {
  const { toasts, notify, dismiss } = useToasts();
  const [notebooks, setNotebooks] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [sortOpen, setSortOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [pinningId, setPinningId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [menuDirection, setMenuDirection] = useState("bottom");
  // Jumlah sumber per notebook: undefined = masih dimuat, null = gagal dimuat, angka = jumlah dokumen.
  const [sourceCounts, setSourceCounts] = useState({});
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalNotebook: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });

  // GET /notebooks belum mengembalikan jumlah sumber, jadi dihitung dari
  // GET /documents/:notebookId untuk tiap notebook (paralel). Satu notebook gagal
  // tidak memengaruhi yang lain (tampil "—").
  async function loadSourceCounts(list) {
    const results = await Promise.allSettled(list.map((nb) => getDocuments(nb._id, accessToken)));
    const counts = {};
    list.forEach((nb, i) => {
      const r = results[i];
      counts[nb._id] = r.status === "fulfilled" ? (r.value?.documents?.length ?? 0) : null;
    });
    setSourceCounts((prev) => ({ ...prev, ...counts }));
  }

  // 1. Perbarui fungsi loadNotebooks agar menerima parameter page & search
  async function loadNotebooks(currentPage = page, currentSearch = search, { silent = false } = {}) {
    if (!silent) setLoadingList(true);
    setListError("");
    try {
      // Panggil getNotebooks dengan menyertakan page & search (title)
      const data = await getNotebooks(accessToken, { 
        page: currentPage, 
        search: currentSearch,
         sort: sortBy
      });
      
      const list = data?.notebooks || [];
      //console.table(list.map(({ title, isPinned, createdAt, updatedAt }) => ({ title, isPinned, createdAt, updatedAt })));
      setNotebooks(list);

      // Simpan objek pagination dari backend ke state
      if (data?.pagination) {
        setPagination(data.pagination);
      }

      loadSourceCounts(list);
    } catch (err) {
      // Pemicu Toast Notification sesuai requirement TC-DSGN-NOTE-EDGE-13
      const errorMessage = !navigator.onLine
        ? "Koneksi terputus. Silakan periksa jaringan internet Anda."
        : err.message || "Gagal memuat catatan, silakan coba lagi";
      notify(errorMessage, "error");
      setListError(err.message);
    } finally {
      setLoadingList(false);
    }
  }

  // 2. Perbarui useEffect agar memanggil loadNotebooks saat page atau search berubah
  useEffect(() => {
    console.log("muat daftar", { page, search, sortBy });
    if (accessToken) {
      loadNotebooks(page, search);
    }
  }, [accessToken, page, search, sortBy]);

    // Handler saat user mengetik kata kunci pencarian
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearch(value);
    setPage(1); // RESET KE HALAMAN 1 (Memenuhi Requirement)
  };

  // Handler saat user menekan tombol pagination
  const handlePrevPage = () => {
    if (pagination.hasPrevPage) {
      setPage((prev) => prev - 1);
    }
  };

  const handleNextPage = () => {
    if (pagination.hasNextPage) {
      setPage((prev) => prev + 1);
    }
  };

  // Dipanggil setelah pengguna menekan "Hapus" di popup konfirmasi.
  async function handleDelete(notebook) {
    setDeletingId(notebook._id);
    setListError("");
    try {
      await deleteNotebook(notebook._id, accessToken);
      if (notebooks.length === 1 && page > 1) {
      setPage(page - 1); // efek [page] yang memuat ulang
    } else {
      await loadNotebooks(page, search, { silent: true });
    }
  } catch (err) {
    setListError(err.message);
  } finally {
    setDeletingId(null);
  }
}

  async function handleCreate(title) {
    const data = await createNotebook({ title, description: title }, accessToken);
    if (data?.notebook) {
      onOpenNotebook(data.notebook);
    } else {
      await loadNotebooks();
    }
  }

  // PATCH /notebooks/:id/pin. Respons backend tidak memuat semua field, jadi digabung ke data lama.
  async function handleTogglePin(notebook) {
    const pinned = !notebook.isPinned;
    setPinningId(notebook._id);
    setListError("");
    try {
      await togglePinNotebook(notebook._id, pinned, accessToken);
      if (pinned && page !== 1) {
        setPage(1); // catatan yang disematkan ada di halaman 1: pindah ke sana (efek [page] memuat ulang)
      } else {
        await loadNotebooks(page, search, { silent: true });
      }
    } catch (err) {
      setListError(err.message);
    } finally {
      setPinningId(null);
    }
  }

  // PUT /notebooks/:id (hanya title). Melempar error supaya popup ganti nama bisa menampilkannya.
  async function handleRename(notebook, title) {
    const data = await updateNotebook(notebook._id, { title }, accessToken);
    const updated = data?.notebook ?? { title };
    setNotebooks((list) => list.map((nb) => (nb._id === notebook._id ? { ...nb, ...updated } : nb)));
  }

  const visible = notebooks
    .filter((nb) => nb.title.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => {
      // Catatan yang di-pin selalu di atas, sisanya mengikuti pilihan urutan.
      const pinDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
      if (pinDiff) return pinDiff;
      return sortBy === "az"
        ? a.title.localeCompare(b.title, "id")
        : new Date(b.createdAt) - new Date(a.createdAt);
    });

  const sortLabel = SORT_OPTIONS.find((o) => o.value === sortBy).label;
  const filteredNotebooks = notebooks.filter((nb) => {
    const title = nb.title || "Catatan Tanpa Judul";
    return title.toLowerCase().includes(search.toLowerCase());
  });

    return (
    <>
      <AppHeader onLogout={onLogout} onEditProfile={onEditProfile} profile={profile} />
      <main className="dashboard">
        <div className="toolbar">
          <button type="button" className="btn-pill" onClick={() => setCreateOpen(true)}>
            Catatan Baru +
          </button>
          <div className="search-wrap">
            <SearchIcon />
            <input
              className="search-input"
              type="text"
              placeholder="Cari catatan..."
              value={search}
              onChange={handleSearchChange}
              aria-label="Cari catatan"
            />
          </div>
        </div>

        <section className="notebooks-panel">
          <div className="notebooks-panel-head">
            <h2>Catatan Saya</h2>

            

            <div className="menu-wrap">
              <button
                type="button"
                className="sort-btn"
                aria-haspopup="menu"
                aria-expanded={sortOpen}
                onClick={() => setSortOpen((v) => !v)}
              >
                {sortLabel} <SegitigaBawah />
              </button>
              {sortOpen && (
                <>
                  <div className="menu-backdrop" onClick={() => setSortOpen(false)} />
                  <div className="dropdown-menu dropdown-menu--center" role="menu">
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        role="menuitemradio"
                        aria-checked={sortBy === opt.value}
                        className={sortBy === opt.value ? "is-active" : ""}
                        onClick={() => {
                          console.log("klik opsi:", opt.value, "| sortBy sekarang:", sortBy)
                          setSortBy(opt.value);
                          setPage(1);
                          setSortOpen(false); }}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {!loadingList && pagination && pagination.totalNotebook > 0 && (
              <span className="total-badge">
                Total: {pagination.totalNotebook} catatan
              </span>
            )}

          {/* {listError && <ErrorSummary messages={[listError]} />} */}

          {loadingList ? (
            <p className="empty-state">Memuat catatan...</p>
          ) : filteredNotebooks.length === 0 ? (
            !listError && (
              <p className="empty-state">
                {/* PERBAIKAN 1: Memisahkan pesan Empty State Pencarian vs Default */}
                {search.trim() !== ""
                  ? "Tidak ada catatan yang cocok"
                  : "Belum ada catatan dibuat"}
              </p>
            )
          ) : (
            <>
              <table className="notebooks-table">
                <thead>
                  <tr>
                    <th>Judul</th>
                    <th>Sumber</th>
                    <th>Tanggal Dibuat</th>
                    <th aria-hidden="true"></th>
                  </tr>
                </thead>
                <tbody>
                  {/* PERBAIKAN 2: Menggunakan data 'notebooks' hasil pagination backend */}
                  {filteredNotebooks.map((nb) => (
                    <tr
                      key={nb._id}
                      className="row-clickable"
                      onClick={() => onOpenNotebook(nb)}
                    >
                      <td>
                        <button type="button" className="row-title">
                          {truncateTitle(nb.title, 15)}
                        </button>
                      </td>
                      
                      <td>{formatSourceCount(sourceCounts[nb._id])}</td>
                      <td>{formatDate(nb.createdAt)}</td>
                      
                      <td className="notebooks-table-actions" onClick={(e) => e.stopPropagation()}>
                        <div className="actions-wrap">
                          {nb.isPinned && (
                            <span
                              className="pin-badge"
                              role="img"
                              aria-label="Disematkan"
                              title="Disematkan"
                            >
                              <PinIcon />
                            </span>
                          )}

                          <div className="menu-wrap">
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Opsi untuk ${nb.title}`}
                              aria-haspopup="menu"
                              aria-expanded={openMenuId === nb._id}
                              disabled={deletingId === nb._id || pinningId === nb._id}
                              onClick={(e) => {
                                const spaceBelow = window.innerHeight - e.clientY;
                                if (spaceBelow < 160) {
                                  setMenuDirection("top");
                                }else {
                                  setMenuDirection("bottom");
                                }
                                setOpenMenuId((id) => (id === nb._id ? null : nb._id));
                                }}>
                              <Titik3Icon />
                            </button>
                            {openMenuId === nb._id && (
                              <>
                                <div className="menu-backdrop" onClick={() => setOpenMenuId(null)} />
                                <div className={`dropdown-menu dropdown-menu--right ${menuDirection === "top" ? "dropdown-menu--top" : ""}`} role="menu">
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => { setOpenMenuId(null); setRenameTarget(nb); }}
                                  >
                                    <PencilIcon /> Ganti Judul
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => { setOpenMenuId(null); handleTogglePin(nb); }}
                                  >
                                    <PinIcon /> {nb.isPinned ? "Batal sematkan" : "Sematkan"}
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="danger"
                                    onClick={() => { setOpenMenuId(null); setDeleteTarget(nb); }}
                                  >
                                    <TrashIcon /> Hapus
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* PERBAIKAN 3: Komponen Kontrol Pagination Baru */}
              {pagination && pagination.totalPages > 1 && (
                <div className="pagination-wrapper">
                  <button
                    type="button"
                    className="pagination-btn"
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  >
                    &lt; Sebelumnya
                  </button>

                  <span className="pagination-info">
                    Halaman {pagination.page} dari {pagination.totalPages}
                  </span>

                  <button
                    type="button"
                    className="pagination-btn"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage((prev) => Math.min(prev + 1, pagination.totalPages))}
                  >
                    Berikutnya &gt;
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {createOpen && (
        <CreateNotebookDialog
          onClose={() => setCreateOpen(false)}
          onCreate={handleCreate}
        />
      )}

      {renameTarget && (
        <RenameNotebookDialog
          notebook={renameTarget}
          onClose={() => setRenameTarget(null)}
          onRename={handleRename}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteDialog
          message="Apakah Anda yakin ingin menghapus catatan ini? Semua dokumen dan chat di dalamnya akan ikut terhapus."
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            await handleDelete(deleteTarget);
            setDeleteTarget(null);
          }}
        />
      )}
      <ToastStack toasts={toasts} onDismiss={dismiss} /> {/*error toast yang ada di pojok kanan atas menutupi profile*/}
    </>
  );
}

