import { GoogleGenerativeAI } from "@google/generative-ai"
import type { Types } from "mongoose"
import envVariable from "../utils/ENV.js"
import Chunk from "../models/chunk.model.js"
import { createModuleLogger, extractSafeError } from "../config/logger.js"

const flashcardServiceLogger = createModuleLogger("flashcard")
const FLASHCARD_MODEL_NAME = "gemini-3.5-flash"

export interface FlashcardDocument {
    documentId: Types.ObjectId
    documentTitle: string
    totalPages: number
}

export interface ParsedCard {
    front: string
    back: string
    documentId: Types.ObjectId
    documentTitle: string
    pageStart: number
    pageEnd: number
}


// ── Opsi 1: Google Gemini (default) ──────────────────────────────────────────
const genAI = new GoogleGenerativeAI(envVariable.GEMINI_MODEL_Flashcard)
const model = genAI.getGenerativeModel({ model: FLASHCARD_MODEL_NAME })
const FLASHCARD_PROVIDER = "google-gemini"

// ── Opsi 2: AIport (alternatif kalau Gemini limit/down) ──────────────────────
const AIPORT_FLASHCARD_BASE_URL = "https://aiport.id/v1"
const AIPORT_FLASHCARD_MODEL_NAME = "deepseek-v4-flash"
const AIPORT_FLASHCARD_PROVIDER = "aiport"

const MAX_TOTAL_CHUNKS = 80

const fetchChunksSampled = async (
    docs: FlashcardDocument[],
): Promise<Map<string, { chunkIndex: number; pageStart: number; pageEnd: number; content: string }[]>> => {
    const map = new Map<string, { chunkIndex: number; pageStart: number; pageEnd: number; content: string }[]>()

    const perDocSlots = Math.max(1, Math.floor(MAX_TOTAL_CHUNKS / docs.length))

    for (const doc of docs) {
        const total = await Chunk.countDocuments({ documentId: doc.documentId })

        let chunks: { chunkIndex: number; pageStart: number; pageEnd: number; content: string }[]

        if (total <= perDocSlots) {
            chunks = await Chunk.find({ documentId: doc.documentId })
                .select("chunkIndex pageStart pageEnd content")
                .sort({ chunkIndex: 1 })
                .lean()
        } else {
            const step = Math.floor(total / perDocSlots)
            const indices = Array.from({ length: perDocSlots }, (_, i) => i * step)

            const allChunks = await Chunk.find({ documentId: doc.documentId })
                .select("chunkIndex pageStart pageEnd content")
                .sort({ chunkIndex: 1 })
                .lean()

            chunks = indices
                .map((idx) => allChunks[idx])
                .filter((c): c is NonNullable<typeof c> => c !== undefined)
        }

        map.set(doc.documentId.toString(), chunks)
    }

    return map
}


