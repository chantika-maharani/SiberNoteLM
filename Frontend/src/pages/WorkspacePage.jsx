import { useEffect, useRef, useState } from "react";
import { createNotebook, generateFlashcards, getChapterSummary, getChapters, getChatHistory, getDocumentPage, sendChatMessage } from "../api";
import CreateFlashcardModal from "../flashcard_modal";
import { NotesPanel, useNotes } from "../features/notes/NotesPanel";
import { AppHeader, ConfirmDeleteDialog, CreateNotebookDialog } from "../components/ui/shared";
import { PencilIcon, TrashIcon } from "../components/ui/dashboard";
import { ToastStack } from "../components/ui/ToastStack";
import { useToasts } from "../hooks/useToasts";
import { useSources } from "../hooks/useSources";
import ChatPanel from "../features/chat/ChatPanel";
import { RenameDocumentDialog, SourcesPanel, ToggleSidebarIcon } from "../features/sources/SourcesPanel";
import { useAutoGrowTextarea } from "../features/chat/ChatMessage";
export function WorkspacePage({ notebook, accessToken, profile, onBack, onLogout, onEditProfile, onNotebookUpdate, onOpenNotebook }) {
  const { toasts, notify, dismiss } = useToasts();
  const { documents, uploads, sourceError, addFile, renameDocument, removeDocument } =
    useSources({ notebookId: notebook._id, accessToken });
  const [sourcesCollapsed, setSourcesCollapsed] = useState(false);
  const [renameDoc, setRenameDoc] = useState(null);
  const [deleteDoc, setDeleteDoc] = useState(null);

  const notesApi = useNotes({ notebookId: notebook._id, accessToken, notify });
  const [notesCollapsed, setNotesCollapsed] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  // --- STATE CHAT AI ---
  const [messages, setMessages] = useState([]);
  const [loadingChat, setLoadingChat] = useState(true);
  const [sendingChat, setSendingChat] = useState(false);
  const [chatError, setChatError] = useState("Gagal");
  const [draft, setDraft] = useState("");
  const endRef = useRef(null);
  const chatInputRef = useRef(null);
  const chatExpanded = useAutoGrowTextarea(chatInputRef, draft);
  const featureMenuRef = useRef(null);
  const [isFeatureMenuOpen, setIsFeatureMenuOpen] = useState(false);

  // Input chat hanya aktif kalau ada minimal 1 dokumen yang 'done'
  const hasDocuments = documents.some((d) => d.parseStatus === "done");

  // State tampilan panel Sumber: "list" atau "preview"
  const [sumberView, setSumberView] = useState("list"); // "list" | "preview"
  const [activePreview, setActivePreview] = useState(null); // { documentId, documentTitle, fileType, pageStart }
  // State untuk fitur Pelajari per Bab
  const [fetchingChapters, setFetchingChapters] = useState(false);
  const [babTerpilih, setBabTerpilih] = useState(() => {
    const saved = localStorage.getItem(`selected_chapter_${notebook._id}`);
    return saved ? JSON.parse(saved) : null;
  });
  const [fetchingSummary, setFetchingSummary] = useState(false);

  //State untuk flashcard
  const [isFlashcardModalOpen, setIsFlashcardModalOpen] = useState(false);
  const [isGeneratingFlashcards, setIsGeneratingFlashcards] = useState(false);
  const [activeFlashcards, setActiveFlashcards] = useState(null);

  const handleCreateFlashcard = async (selectedDocIds, numCards) => {
  setIsGeneratingFlashcards(true); 

  try {
    // 2. Tembak API langsung menggunakan fungsi yang sudah dibuat
    const res = await generateFlashcards(notebook._id, selectedDocIds, numCards, accessToken);
    
    // 3. Ambil set flashcard dari response dan simpan ke state
    const flashcardSet = res.data.flashcardSet;
    console.log("Flashcard berhasil dibuat/diambil dari cache:", flashcardSet);
    setActiveFlashcards(flashcardSet);
    
    if (notify) notify(res.message, "success");
    setIsFlashcardModalOpen(false);

  } catch (err) {
    if (notify) notify(err.message || "Gagal membuat flashcard, silakan coba lagi.", "error");
  } finally {
    setIsGeneratingFlashcards(false);
  }
};

  // Handler saat tag [1] diklik di Chat Message
  function handleTagClick(citation, messageId) {
    setActivePreview({
      messageId: messageId,
      citationIndex: citation.citationIndex,
      documentId: citation.documentId || citation.documentTitle,
      documentTitle: citation.documentTitle,
      fileType: citation.fileType,
      pageStart: citation.pageStart || 1,
    });
    setSumberView("preview");

    if (sourcesCollapsed) {
      setSourcesCollapsed(false);
    }
  }

  async function handleSelectDocumentPreview(doc) {
    if (doc.parseStatus === "pending") return;

    const docId = doc.id || doc._id;

    if (!navigator.onLine) {
      notify("Koneksi terputus. Silakan periksa jaringan internet Anda.", "error");
      return;
    }

    try {
      const res = await getDocumentPage(docId, 1, accessToken);
      const pageData = res?.data;

      setActivePreview({
        documentId: docId,
        documentTitle: pageData?.documentTitle || doc.title,
        fileType: pageData?.fileType || doc.type,
        pageStart: 1,
        initialPageData: pageData,
      });
      setSumberView("preview");

      if (sourcesCollapsed) {
        setSourcesCollapsed(false);
      }
    } catch (err) {
      const isNetworkError =
        !navigator.onLine ||
        err.name === "TypeError" ||
        /network|fetch|offline|internet/i.test(err.message);

      if (isNetworkError) {
        notify("Koneksi terputus. Silakan periksa jaringan internet Anda.", "error");
      } else {
        notify(err.message || "Gagal membuka pratinjau dokumen.", "error");
      }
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

  // Handler saat tombol kembali di pratinjau diklik
  function handleClosePreview() {
    setSumberView("list");
    setActivePreview(null);
  }

  // 1. Load riwayat chat dari backend saat workspace dibuka
  useEffect(() => {
    let cancelled = false;
    setMessages([]);
    setLoadingChat(true);
    setChatError("");

    getChatHistory(notebook._id, accessToken)
      .then((data) => {
        if (cancelled) return;
        const history = data?.messages || [];

        // Cek apakah sebelumnya ada daftar bab yang disimpan untuk notebook ini
        const savedChapterMsg = localStorage.getItem(`chapter_msg_${notebook._id}`);
        if (savedChapterMsg) {
          const parsedMsg = JSON.parse(savedChapterMsg);
          // Gabungkan ke riwayat chat jika belum ada
          if (!history.some((m) => m._id === "temp-chapters")) {
            history.push(parsedMsg);
          }
        }

        setMessages(history);
      })
      .catch((err) => {
        if (!cancelled) {
          setChatError(err.message);
          notify("Gagal memuat riwayat obrolan, silakan muat ulang halaman.", "error");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingChat(false);
      });

    return () => {
      cancelled = true;
    };
  }, [notebook._id, accessToken]);

  // Scroll otomatis ke bawah saat ada pesan baru
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loadingChat, sendingChat, fetchingChapters, fetchingSummary]);

  // 2. Handler Kirim Pesan Chat AI
  async function handleSend(e) {
    if (e) e.preventDefault();
    if (!hasDocuments || sendingChat) return;

    const text = draft.trim();
    if (!text) return;

    setDraft("");
    setChatError("");

    // Optimistic Update: Tampilkan pesan user sementara di UI
    const tempUserMsg = {
      _id: `temp-${Date.now()}`,
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMsg]);
    setSendingChat(true);

    try {
      const res = await sendChatMessage(notebook._id, text, accessToken);
      // Ganti pesan temporary dengan data asli user & assistant dari DB backend
      setMessages((prev) => [
        ...prev.filter((m) => m._id !== tempUserMsg._id),
        res.userMessage,
        res.assistantMessage,
      ]);
    } catch (err) {
      setChatError(err.message);
      // Hapus pesan temp jika request gagal
      setMessages((prev) => prev.filter((m) => m._id !== tempUserMsg._id));
    } finally {
      setSendingChat(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      handleSend(e);
    }
  }

  const isExpanded = draft.includes('\n') || draft.length > 45;

  async function handlePelajariPerBab() {
    setIsFeatureMenuOpen(false); 
    if (!hasDocuments || fetchingChapters) return;;
    if (messages.some((m) => m._id === "temp-chapters")) return;

    setFetchingChapters(true); // Skenario 2: Munculkan loading skeleton
    setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
    try {
      const res = await getChapters(notebook._id, accessToken);
      const chaptersList = res?.data?.toc?.chapters || [];
      const tempMsg = {
        _id: "temp-chapters",
        role: "ai",
        content: "Bab apa yang ingin dipelajari lebih dulu?",
        isChapterList: true,
        hasMultipleDocs: documents.length > 1, // Skenario 4 penanda multi dokumen
        chapters: chaptersList,
      };

      localStorage.setItem(`chapter_msg_${notebook._id}`, JSON.stringify(tempMsg));
      setMessages((prev) => [...prev, tempMsg]);
    } catch (err) {
      // Skenario 6: Munculkan notifikasi gagal, tombol tetap bisa ditekan (karena state kembali false)
      console.error("Error Pelajari per Bab:", err);
      notify("Gagal menyusun daftar bab, silakan coba lagi.", "error");
    } finally {
      setFetchingChapters(false);
      setTimeout(() => {
        chatInputRef.current?.focus();
      }, 0);
    }
  }

  // Handler menyimpan bab (Task Teknis card 41b)
  async function handleSelectChapter(chapter) {
    if (fetchingSummary || (babTerpilih && babTerpilih.chapterNumber === chapter.chapterNumber)) return;
    setBabTerpilih(chapter);
    console.log("Bab disimpan di state:", chapter);
    setFetchingSummary(true); // Munculkan loading skeleton
    try {
      const res = await getChapterSummary(notebook._id, chapter, accessToken);      
      // Ambil objek pesan dari respons
      const { userMessage, assistantMessage } = res.data;
      // Masukkan pesan ringkasan ke dalam daftar chat (Skenario 1)
      setMessages((prev) => [...prev, userMessage, assistantMessage]);
    } catch (err) {
      // Skenario 5: Munculkan notifikasi error melayang merah, babTerpilih dikosongkan agar bisa diklik ulang
      notify("Gagal membuat ringkasan, silakan coba lagi.", "error");
      setBabTerpilih(null); 
      localStorage.removeItem(`selected_chapter_${notebook._id}`);
    } finally {
      setFetchingSummary(false); // Matikan loading
    }
  }

  useEffect(() => {
    const preventBrowserDrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };

    // Mencegah perilaku bawaan browser secara global
    window.addEventListener("dragover", preventBrowserDrop);
    window.addEventListener("drop", preventBrowserDrop);

    return () => {
      window.removeEventListener("dragover", preventBrowserDrop);
      window.removeEventListener("drop", preventBrowserDrop);
    };
  }, []);

  return (
    <div className="workspace-page">
      <AppHeader
        onLogout={onLogout}
        onBrandClick={onBack}
        onEditProfile={onEditProfile}
        profile={profile}
        actions={
          <button type="button" className="btn-pill" onClick={() => setCreateOpen(true)}>
            Catatan Baru +
          </button>
        }   
      />

      <main
        className={`workspace${sourcesCollapsed ? " workspace--sources-collapsed" : ""}${
          notesCollapsed ? " workspace--notes-collapsed" : ""
        }`}
        aria-label={`Workspace ${notebook.title}`}
      >
        {/* Panel Kiri: Sumber */}
        <SourcesPanel
          collapsed={sourcesCollapsed}
          onToggle={() => setSourcesCollapsed((v) => !v)}
          sumberView={sumberView}
          activePreview={activePreview}
          onClosePreview={handleClosePreview}
          documents={documents}
          uploads={uploads}
          sourceError={sourceError}
          onAddFile={addFile}
          onPreview={handleSelectDocumentPreview}
          onRename={setRenameDoc}
          onDelete={setDeleteDoc}
          accessToken={accessToken}
        />

        {/* Panel Tengah: Chat AI */}
        <ChatPanel
          chatError={chatError}
          loadingChat={loadingChat}
          messages={messages}
          activePreview={activePreview}
          handleTagClick={handleTagClick}
          handleSelectChapter={handleSelectChapter}
          babTerpilih={babTerpilih}
          documents={documents}
          sendingChat={sendingChat}
          fetchingSummary={fetchingSummary}
          fetchingChapters={fetchingChapters}
          draft={draft}
          setDraft={setDraft}
          chatExpanded={chatExpanded}
          handleSend={handleSend}
          handleKeyDown={handleKeyDown}
          hasDocuments={hasDocuments}
          featureMenuRef={featureMenuRef}
          isFeatureMenuOpen={isFeatureMenuOpen}
          setIsFeatureMenuOpen={setIsFeatureMenuOpen}
          handlePelajariPerBab={handlePelajariPerBab}
          setIsFlashcardModalOpen={setIsFlashcardModalOpen}
          chatInputRef={chatInputRef}
          endRef={endRef}
          activeFlashcards={activeFlashcards}
          setActiveFlashcards={setActiveFlashcards}
        />

        

        {/* Panel Kanan: Catatan */}
        <NotesPanel
          notes={notesApi}
          collapsed={notesCollapsed}
          onToggle={() => setNotesCollapsed((v) => !v)}
          icons={{ toggle: <ToggleSidebarIcon />, rename: <PencilIcon />, trash: <TrashIcon /> }}
        />
      </main>

      <CreateFlashcardModal
          isOpen={isFlashcardModalOpen}
          onClose={() => setIsFlashcardModalOpen(false)}
          documents={documents}
          onCreate={handleCreateFlashcard}
          isLoading={isGeneratingFlashcards}
        />

      {/* Dialog & Toast */}
      {createOpen && (
        <CreateNotebookDialog
          onClose={() => setCreateOpen(false)}
          onCreate={async (title, description) => {
            await handleCreate(title);
            setCreateOpen(false);
          }}
        />
      )}

      {renameDoc && (
        <RenameDocumentDialog
          doc={renameDoc}
          onClose={() => setRenameDoc(null)}
          onRename={renameDocument}
        />
      )}
      {deleteDoc && (
        <ConfirmDeleteDialog
          message="Apakah Anda yakin ingin menghapus sumber ini? Sumber ini akan dihapus secara permanen."
          onCancel={() => setDeleteDoc(null)}
          onConfirm={async () => {
            await removeDocument(deleteDoc.id);
            setDeleteDoc(null);
          }}
        />
      )}
      <ToastStack toasts={toasts} onDismiss={dismiss} /> {/* ToastStack menampilkan notifikasi di pojok kanan bawah */}
    </div>
  );
}

