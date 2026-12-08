import { GoogleGenerativeAI } from "@google/generative-ai"
import type { Types } from "mongoose"
import envVariable from "../utils/ENV.js"
import Chunk from "../models/chunk.model.js"
import { createModuleLogger, extractSafeError } from "../config/logger.js"

const tocServiceLogger = createModuleLogger("toc")
const TOC_MODEL_NAME = "gemini-3.1-flash-lite"

// ─── types ────────────────────────────────────────────────────────────────────

export interface TocDocument {
    documentId: Types.ObjectId
    documentTitle: string
    totalPages: number
}

export interface ParsedChapter {
    chapterNumber: number
    title: string
    pageStart: number
    pageEnd: number
    documentId: Types.ObjectId
    documentTitle: string
}

// ─── setup ────────────────────────────────────────────────────────────────────

// ── Opsi 1: Google Gemini (default) ──────────────────────────────────────────
const genAI = new GoogleGenerativeAI(envVariable.GEMINI_MODEL)
const model = genAI.getGenerativeModel({ model: TOC_MODEL_NAME })

// ── Opsi 2: AIport (alternatif kalau Gemini limit/down) ──────────────────────
const AIPORT_TOC_BASE_URL = "https://aiport.id/v1"
const AIPORT_TOC_MODEL_NAME = "deepseek-v4-flash"
const AIPORT_TOC_PROVIDER = "aiport"
const TOC_PROVIDER = "google-gemini"

/** Maksimal chunk yang dikirim ke Gemini — batasi token */
const MAX_CHUNKS = 300

// ─── build prompt ─────────────────────────────────────────────────────────────

const buildTocPrompt = (
    docs: TocDocument[],
    chunksByDoc: Map<string, { pageStart: number; pageEnd: number; content: string; chunkIndex?: number }[]>,
): string => {
    const isMultiDoc = docs.length > 1

    const docBlocks = docs.map((doc, i) => {
        const chunks = chunksByDoc.get(doc.documentId.toString()) ?? []

        // Deteksi apakah dokumen ini adalah DOCX/TXT (semua chunk di halaman 1)
        const isDocxLike = doc.totalPages === 1 && chunks.every((c) => c.pageStart === 1 && c.pageEnd === 1)

        const header = isMultiDoc
            ? `DOKUMEN ${i + 1}: ${doc.documentTitle} (${doc.totalPages} halaman)`
            : `Dokumen: ${doc.documentTitle} (${doc.totalPages} halaman)`

        const chunkLines = isDocxLike
            ? chunks.map((c, idx) => {
                  const pos = idx + 1
                  const totalChunks = chunks.length
                  // Kalau hanya 1 chunk, kirim konten penuh — tidak ada alasan truncate
                  // Kalau multi-chunk, batasi 800 karakter per chunk agar tidak overload token
                  const preview = totalChunks === 1 ? c.content : c.content.slice(0, 800)
                  return `[Bagian ${pos}/${totalChunks}]\n"${preview}"`
              })
            : chunks.map(
                  (c) => `[Halaman ${c.pageStart}–${c.pageEnd}]\n"${c.content.slice(0, 400)}"`,
              )

        return [header, "", ...chunkLines].join("\n")
    })

    const sourceBlock = docBlocks.join("\n\n---\n\n")

    // Deteksi apakah semua dokumen adalah DOCX-like (tidak punya info halaman)
    const allDocxLike = docs.every((doc) => {
        const chunks = chunksByDoc.get(doc.documentId.toString()) ?? []
        return doc.totalPages === 1 && chunks.every((c) => c.pageStart === 1 && c.pageEnd === 1)
    })

    const returnExample = isMultiDoc
        ? `[
  { "chapterNumber": 1, "title": "Pendahuluan", "pageStart": 1, "pageEnd": 1, "documentTitle": "${docs[0]?.documentTitle ?? "Dokumen.pdf"}" },
  { "chapterNumber": 1, "title": "Pengenalan Jaringan", "pageStart": 1, "pageEnd": 1, "documentTitle": "${docs[1]?.documentTitle ?? "Dokumen2.pdf"}" }
]`
        : allDocxLike
          ? `[
  { "chapterNumber": 1, "title": "Pendahuluan", "pageStart": 1, "pageEnd": 1 },
  { "chapterNumber": 2, "title": "Analisis Kebutuhan", "pageStart": 1, "pageEnd": 1 }
]`
          : `[
  { "chapterNumber": 1, "title": "Pendahuluan", "pageStart": 1, "pageEnd": 10 },
  { "chapterNumber": 2, "title": "Normalisasi", "pageStart": 11, "pageEnd": 30 }
]`

    const docInstruction = isMultiDoc
        ? "Susun daftar bab dari semua dokumen di atas. Sertakan nama dokumen asal untuk setiap bab."
        : "Susun daftar bab dari dokumen di atas."

    const pageNote = allDocxLike
        ? "- Dokumen ini tidak memiliki nomor halaman fisik (format DOCX/TXT). Gunakan pageStart: 1 dan pageEnd: 1 untuk semua bab."
        : "- Jika dokumen memiliki halaman daftar isi, gunakan informasi dari sana."

    return [
        sourceBlock,
        "",
        "---",
        docInstruction,
        "",
        "Aturan:",
        pageNote,
        "- Identifikasi SEMUA bab utama yang ada dalam dokumen berdasarkan judul, heading, atau struktur konten.",
        "- Jangan melewatkan bab manapun — pastikan seluruh bab dari awal hingga akhir dokumen tercakup.",
        "- Gunakan Bahasa Indonesia untuk judul bab.",
        isMultiDoc ? `- Sertakan field "documentTitle" dengan NAMA FILE ASLI dokumen (contoh: "${docs[0]?.documentTitle ?? "NamaFile.pdf"}"), BUKAN label "DOKUMEN 1" atau "DOKUMEN 2".` : "",
        "",
        "Return HANYA JSON array, tanpa teks lain:",
        returnExample,
    ]
        .filter((line) => line !== null)
        .join("\n")
}