const buildFlashcardPrompt = (
    docs: FlashcardDocument[],
    chunksByDoc: Map<string, { pageStart: number; pageEnd: number; content: string }[]>,
    count: number,
): string => {
    const isMultiDoc = docs.length > 1

    const cardsPerDoc = distributeCards(count, docs.length)

    const docBlocks = docs.map((doc, i) => {
        const chunks = chunksByDoc.get(doc.documentId.toString()) ?? []
        const header = isMultiDoc
            ? `DOKUMEN ${i + 1}: ${doc.documentTitle} (${doc.totalPages} halaman)`
            : `Dokumen: ${doc.documentTitle} (${doc.totalPages} halaman)`

        const chunkLines = chunks.map(
            (c) => `[Halaman ${c.pageStart}–${c.pageEnd}]\n"${c.content.slice(0, 400)}"`,
        )

        const docCardCount = cardsPerDoc[i] ?? 1

        return [header, "", ...chunkLines, `\n→ Buat tepat ${docCardCount} kartu dari dokumen ini.`].join("\n")
    })

    const sourceBlock = docBlocks.join("\n\n---\n\n")

    const exampleCard = isMultiDoc
        ? `{ "front": "...", "back": "...", "documentTitle": "${docs[0]?.documentTitle ?? "Dokumen.pdf"}", "pageStart": 1, "pageEnd": 1 }`
        : `{ "front": "...", "back": "...", "documentTitle": "${docs[0]?.documentTitle ?? "Dokumen.pdf"}", "pageStart": 1, "pageEnd": 1 }`

    return [
        sourceBlock,
        "",
        "---",
        `Buat TEPAT ${count} flashcard dari dokumen di atas.`,
        "",
        "Aturan:",
        "- Sisi depan (front): pertanyaan atau istilah penting",
        "- Sisi belakang (back): jawaban atau penjelasan singkat, maksimal 3 kalimat",
        "- Pilih konsep paling penting dan BERAGAM dari seluruh dokumen, bukan hanya dari bagian awal",
        isMultiDoc
            ? `- Tiap dokumen harus punya minimal 1 kartu (distribusi: ${cardsPerDoc.map((n, i) => `${docs[i]?.documentTitle ?? `dok${i + 1}`}: ${n}`).join(", ")})`
            : "",
        `- Sertakan nama dokumen asli (bukan "DOKUMEN 1") dan nomor halaman sumber untuk setiap kartu`,
        "- Gunakan Bahasa Indonesia",
        "",
        `Return HANYA JSON array berisi tepat ${count} objek:`,
        `[${exampleCard}, ...]`,
    ]
        .filter((line) => line !== "")
        .join("\n")
}

const distributeCards = (total: number, numDocs: number): number[] => {
    const base = Math.floor(total / numDocs)
    const remainder = total % numDocs
    return Array.from({ length: numDocs }, (_, i) => base + (i < remainder ? 1 : 0))
}

const parseAndValidate = (
    raw: string,
    docs: FlashcardDocument[],
    expectedCount: number,
): ParsedCard[] => {
    const parsed = JSON.parse(raw) as unknown

    // AIport/DeepSeek kadang return object wrapper { flashcards: [...] } atau { cards: [...] }
    // alih-alih langsung array — unwrap kalau perlu
    let items: unknown[]
    if (Array.isArray(parsed)) {
        items = parsed
    } else if (typeof parsed === "object" && parsed !== null) {
        const obj = parsed as Record<string, unknown>
        const arrayVal = Object.values(obj).find((v) => Array.isArray(v))
        if (arrayVal) {
            items = arrayVal as unknown[]
        } else {
            throw new Error("Response bukan array")
        }
    } else {
        throw new Error("Response bukan array")
    }

    if (items.length !== expectedCount) {
        throw new Error(`Jumlah kartu tidak sesuai: expected ${expectedCount}, got ${items.length}`)
    }

    const docTitleToId = new Map(docs.map((d) => [d.documentTitle, d.documentId]))
    const validTitles = new Set(docs.map((d) => d.documentTitle))

    return items.map((item, i) => {
        if (typeof item !== "object" || item === null) throw new Error(`Item ${i} bukan object`)

        const c = item as Record<string, unknown>

        if (typeof c.front !== "string" || !c.front.trim()) throw new Error(`front kosong pada item ${i}`)
        if (typeof c.back !== "string" || !c.back.trim()) throw new Error(`back kosong pada item ${i}`)
        if (typeof c.documentTitle !== "string" || !c.documentTitle.trim()) throw new Error(`documentTitle kosong pada item ${i}`)
        if (typeof c.pageStart !== "number" || c.pageStart < 1) throw new Error(`pageStart tidak valid pada item ${i}`)
        if (typeof c.pageEnd !== "number" || c.pageEnd < c.pageStart) throw new Error(`pageEnd tidak valid pada item ${i}`)

        // fallback: kalau Gemini return "DOKUMEN 1" bukan nama file asli
        let resolvedTitle = c.documentTitle as string
        if (!validTitles.has(resolvedTitle)) {
            const match = /^DOKUMEN\s+(\d+)$/i.exec(resolvedTitle.trim())
            if (match) {
                const idx = parseInt(match[1]!, 10) - 1
                const fallback = docs[idx]
                if (fallback) resolvedTitle = fallback.documentTitle
            }
            // kalau masih tidak dikenal, fallback ke dokumen pertama
            if (!validTitles.has(resolvedTitle)) {
                resolvedTitle = docs[0]?.documentTitle ?? resolvedTitle
            }
        }

        const documentId = docTitleToId.get(resolvedTitle)
        if (!documentId) throw new Error(`documentTitle "${resolvedTitle}" tidak dikenal`)

        return {
            front: (c.front as string).trim(),
            back: (c.back as string).trim(),
            documentId,
            documentTitle: resolvedTitle,
            pageStart: c.pageStart as number,
            pageEnd: c.pageEnd as number,
        }
    })
}

