import { GoogleGenerativeAI } from "@google/generative-ai"
import type { Types } from "mongoose"
import envVariable from "../utils/ENV.js"
import { createModuleLogger, extractSafeError } from "../config/logger.js"

const llmLogger = createModuleLogger("llm")
const LLM_PROVIDER = "google-gemini"
const LLM_MODEL_NAME = "gemini-3.5-flash"

// ─── AIPORT CONFIG ────────────────────────────────────────────────────────────
const AIPORT_BASE_URL = "https://aiport.id/v1"
const AIPORT_MODEL_NAME = "gemini-3.8-flash"
const AIPORT_PROVIDER = "aiport"

export interface RetrievedChunk {
    documentId: Types.ObjectId
    documentTitle: string
    pageStart: number
    pageEnd: number
    content: string
    score: number
}

export interface ChatHistoryEntry {
    role: "user" | "assistant"
    content: string
}

export interface ParsedCitation {
    citationIndex: number
    documentId: Types.ObjectId
    documentTitle: string
    pageStart: number
    pageEnd: number
    chunkContent: string
}

export interface LLMResult {
    content: string
    citations: ParsedCitation[]
    sourceType: "document" | "ai" | "mixed"
}

const genAI = new GoogleGenerativeAI(envVariable.GEMINI_MODEL)
const model = genAI.getGenerativeModel({ model: LLM_MODEL_NAME })

const buildSourceBlock = (chunks: RetrievedChunk[]): string => {
    if (chunks.length === 0) return ""

    return chunks
        .map((chunk, i) => {
            const index = i + 1
            return [
                `SOURCE [${index}]`,
                `Document: ${chunk.documentTitle}`,
                `Pages: ${chunk.pageStart}–${chunk.pageEnd}`,
                `Content: "${chunk.content}"`,
            ].join("\n")
        })
        .join("\n\n")
}

const buildPrompt = (question: string, chunks: RetrievedChunk[]): string => {
    if (chunks.length === 0) {
        return [
            "Tidak ada dokumen yang relevan ditemukan untuk pertanyaan ini.",
            "Jawab dari pengetahuan umum kamu.",
            `Pertanyaan: ${question}`,
        ].join("\n")
    }

    const sourceBlock = buildSourceBlock(chunks)

    return [
        sourceBlock,
        "",
        "---",
        "Jawab pertanyaan di bawah HANYA berdasarkan SOURCE di atas.",
        "Sertakan citation dengan format [1], [2], dst. di setiap klaim.",
        "Jika ada informasi yang tidak ada di SOURCE, tambahkan dari pengetahuan umum.",
        "jika citation tidak memuat informasi yang ditanyakan tidak usah bilang tidak disebutkan di dalam dokumen SOURCE yang diberikan [1], [2], [3], [4], [5]",
        "Jangan membuat citation yang tidak tersedia dalam SOURCE.",
        "Gunakan Bahasa Indonesia.",
        "",
        `Pertanyaan: ${question}`,
    ].join("\n")
}

const toGeminiHistory = (history: ChatHistoryEntry[]) =>
    history.map((entry) => ({
        role: entry.role === "assistant" ? "model" : "user",
        parts: [{ text: entry.content }],
    }))

const MAX_CITATIONS = 5