// ─── fetch chunks ─────────────────────────────────────────────────────────────

const fetchChunksForDocs = async (
    docs: TocDocument[],
): Promise<Map<string, { pageStart: number; pageEnd: number; content: string; chunkIndex: number }[]>> => {
    const perDocLimit = Math.max(1, Math.floor(MAX_CHUNKS / docs.length))
    const map = new Map<string, { pageStart: number; pageEnd: number; content: string; chunkIndex: number }[]>()

    for (const doc of docs) {
        const total = await Chunk.countDocuments({ documentId: doc.documentId })

        // Deteksi apakah DOCX/TXT: cek apakah totalPages == 1
        // Untuk DOCX, kita kirim SEMUA chunk karena semua berada di "halaman 1"
        // — strategi front/tail tidak berlaku karena tidak ada posisi halaman bermakna
        const isDocxLike = doc.totalPages === 1

        let chunks: { pageStart: number; pageEnd: number; content: string; chunkIndex: number }[]

        if (isDocxLike || total <= perDocLimit) {
            // Untuk DOCX: ambil semua, dibatasi MAX_CHUNKS total
            const limit = isDocxLike ? MAX_CHUNKS : total
            chunks = await Chunk.find({ documentId: doc.documentId })
                .select("pageStart pageEnd content chunkIndex")
                .sort({ chunkIndex: 1 })
                .limit(limit)
                .lean()
        } else {
            // PDF: ambil chunk awal lebih banyak — daftar isi biasanya di awal dokumen
            // 70% dari slot untuk awal, 30% untuk sisa dokumen
            const frontSlots = Math.ceil(perDocLimit * 0.7)
            const tailSlots = perDocLimit - frontSlots

            const frontChunks = await Chunk.find({ documentId: doc.documentId })
                .select("pageStart pageEnd content chunkIndex")
                .sort({ chunkIndex: 1 })
                .limit(frontSlots)
                .lean()

            const tailChunks = await Chunk.find({ documentId: doc.documentId })
                .select("pageStart pageEnd content chunkIndex")
                .sort({ chunkIndex: -1 })
                .limit(tailSlots)
                .lean()

            // gabung, deduplikasi per halaman, sort ascending
            const combined = [...frontChunks, ...tailChunks]
            const unique = combined.filter(
                (c, i, arr) =>
                    arr.findIndex((x) => x.pageStart === c.pageStart && x.pageEnd === c.pageEnd) === i,
            )
            chunks = unique.sort((a, b) => a.pageStart - b.pageStart)
        }

        map.set(doc.documentId.toString(), chunks)
    }

    return map
}