const is503 = (err: unknown): boolean => {
    if (typeof err !== "object" || err === null) return false
    const status = (err as { status?: number }).status
    const msg = (err as { message?: string }).message ?? ""
    return status === 503 || msg.includes("503") || msg.toLowerCase().includes("high demand")
}

const generateWithRetry = async (prompt: string, attempt = 0): Promise<string> => {
    const startedAt = Date.now()
    if (attempt === 0) {
        flashcardServiceLogger.info(
            {
                event: "ai.generation.started",
                provider: "google-gemini",
                model: FLASHCARD_MODEL_NAME,
                operation: "flashcard",
            },
            "LLM flashcard generation started",
        )
    }

    try {
        const result = await model.generateContent({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
        })
        const usageMetadata = result.response.usageMetadata
        flashcardServiceLogger.info(
            {
                event: "ai.generation.completed",
                provider: "google-gemini",
                model: FLASHCARD_MODEL_NAME,
                operation: "flashcard",
                durationMs: Date.now() - startedAt,
                attempt: attempt + 1,
                ...(usageMetadata ? { tokenUsage: usageMetadata } : {}),
            },
            "LLM flashcard generation completed",
        )
        return result.response.text()
    } catch (err) {
        if (is503(err) && attempt < 3) {
            const delay = 10_000 * (attempt + 1)
            flashcardServiceLogger.warn(
                {
                    event: "ai.generation.retry",
                    provider: "google-gemini",
                    model: FLASHCARD_MODEL_NAME,
                    operation: "flashcard",
                    attempt: attempt + 1,
                    maxRetries: 3,
                    retryDelayMs: delay,
                    providerStatus: 503,
                },
                "Flashcard generation received 503 overload; retrying",
            )
            await new Promise((resolve) => setTimeout(resolve, delay))
            return generateWithRetry(prompt, attempt + 1)
        }
        const safeErr = extractSafeError(err)
        flashcardServiceLogger.error(
            {
                event: "ai.generation.failed",
                provider: "google-gemini",
                model: FLASHCARD_MODEL_NAME,
                operation: "flashcard",
                durationMs: Date.now() - startedAt,
                errorCategory: safeErr.errorCategory,
                ...(safeErr.providerStatus !== undefined ? { providerStatus: safeErr.providerStatus } : {}),
                err,
            },
            "LLM flashcard generation failed",
        )
        throw err
    }
}

/**
 * Strip <think>...</think> block dari DeepSeek reasoning model,
 * lalu ekstrak JSON array atau object pertama dari string response.
 */
const extractJSON = (raw: string): string => {
    // Hapus blok <think>...</think>
    const stripped = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim()

    // Cari posisi awal JSON array atau object
    const arrayStart = stripped.indexOf("[")
    const objectStart = stripped.indexOf("{")

    let start = -1
    if (arrayStart === -1 && objectStart === -1) return stripped
    if (arrayStart === -1) start = objectStart
    else if (objectStart === -1) start = arrayStart
    else start = Math.min(arrayStart, objectStart)

    // Cari posisi akhir yang sesuai
    const openChar = stripped[start]
    const closeChar = openChar === "[" ? "]" : "}"
    let depth = 0
    let end = -1
    for (let i = start; i < stripped.length; i++) {
        if (stripped[i] === openChar) depth++
        else if (stripped[i] === closeChar) {
            depth--
            if (depth === 0) { end = i; break }
        }
    }

    return end === -1 ? stripped.slice(start) : stripped.slice(start, end + 1)
}

