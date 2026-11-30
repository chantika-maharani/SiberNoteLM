import { ChatMessage, CHAT_SKELETON_WIDTHS, SKELETON_LINE_WIDTHS } from "./ChatMessage";
import FlashcardPlayer from "../../flashcarduser";
import { ArrowRightIcon, MenuIcon, SkeletonWave, SpinnerIcon } from "../../components/ui/dashboard";
import { X } from "../sources/SourcesPanel";

export default function ChatPanel({
  chatError, loadingChat, messages, activePreview, handleTagClick, handleSelectChapter,
  babTerpilih, documents, sendingChat, fetchingSummary, fetchingChapters, draft,
  setDraft, chatExpanded, handleSend, handleKeyDown, hasDocuments, featureMenuRef,
  isFeatureMenuOpen, setIsFeatureMenuOpen, handlePelajariPerBab,
  setIsFlashcardModalOpen, chatInputRef, endRef, activeFlashcards, setActiveFlashcards,
}) {
  return (
<section className="panel panel-chat">
          <div className="chat-header-wrap">
            <h2 className="panel-title">Chat AI</h2>
            
            {chatError && (
              <div className="source-error-centered" role="alert">
                <span>{chatError}</span>
                <span className="error-icon" aria-hidden="true">
                  <X />
                </span>
              </div>
            )}
          </div>

          {loadingChat ? (
            <>
              <div className="chat-skeleton" role="status" aria-live="polite" aria-busy="true">
                <p className="chat-skeleton-title">Loading...</p>
                {SKELETON_LINE_WIDTHS.map((width, i) => (
                  <div key={i} className="skeleton skeleton-line" style={{ width }} />
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="chat-messages" role="log">
                {messages.map((m) => (
                    <ChatMessage
                      key={m._id || m.id}
                      message={m}
                      activePreview={activePreview}
                      onTagClick={handleTagClick}
                      onSelectChapter={handleSelectChapter}
                      babTerpilih={babTerpilih}
                      documents={documents}
                    />
                  ))}
                {/* Item sementara saat AI sedang memproses jawaban */}
                {(sendingChat || fetchingSummary && !fetchingChapters) && (
                  <div className="chat-sending-wrapper">
                    <div className="loading-header">
                      <SpinnerIcon/><p className="chat-loading-text">Loading...</p>
                    </div>
                    <div className="chat-skeleton" role="status" aria-live="polite" aria-busy="true">
                      {CHAT_SKELETON_WIDTHS.map((width, i) => (
                        <div key={i} className="skeleton-bar" style={{ width }} />
                      ))}
                    </div>
                  </div>
                )}

                {(fetchingChapters) && (
                  <div className="chat-loading-wrapper">
                    <div className= "loading-header">
                      <SpinnerIcon/> <p className="chat-loading-text">Loading...</p>
                    </div>
                    <SkeletonWave/>
                  </div>
                )}
                <div ref={endRef} />
              </div>
              
                <form
                  className={`chat-input${hasDocuments ? "" : " is-disabled"}${chatExpanded ? " is-expanded" : ""}`}
                  onSubmit={handleSend}
                >
                  <div className="feature-menu-container" ref={featureMenuRef}>
                    {isFeatureMenuOpen && (
                      <>
                      <div className="menu-backdrop" onClick={() => setIsFeatureMenuOpen(false)}/>
                      <div className="feature-dropup-menu">
                        <button
                          type="button"
                          className="dropup-item"
                          disabled={!hasDocuments || fetchingChapters}
                          onClick={handlePelajariPerBab}
                        >
                          Pelajari per bab
                        </button>
                        <button
                          type="button"
                          className={`dropup-item ${!hasDocuments ? "disabled-menu-item" : ""}`}
                          disabled={!hasDocuments}
                          onClick={() => {
                            setIsFeatureMenuOpen(false);
                            if (hasDocuments) setIsFlashcardModalOpen(true);
                          }}
                        >
                          Flashcard
                        </button>
                      </div>
                      </>
                    )}
                      <button
                          type="button"
                          className="chat-menu-btn"
                          aria-label="Opsi obrolan"
                          title="Opsi obrolan"
                          onClick={(e) => setIsFeatureMenuOpen(!isFeatureMenuOpen)}
                        ><MenuIcon/></button>
                  </div>

                  <textarea
                    ref={chatInputRef}
                    rows={1}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={!hasDocuments || sendingChat || fetchingChapters || fetchingSummary}
                    placeholder={
                      !hasDocuments
                        ? " "
                        : " "
                    }
                  />
                  <button
                    type="submit"
                    className="send-btn"
                    aria-label="Kirim pesan"
                    disabled={!hasDocuments || !draft.trim() || sendingChat || fetchingChapters || fetchingSummary}
                  >
                    <ArrowRightIcon />
                  </button>
                </form>
            </>
          )}
          {activeFlashcards && (
            <FlashcardPlayer
              flashcardSet={activeFlashcards}
              onClose={() => setActiveFlashcards(null)} 
            />
          )}
        </section>
  );
}
