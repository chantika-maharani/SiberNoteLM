import { useLayoutEffect, useState } from "react";
import ReactMarkdown from "react-markdown";

export const SKELETON_LINE_WIDTHS = ["100%", "75%", "86%", "80%", "94%", "100%"];

// Lama loading simulasi (ms). Hapus bersama fetchChatHistory saat memakai backend.
const CHAT_LOAD_DELAY_MS = 1500;

// Mengambil riwayat chat.
// TODO (sprint 3): ganti dengan request ke backend saat endpoint riwayat chat tersedia.
function fetchChatHistory() {
  return new Promise((resolve) => {
    setTimeout(() => resolve(SAMPLE_MESSAGES), CHAT_LOAD_DELAY_MS);
  });
}

// 1. Komponen TagRujukan (Pil) sesuai spesifikasi
export function TagRujukan({ nomor, documentTitle, pageStart, isActive, onClick }) {
  return (
    <button
      type="button"
      className={`citation-badge${isActive ? " is-active" : ""}`}
      onClick={onClick}
      title={`${documentTitle} (Halaman ${pageStart})`}
    >
      [{nomor}]
    </button>
  );
}

export function ChatMessage({ message, activePreview, onTagClick, onSelectChapter, babTerpilih, documents }) {
  const isUser = message.role === "user" || message.role === "human";

  if (isUser) {
    return (
      <div className="msg msg-user">
        <div className="bubble">
          <p>{message.content || message.text}</p>
        </div>
      </div>
    );
  }

  // --- DEDUPLIKASI & PEMBATASAN MAKSIMAL 3 TAG ---
  const rawCitations = message.citations || [];
  const uniqueCitations = [];
  const seenKeys = new Set();

  for (const c of rawCitations) {
    const key = `${c.documentId || c.documentTitle}-${c.pageStart}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      uniqueCitations.push(c);
    }
  }

  const displayCitations = uniqueCitations.slice();

  return (
      <div className="msg msg-ai">
        <div className="ai-text">
          <ReactMarkdown>{message.content || message.text}</ReactMarkdown>
        </div>

        {message.isChapterList && message.chapters && (
        <div className="chapter-list-container">
          {message.chapters.map((chap, index) => {
            // Cek jika multi dokumen, tambahkan judul dokumen
            const parentDoc = documents?.find((doc) => doc._id === chap.documentId || doc.id === chap.documentId);
            if (!parentDoc) { 
              return null;
            }
            const liveTitle = parentDoc ? (parentDoc.title || parentDoc.name) : chap.documentTitle;
            const docLabel = message.hasMultipleDocs && liveTitle 
                               ? `${liveTitle.replace(/_/g, " ")}, ` 
                               : '';
            
            // Format string teks sesuai Acceptance Criteria (Bab X Judul (hlm. Y-Z))
            const label = `Bab ${chap.chapterNumber} ${chap.title} (${docLabel}hlm. ${chap.pageStart}–${chap.pageEnd})`;
            
            // CEK APAKAH TOMBOL INI ADALAH BAB YANG TERPILIH
            const isSelected = babTerpilih && 
                               babTerpilih.chapterNumber === chap.chapterNumber && 
                               babTerpilih.documentId === chap.documentId;

            return (
              <button
                key={`chap-${chap.chapterNumber}-${index}`}
                type="button"
                className={`chapter-btn${isSelected ? " is-selected" : ""}`}
                onClick={() => onSelectChapter(chap)}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {displayCitations.length > 0 && (
        <div className="citations-wrapper">
          {displayCitations.map((c, index) => {
            const isActive =
              activePreview &&
              activePreview.documentId === (c.documentId || c.documentTitle) &&
              activePreview.pageStart === c.pageStart;

            return (
              <TagRujukan
                key={c.citationIndex || index}
                nomor={index + 1}
                documentTitle={c.documentTitle}
                pageStart={c.pageStart}
                isActive={isActive}
                onClick={() => onTagClick && onTagClick(c, message._id || message.id)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}




export const CHAT_SKELETON_WIDTHS = ["100%", "80%", "60%"];
const CHAT_INPUT_MAX_HEIGHT = 160; 
export function useAutoGrowTextarea(ref, value, maxHeight = CHAT_INPUT_MAX_HEIGHT) {
  const [expanded, setExpanded] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto"; // supaya tinggi bisa menyusut saat teks dihapus
    const full = el.scrollHeight;
    el.style.height = `${Math.min(full, maxHeight)}px`;
    el.style.overflowY = full > maxHeight ? "auto" : "hidden";

    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 18;
    if (!value) setExpanded(false);
    else if (full > lineHeight * 1.5) setExpanded(true);
  }, [ref, value, maxHeight, expanded]);

  return expanded;
}