// ─── parse + validate response ────────────────────────────────────────────────

const parseAndValidate = (
    raw: string,
    docs: TocDocument[],
): ParsedChapter[] => {
    const parsed = JSON.parse(raw) as unknown

    // AIport/DeepSeek kadang return object wrapper { chapters: [...] } atau { toc: [...] }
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
            throw new Error("Response bukan array atau kosong")
        }
    } else {
        throw new Error("Response bukan array atau kosong")
    }

    if (items.length === 0) {
        throw new Error("Response bukan array atau kosong")
    }

    const docTitleToId = new Map(docs.map((d) => [d.documentTitle, d.documentId]))
    const isMultiDoc = docs.length > 1

    return items.map((item, i) => {
        if (typeof item !== "object" || item === null) {
            throw new Error(`Item ke-${i} bukan object`)
        }

        const c = item as Record<string, unknown>

        if (
            typeof c.chapterNumber !== "number" ||
            typeof c.title !== "string" || !c.title.trim() ||
            typeof c.pageStart !== "number" ||
            typeof c.pageEnd !== "number" ||
            c.pageStart < 1 ||
            c.pageEnd < c.pageStart
        ) {
            throw new Error(`Field tidak valid pada item ke-${i}`)
        }

        let documentId: Types.ObjectId
        let documentTitle: string

        if (isMultiDoc) {
            if (typeof c.documentTitle !== "string" || !c.documentTitle.trim()) {
                throw new Error(`documentTitle kosong pada item ke-${i}`)
            }

            // coba lookup langsung dengan nama dokumen
            let id = docTitleToId.get(c.documentTitle)

            // fallback: Gemini kadang return "DOKUMEN 1" alih-alih nama file asli
            // coba parse nomor dari format "DOKUMEN N" dan map ke docs[N-1]
            if (!id) {
                const match = /^DOKUMEN\s+(\d+)$/i.exec(c.documentTitle.trim())
                if (match) {
                    const idx = parseInt(match[1]!, 10) - 1
                    const fallbackDoc = docs[idx]
                    if (fallbackDoc) {
                        id = fallbackDoc.documentId
                        c.documentTitle = fallbackDoc.documentTitle
                    }
                }
            }

            if (!id) {
                // last resort: assign ke dokumen pertama dan log warning
                const fallbackDoc = docs[0]!
                tocServiceLogger.warn(
                    {
                        event: "toc.document_title.fallback",
                        fallbackDocumentId: fallbackDoc.documentId.toString(),
                    },
                    "Unknown documentTitle returned by LLM; falling back to first document",
                )
                id = fallbackDoc.documentId
                c.documentTitle = fallbackDoc.documentTitle
            }

            documentId = id
            documentTitle = c.documentTitle as string
        } else {
            const singleDoc = docs[0]
            if (!singleDoc) throw new Error("Tidak ada dokumen")
            documentId = singleDoc.documentId
            documentTitle = singleDoc.documentTitle
        }

        return {
            chapterNumber: c.chapterNumber,
            title: c.title.trim(),
            pageStart: c.pageStart,
            pageEnd: c.pageEnd,
            documentId,
            documentTitle,
        }
    })
}

const is503 = (err: unknown): boolean => {
    if (typeof err !== "object" || err === null) return false
    const status = (err as { status?: number }).status
    const msg = (err as { message?: string }).message ?? ""
    return status === 503 || msg.includes("503") || msg.toLowerCase().includes("high demand")
}

const RETRY_503_DELAY_MS = 10_000
const MAX_503_RETRIES = 3