/**
 * Generate flashcard via AIport (OpenAI-compatible endpoint).
 *
 * Gunakan ini jika Gemini sedang limit/down.
 * Untuk switch: di bagian bawah file, comment `generateFlashcardContent = generateWithRetry`
 * dan uncomment `generateFlashcardContent = generateFlashcardContentViaAIport`.
 */
const generateFlashcardContentViaAIport = async (prompt: string): Promise<string> => {
    const startedAt = Date.now()
    flashcardServiceLogger.info(
        {
            event: "ai.generation.started",
            provider: AIPORT_FLASHCARD_PROVIDER,
            model: AIPORT_FLASHCARD_MODEL_NAME,
            operation: "flashcard",
        },
        "LLM flashcard generation started",
    )

    const res = await fetch(`${AIPORT_FLASHCARD_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${envVariable.AIPORT_API_KEY}`,
        },
        body: JSON.stringify({
            model: AIPORT_FLASHCARD_MODEL_NAME,
            messages: [{ role: "user", content: prompt }],
        }),
    })

    if (!res.ok) {
        const errBody = await res.text()
        const aiportErr = new Error(`AIport flashcard error ${res.status}: ${errBody}`)
        const safeErr = extractSafeError(aiportErr)
        flashcardServiceLogger.error(
            {
                event: "ai.generation.failed",
                provider: AIPORT_FLASHCARD_PROVIDER,
                model: AIPORT_FLASHCARD_MODEL_NAME,
                operation: "flashcard",
                durationMs: Date.now() - startedAt,
                errorCategory: safeErr.errorCategory,
                ...(safeErr.providerStatus !== undefined ? { providerStatus: safeErr.providerStatus } : {}),
                err: aiportErr,
            },
            "LLM flashcard generation failed",
        )
        throw aiportErr
    }

    const data = await res.json() as {
        choices: { message: { content: string } }[]
        usage?: object
    }

    const raw = data.choices[0]?.message?.content ?? ""
    // Strip <think>...</think> block dari DeepSeek reasoning model
    // lalu ambil JSON array/object pertama yang ditemukan
    const text = extractJSON(raw)
    flashcardServiceLogger.info(
        {
            event: "ai.generation.completed",
            provider: AIPORT_FLASHCARD_PROVIDER,
            model: AIPORT_FLASHCARD_MODEL_NAME,
            operation: "flashcard",
            durationMs: Date.now() - startedAt,
            ...(data.usage ? { tokenUsage: data.usage } : {}),
        },
        "LLM flashcard generation completed",
    )
    return text
}

// ─── SWITCH PROVIDER FLASHCARD DI SINI ───────────────────────────────────────
// Aktifkan salah satu. Comment yang tidak dipakai.
//
// Opsi 1 — Google Gemini (default):
// const generateFlashcardContent = generateWithRetry
//
// Opsi 2 — AIport (alternatif kalau Gemini limit/down):
const generateFlashcardContent = generateFlashcardContentViaAIport

// ─── main export ──────────────────────────────────────────────────────────────

/**
 * Generate set flashcard dari dokumen-dokumen yang dipilih.
 *
 * @param docs   - Dokumen yang dipilih user (sudah parseStatus: "done")
 * @param count  - Jumlah kartu yang diminta (3 / 5 / 7 / 10)
 * @returns      - Array ParsedCard siap simpan ke DB
 */
export const generateFlashcards = async (
    docs: FlashcardDocument[],
    count: number,
): Promise<ParsedCard[]> => {
    const chunksByDoc = await fetchChunksSampled(docs)
    const prompt = buildFlashcardPrompt(docs, chunksByDoc, count)

    let raw = await generateFlashcardContent(prompt)
    try {
        return parseAndValidate(raw, docs, count)
    } catch (firstErr) {
        flashcardServiceLogger.warn(
            {
                event: "flashcard.validation.retry",
                expectedCount: count,
                err: firstErr,
            },
            "Flashcard output validation failed; retrying generation",
        )
    }

    raw = await generateFlashcardContent(prompt)
    return parseAndValidate(raw, docs, count)
}