const parseCitations = (
    responseText: string,
    chunks: RetrievedChunk[],
): { citations: ParsedCitation[]; content: string } => {
    const found = new Set<number>()
    const regex = /\[(\d+)\]/g
    let match: RegExpExecArray | null

    while ((match = regex.exec(responseText)) !== null) {
        const raw = match[1]
        if (!raw) continue
        const index = parseInt(raw, 10)
        if (index >= 1 && index <= chunks.length) {
            found.add(index)
        }
    }

    // map ke chunk, sort by score descending (paling relevan duluan)
    const candidates = Array.from(found)
        .flatMap((citationIndex) => {
            const chunk = chunks[citationIndex - 1]
            if (!chunk) return []
            return [{ citationIndex, chunk }]
        })
        .sort((a, b) => b.chunk.score - a.chunk.score)

    // deduplikasi: buang yang punya documentId + pageStart sama, ambil yang score tertinggi
    const seen = new Set<string>()
    const deduplicated = candidates.filter(({ chunk }) => {
        const key = `${chunk.documentId.toString()}:${chunk.pageStart}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
    })
    const finalCitations = deduplicated
        .slice(0, MAX_CITATIONS)
        .sort((a, b) => a.citationIndex - b.citationIndex)
        .map(({ citationIndex, chunk }, i) => ({
            oldIndex: citationIndex,
            newIndex: i + 1,
            citation: {
                citationIndex: i + 1,
                documentId: chunk.documentId,
                documentTitle: chunk.documentTitle,
                pageStart: chunk.pageStart,
                pageEnd: chunk.pageEnd,
                chunkContent: chunk.content,
            },
        }))

    let reNumberedText = responseText
    for (const { oldIndex, newIndex } of finalCitations) {
        reNumberedText = reNumberedText.replaceAll(`[${oldIndex}]`, `[__${newIndex}__]`)
    }
    reNumberedText = reNumberedText.replace(/\[__(\d+)__\]/g, "[$1]")

    return {
        citations: finalCitations.map((f) => f.citation),
        content: reNumberedText,
    }
}

const determineSourceType = (
    responseText: string,
    citations: ParsedCitation[],
): "document" | "ai" | "mixed" => {
    const hasDocumentSource = citations.length > 0
    const hasAiSource = /\[AI\]/i.test(responseText)

    if (hasDocumentSource && hasAiSource) return "mixed"
    if (hasDocumentSource) return "document"
    return "ai"
}

// ─── main export ──────────────────────────────────────────────────────────────

/**
 * Jalankan pipeline RAG ke Gemini.
 *
 * @param question   - Pertanyaan user
 * @param chunks     - Hasil vector search (bisa array kosong kalau tidak ada dokumen relevan)
 * @param history    - N pesan terakhir untuk konteks multi-turn (user + assistant bergantian)
 * @returns          - Jawaban Gemini + citations + sourceType siap simpan ke DB
 */
const askLLMViaGemini = async (
    question: string,
    chunks: RetrievedChunk[],
    history: ChatHistoryEntry[],
): Promise<LLMResult> => {
    const startedAt = Date.now()
    const prompt = buildPrompt(question, chunks)

    llmLogger.info(
        {
            event: "ai.generation.started",
            provider: LLM_PROVIDER,
            model: LLM_MODEL_NAME,
            operation: "rag_chat",
            chunksCount: chunks.length,
            historyCount: history.length,
        },
        "LLM generation started",
    )

    try {
        const chat = model.startChat({
            history: toGeminiHistory(history),
        })

        const result = await chat.sendMessage(prompt)
        const responseText = result.response.text()
        const usageMetadata = result.response.usageMetadata

        const { citations, content: reNumberedContent } = parseCitations(responseText, chunks)
        const sourceType = determineSourceType(reNumberedContent, citations)

        llmLogger.info(
            {
                event: "ai.generation.completed",
                provider: LLM_PROVIDER,
                model: LLM_MODEL_NAME,
                operation: "rag_chat",
                durationMs: Date.now() - startedAt,
                citationsCount: citations.length,
                sourceType,
                ...(usageMetadata ? { tokenUsage: usageMetadata } : {}),
            },
            "LLM generation completed",
        )

        return {
            content: reNumberedContent,
            citations,
            sourceType,
        }
    } catch (err) {
        const safeErr = extractSafeError(err)
        llmLogger.error(
            {
                event: "ai.generation.failed",
                provider: LLM_PROVIDER,
                model: LLM_MODEL_NAME,
                operation: "rag_chat",
                durationMs: Date.now() - startedAt,
                errorCategory: safeErr.errorCategory,
                ...(safeErr.providerStatus !== undefined ? { providerStatus: safeErr.providerStatus } : {}),
                err,
            },
            "LLM generation failed",
        )
        throw err
    }
}

// ─── AIport provider ──────────────────────────────────────────────────────────

/**
 * Jalankan pipeline RAG ke AIport (OpenAI-compatible endpoint).
 *
 * Gunakan ini sebagai alternatif jika Gemini sedang limit/down.
 * Untuk switch: di fungsi askLLM di bawah, comment `askLLMViaGemini`
 * dan uncomment `askLLMViaAIport`.
 *
 * Model default: deepseek-v4-flash (bisa ganti ke model lain di AIPORT_MODEL_NAME)
 */
const askLLMViaAIport = async (
    question: string,
    chunks: RetrievedChunk[],
    history: ChatHistoryEntry[],
): Promise<LLMResult> => {
    const startedAt = Date.now()
    const prompt = buildPrompt(question, chunks)

    // Konversi history ke format OpenAI (role: "user"|"assistant")
    const messages: { role: string; content: string }[] = [
        ...history.map((entry) => ({
            role: entry.role, // sudah "user" atau "assistant", tidak perlu konversi
            content: entry.content,
        })),
        { role: "user", content: prompt },
    ]

    llmLogger.info(
        {
            event: "ai.generation.started",
            provider: AIPORT_PROVIDER,
            model: AIPORT_MODEL_NAME,
            operation: "rag_chat",
            chunksCount: chunks.length,
            historyCount: history.length,
        },
        "LLM generation started",
    )

    try {
        const res = await fetch(`${AIPORT_BASE_URL}/chat/completions`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${envVariable.AIPORT_API_KEY}`,
            },
            body: JSON.stringify({
                model: AIPORT_MODEL_NAME,
                messages,
            }),
        })

        if (!res.ok) {
            const errBody = await res.text()
            throw new Error(`AIport error ${res.status}: ${errBody}`)
        }

        const data = await res.json() as {
            choices: { message: { content: string } }[]
            usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number }
        }

        const responseText = data.choices[0]?.message?.content ?? ""

        const { citations, content: reNumberedContent } = parseCitations(responseText, chunks)
        const sourceType = determineSourceType(reNumberedContent, citations)

        llmLogger.info(
            {
                event: "ai.generation.completed",
                provider: AIPORT_PROVIDER,
                model: AIPORT_MODEL_NAME,
                operation: "rag_chat",
                durationMs: Date.now() - startedAt,
                citationsCount: citations.length,
                sourceType,
                ...(data.usage ? { tokenUsage: data.usage } : {}),
            },
            "LLM generation completed",
        )

        return {
            content: reNumberedContent,
            citations,
            sourceType,
        }
    } catch (err) {
        const safeErr = extractSafeError(err)
        llmLogger.error(
            {
                event: "ai.generation.failed",
                provider: AIPORT_PROVIDER,
                model: AIPORT_MODEL_NAME,
                operation: "rag_chat",
                durationMs: Date.now() - startedAt,
                errorCategory: safeErr.errorCategory,
                ...(safeErr.providerStatus !== undefined ? { providerStatus: safeErr.providerStatus } : {}),
                err,
            },
            "LLM generation failed",
        )
        throw err
    }
}

// ─── SWITCH PROVIDER DI SINI ──────────────────────────────────────────────────
// Aktifkan salah satu. Comment yang tidak dipakai.
//
// Opsi 1 — Google Gemini (default):
// export const askLLM = askLLMViaGemini
//
// Opsi 2 — AIport (alternatif kalau Gemini limit/down):
export const askLLM = askLLMViaAIport