const generateContentWithRetry = async (
    prompt: string,
    attempt = 0,
): Promise<string> => {
    const startedAt = Date.now()
    if (attempt === 0) {
        tocServiceLogger.info(
            {
                event: "ai.generation.started",
                provider: "google-gemini",
                model: TOC_MODEL_NAME,
                operation: "toc",
            },
            "LLM ToC generation started",
        )
    }

    try {
        const result = await model.generateContent({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
        })
        const usageMetadata = result.response.usageMetadata
        tocServiceLogger.info(
            {
                event: "ai.generation.completed",
                provider: "google-gemini",
                model: TOC_MODEL_NAME,
                operation: "toc",
                durationMs: Date.now() - startedAt,
                attempt: attempt + 1,
                ...(usageMetadata ? { tokenUsage: usageMetadata } : {}),
            },
            "LLM ToC generation completed",
        )
        return result.response.text()
    } catch (err) {
        if (is503(err) && attempt < MAX_503_RETRIES) {
            const delay = RETRY_503_DELAY_MS * (attempt + 1)
            tocServiceLogger.warn(
                {
                    event: "ai.generation.retry",
                    provider: "google-gemini",
                    model: TOC_MODEL_NAME,
                    operation: "toc",
                    attempt: attempt + 1,
                    maxRetries: MAX_503_RETRIES,
                    retryDelayMs: delay,
                    providerStatus: 503,
                },
                "ToC generation received 503 overload; retrying",
            )
            await new Promise((resolve) => setTimeout(resolve, delay))
            return generateContentWithRetry(prompt, attempt + 1)
        }
        const safeErr = extractSafeError(err)
        tocServiceLogger.error(
            {
                event: "ai.generation.failed",
                provider: "google-gemini",
                model: TOC_MODEL_NAME,
                operation: "toc",
                durationMs: Date.now() - startedAt,
                errorCategory: safeErr.errorCategory,
                ...(safeErr.providerStatus !== undefined ? { providerStatus: safeErr.providerStatus } : {}),
                err,
            },
            "LLM ToC generation failed",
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
 * Generate ToC via AIport (OpenAI-compatible endpoint).
 *
 * Gunakan ini jika Gemini sedang limit/down.
 * Untuk switch: di bagian bawah file, comment `generateTocContent = generateContentWithRetry`
 * dan uncomment `generateTocContent = generateTocContentViaAIport`.
 */
const generateTocContentViaAIport = async (prompt: string): Promise<string> => {
    const startedAt = Date.now()
    tocServiceLogger.info(
        {
            event: "ai.generation.started",
            provider: AIPORT_TOC_PROVIDER,
            model: AIPORT_TOC_MODEL_NAME,
            operation: "toc",
        },
        "LLM ToC generation started",
    )

    const res = await fetch(`${AIPORT_TOC_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${envVariable.AIPORT_API_KEY}`,
        },
        body: JSON.stringify({
            model: AIPORT_TOC_MODEL_NAME,
            messages: [{ role: "user", content: prompt }],
        }),
    })

    if (!res.ok) {
        const errBody = await res.text()
        const aiportErr = new Error(`AIport toc error ${res.status}: ${errBody}`)
        const safeErr = extractSafeError(aiportErr)
        tocServiceLogger.error(
            {
                event: "ai.generation.failed",
                provider: AIPORT_TOC_PROVIDER,
                model: AIPORT_TOC_MODEL_NAME,
                operation: "toc",
                durationMs: Date.now() - startedAt,
                errorCategory: safeErr.errorCategory,
                ...(safeErr.providerStatus !== undefined ? { providerStatus: safeErr.providerStatus } : {}),
                err: aiportErr,
            },
            "LLM ToC generation failed",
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
    tocServiceLogger.info(
        {
            event: "ai.generation.completed",
            provider: AIPORT_TOC_PROVIDER,
            model: AIPORT_TOC_MODEL_NAME,
            operation: "toc",
            durationMs: Date.now() - startedAt,
            ...(data.usage ? { tokenUsage: data.usage } : {}),
        },
        "LLM ToC generation completed",
    )
    return text
}

// ─── SWITCH PROVIDER TOC DI SINI ─────────────────────────────────────────────
// Aktifkan salah satu. Comment yang tidak dipakai.
//
// Opsi 1 — Google Gemini (default):
// const generateTocContent = generateContentWithRetry
//
// Opsi 2 — AIport (alternatif kalau Gemini limit/down):
const generateTocContent = generateTocContentViaAIport

// ─── main export ──────────────────────────────────────────────────────────────

/**
 * Generate daftar bab dari dokumen-dokumen di notebook.
 * Kirim chunks ke Gemini dengan Structured Output, parse hasilnya.
 */
export const generateToc = async (docs: TocDocument[]): Promise<ParsedChapter[]> => {
    const chunksByDoc = await fetchChunksForDocs(docs)
    const prompt = buildTocPrompt(docs, chunksByDoc as Map<string, { pageStart: number; pageEnd: number; content: string; chunkIndex?: number }[]>)

    const raw = await generateTocContent(prompt)
    return parseAndValidate(raw, docs)
}
