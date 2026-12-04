/**
 * scripts/seed.ts
 *
 * Isi database SiberNote LM dengan data sample untuk development/testing.
 *
 * Yang dibuat:
 *   - 2 user (admin + user biasa)
 *   - 2 notebook per user
 *   - 1 document per notebook (parseStatus: "done")
 *   - 5 chunk per document (dengan embedding zero — cukup untuk tes non-vector query)
 *   - 3 message per notebook (1 pasang user+assistant + 1 user saja)
 *   - 1 note per notebook
 *   - 1 TableOfContents per notebook
 *   - 1 FlashcardSet per notebook
 *
 * Cara pakai:
 *   npm run db:seed             → tambah data (skip jika email sudah ada)
 *   npm run db:seed -- --fresh  → hapus semua data lalu seed ulang
 *
 * Script ini TIDAK membuat embedding vektor sungguhan (butuh Gemini API key & quota).
 * Chunk di-seed dengan embedding zero-vector sehingga vector search tidak akan
 * mengembalikan hasil relevan — cukup untuk dev & smoke test.
 */

import mongoose, { Types } from "mongoose"
import bcrypt from "bcrypt"
import dotenv from "dotenv"

dotenv.config()

// ─── Warna terminal ───────────────────────────────────────────────────────────
const c = {
    reset: "\x1b[0m",
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    red: "\x1b[31m",
    cyan: "\x1b[36m",
    bold: "\x1b[1m",
    dim: "\x1b[2m",
}

const log = {
    info: (msg: string) => console.log(`${c.cyan}ℹ${c.reset}  ${msg}`),
    ok: (msg: string) => console.log(`${c.green}✔${c.reset}  ${msg}`),
    warn: (msg: string) => console.log(`${c.yellow}⚠${c.reset}  ${msg}`),
    error: (msg: string) => console.error(`${c.red}✘${c.reset}  ${msg}`),
    section: (msg: string) => console.log(`\n${c.bold}${c.cyan}── ${msg} ──${c.reset}`),
    skip: (msg: string) => console.log(`${c.dim}↷  ${msg} (sudah ada, skip)${c.reset}`),
    created: (msg: string) => console.log(`${c.green}+${c.reset}  ${msg}`),
}

// ─── Flag --fresh ─────────────────────────────────────────────────────────────
const FRESH = process.argv.includes("--fresh")

// ─── Konstanta ────────────────────────────────────────────────────────────────
const EMBEDDING_DIMENSIONS = 3072
const SALT_ROUNDS = 10

// Embedding zero-vector — tidak valid untuk vector search, tapi cukup untuk dev
const zeroEmbedding = (): number[] => Array(EMBEDDING_DIMENSIONS).fill(0)

// ─── Models (inline schema agar script bisa jalan standalone) ─────────────────
// Kita import langsung dari src supaya schema & index tetap konsisten

// Karena tsconfig exclude "scripts", kita pakai dynamic relative import
// dan cast ke any untuk menghindari circular type resolution

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyModel = mongoose.Model<any>

async function loadModels(): Promise<{
    User: AnyModel
    Notebook: AnyModel
    Document: AnyModel
    Chunk: AnyModel
    Message: AnyModel
    Note: AnyModel
    RefreshToken: AnyModel
    TableOfContents: AnyModel
    FlashcardSet: AnyModel
}> {
    const [
        { default: User },
        { default: Notebook },
        { default: Document },
        { default: Chunk },
        { default: Message },
        { default: Note },
        { default: RefreshToken },
        { default: TableOfContents },
        { default: FlashcardSet },
    ] = await Promise.all([
        import("../src/models/user.model.js"),
        import("../src/models/notebook.model.js"),
        import("../src/models/document.model.js"),
        import("../src/models/chunk.model.js"),
        import("../src/models/message.model.js"),
        import("../src/models/note.model.js"),
        import("../src/models/refreshToken.model.js"),
        import("../src/models/toc.model.js"),
        import("../src/models/flashcard.model.js"),
    ])
    return { User, Notebook, Document, Chunk, Message, Note, RefreshToken, TableOfContents, FlashcardSet }
}

// ─── Data sample ──────────────────────────────────────────────────────────────

const USERS = [
    {
        email: "admin@sibernote.dev",
        username: "admin",
        password: "Admin1234!",
        avatarUrl: "",
    },
    {
        email: "budi@sibernote.dev",
        username: "budi_santoso",
        password: "Budi1234!",
        avatarUrl: "",
    },
]

// Notebook titles per user (index cocok dengan USERS)
const NOTEBOOKS = [
    [
        { title: "Sistem Terdistribusi", description: "Catatan kuliah sistem terdistribusi semester 5" },
        { title: "Machine Learning Dasar", description: "Rangkuman konsep ML dari berbagai sumber" },
    ],
    [
        { title: "Pemrograman Web", description: "Materi HTML, CSS, JS, dan React" },
        { title: "Basis Data Lanjut", description: "Catatan indexing, query optimization, NoSQL" },
    ],
]

// ─── Helper ───────────────────────────────────────────────────────────────────

function makeChunks(documentId: Types.ObjectId, documentTitle: string) {
    const rawChunks = [
        {
            chunkIndex: 0,
            pageStart: 1,
            pageEnd: 2,
            content: `Pengantar ${documentTitle}. Bagian ini membahas konsep dasar dan latar belakang topik yang akan dipelajari sepanjang dokumen.`,
        },
        {
            chunkIndex: 1,
            pageStart: 3,
            pageEnd: 5,
            content: `Arsitektur dan komponen utama dalam ${documentTitle}. Setiap komponen memiliki peran yang berbeda dalam sistem secara keseluruhan.`,
        },
        {
            chunkIndex: 2,
            pageStart: 6,
            pageEnd: 8,
            content: `Implementasi dan praktik terbaik ${documentTitle}. Pembahasan mencakup pola desain, trade-off, serta cara menghindari kesalahan umum.`,
        },
        {
            chunkIndex: 3,
            pageStart: 9,
            pageEnd: 11,
            content: `Studi kasus nyata penggunaan ${documentTitle} di industri. Contoh-contoh ini diambil dari sistem skala besar yang sudah berjalan di produksi.`,
        },
        {
            chunkIndex: 4,
            pageStart: 12,
            pageEnd: 14,
            content: `Kesimpulan dan arah pengembangan ke depan dari ${documentTitle}. Tren terkini dan riset yang sedang berlangsung di bidang ini.`,
        },
    ]

    return rawChunks.map((chunk) => ({
        ...chunk,
        documentId,
        embedding: zeroEmbedding(),
    }))
}

function makeMessages(notebookId: Types.ObjectId, documentId: Types.ObjectId, documentTitle: string) {
    const userCitation = {
        citationIndex: 1,
        documentId,
        documentTitle,
        pageStart: 1,
        pageEnd: 2,
        chunkContent: `Pengantar ${documentTitle}. Bagian ini membahas konsep dasar dan latar belakang topik.`,
    }

    return [
        {
            notebookId,
            role: "user",
            content: `Apa yang dibahas dalam dokumen ${documentTitle}?`,
            citations: [],
            sourceType: null,
        },
        {
            notebookId,
            role: "assistant",
            content: `Dokumen ${documentTitle} membahas konsep dasar, arsitektur, implementasi, studi kasus, dan arah pengembangan ke depan di bidang ini [1].`,
            citations: [userCitation],
            sourceType: "document",
        },
        {
            notebookId,
            role: "user",
            content: "Bisa jelaskan lebih detail tentang implementasinya?",
            citations: [],
            sourceType: null,
        },
    ]
}

function makeTOC(notebookId: Types.ObjectId, documentId: Types.ObjectId, documentTitle: string) {
    return {
        notebookId,
        generatedAt: new Date(),
        chapters: [
            { chapterNumber: 1, title: "Pengantar",        pageStart: 1,  pageEnd: 2,  documentId, documentTitle },
            { chapterNumber: 2, title: "Arsitektur Sistem", pageStart: 3,  pageEnd: 5,  documentId, documentTitle },
            { chapterNumber: 3, title: "Implementasi",      pageStart: 6,  pageEnd: 8,  documentId, documentTitle },
            { chapterNumber: 4, title: "Studi Kasus",       pageStart: 9,  pageEnd: 11, documentId, documentTitle },
            { chapterNumber: 5, title: "Kesimpulan",        pageStart: 12, pageEnd: 14, documentId, documentTitle },
        ],
    }
}

function makeFlashcardSet(notebookId: Types.ObjectId, documentId: Types.ObjectId, documentTitle: string) {
    return {
        notebookId,
        documentIds: [documentId],
        generatedAt: new Date(),
        cards: [
            {
                front: `Apa definisi utama dari ${documentTitle}?`,
                back: `${documentTitle} adalah bidang yang mempelajari konsep, arsitektur, dan implementasi sistem yang terkait, dengan penekanan pada praktik terbaik di industri.`,
                documentId,
                documentTitle,
                pageStart: 1,
                pageEnd: 2,
            },
            {
                front: `Sebutkan komponen utama dalam ${documentTitle}!`,
                back: "Komponen utama mencakup lapisan presentasi, lapisan logika bisnis, dan lapisan data, masing-masing dengan tanggung jawab yang terdefinisi dengan jelas.",
                documentId,
                documentTitle,
                pageStart: 3,
                pageEnd: 5,
            },
            {
                front: `Apa pola desain yang umum digunakan dalam ${documentTitle}?`,
                back: "Pola desain yang umum: Repository Pattern, Factory Pattern, dan Observer Pattern — ketiganya membantu memisahkan concerns dan meningkatkan testabilitas.",
                documentId,
                documentTitle,
                pageStart: 6,
                pageEnd: 8,
            },
        ],
    }
}

// ─── Clear data ───────────────────────────────────────────────────────────────

async function clearAllData(models: Awaited<ReturnType<typeof loadModels>>): Promise<void> {
    log.section("Menghapus Data Lama (--fresh)")
    const collections = [
        ["FlashcardSet",    models.FlashcardSet],
        ["TableOfContents", models.TableOfContents],
        ["Note",            models.Note],
        ["Message",         models.Message],
        ["Chunk",           models.Chunk],
        ["Document",        models.Document],
        ["Notebook",        models.Notebook],
        ["RefreshToken",    models.RefreshToken],
        ["User",            models.User],
    ] as const

    for (const [name, model] of collections) {
        const result = await (model as AnyModel).deleteMany({})
        log.warn(`${name}: ${result.deletedCount} dokumen dihapus`)
    }
}

// ─── Seed ─────────────────────────────────────────────────────────────────────

async function seed(models: Awaited<ReturnType<typeof loadModels>>): Promise<void> {
    const { User, Notebook, Document, Chunk, Message, Note, TableOfContents, FlashcardSet } = models

    let totalUsers = 0, totalNotebooks = 0, totalDocuments = 0
    let totalChunks = 0, totalMessages = 0, totalNotes = 0
    let totalTOCs = 0, totalFlashcards = 0

    for (let ui = 0; ui < USERS.length; ui++) {
        const userData = USERS[ui]!

        // ── User ───────────────────────────────────────────────────────────────
        log.section(`User: ${userData.email}`)

        let user = await User.findOne({ email: userData.email })
        if (user) {
            log.skip(`User ${userData.email}`)
        } else {
            const hashed = await bcrypt.hash(userData.password, SALT_ROUNDS)
            user = await User.create({ ...userData, password: hashed })
            log.created(`User: ${userData.email} (password: ${userData.password})`)
            totalUsers++
        }

        const userId = (user as { _id: Types.ObjectId })._id

        // ── Notebooks ──────────────────────────────────────────────────────────
        const notebookDefs = NOTEBOOKS[ui] ?? []

        for (const nbDef of notebookDefs) {
            let notebook = await Notebook.findOne({ userId, title: nbDef.title })
            if (notebook) {
                log.skip(`Notebook "${nbDef.title}"`)
            } else {
                notebook = await Notebook.create({ userId, ...nbDef, isPinned: false })
                log.created(`Notebook: "${nbDef.title}"`)
                totalNotebooks++
            }

            const notebookId = (notebook as { _id: Types.ObjectId })._id
            const docTitle = `${nbDef.title} — Materi Lengkap.pdf`

            // ── Document ───────────────────────────────────────────────────────
            let doc = await Document.findOne({ notebookId, title: docTitle })
            if (doc) {
                log.skip(`Document "${docTitle}"`)
            } else {
                doc = await Document.create({
                    notebookId,
                    title: docTitle,
                    fileType: "pdf",
                    fileUrl: `https://storage.example.com/uploads/${notebookId}/materi.pdf`,
                    fileSize: 1_024_000 + Math.floor(Math.random() * 500_000),
                    totalPages: 14,
                    parseStatus: "done",
                    parseError: "",
                })
                log.created(`Document: "${docTitle}"`)
                totalDocuments++
            }

            const documentId = (doc as { _id: Types.ObjectId })._id

            // ── Chunks ─────────────────────────────────────────────────────────
            const existingChunks = await Chunk.countDocuments({ documentId })
            if (existingChunks > 0) {
                log.skip(`Chunks untuk "${docTitle}" (${existingChunks} sudah ada)`)
            } else {
                const chunks = makeChunks(documentId, nbDef.title)
                await Chunk.insertMany(chunks)
                log.created(`Chunks: ${chunks.length} chunk untuk "${docTitle}" ${c.dim}(zero-embedding)${c.reset}`)
                totalChunks += chunks.length
            }

            // ── Messages ───────────────────────────────────────────────────────
            const existingMsgs = await Message.countDocuments({ notebookId })
            if (existingMsgs > 0) {
                log.skip(`Messages untuk notebook "${nbDef.title}" (${existingMsgs} sudah ada)`)
            } else {
                const messages = makeMessages(notebookId, documentId, nbDef.title)
                await Message.insertMany(messages)
                log.created(`Messages: ${messages.length} pesan untuk "${nbDef.title}"`)
                totalMessages += messages.length
            }

            // ── Note ───────────────────────────────────────────────────────────
            const existingNote = await models.Note.findOne({ notebookId })
            if (existingNote) {
                log.skip(`Note untuk notebook "${nbDef.title}"`)
            } else {
                await Note.create({
                    notebookId,
                    title: `Ringkasan ${nbDef.title}`,
                    content: `# ${nbDef.title}\n\nIni adalah catatan ringkasan untuk notebook ${nbDef.title}.\n\n## Poin Penting\n- Konsep dasar sudah dipahami\n- Implementasi perlu dipraktikkan lebih lanjut\n- Studi kasus sangat membantu pemahaman\n\n## Referensi\nLihat dokumen terlampir untuk detail lebih lanjut.`,
                })
                log.created(`Note: "Ringkasan ${nbDef.title}"`)
                totalNotes++
            }

            // ── TableOfContents ────────────────────────────────────────────────
            const existingTOC = await TableOfContents.findOne({ notebookId })
            if (existingTOC) {
                log.skip(`TOC untuk notebook "${nbDef.title}"`)
            } else {
                await TableOfContents.create(makeTOC(notebookId, documentId, nbDef.title))
                log.created(`TOC: 5 chapter untuk "${nbDef.title}"`)
                totalTOCs++
            }

            // ── FlashcardSet ───────────────────────────────────────────────────
            const existingFC = await FlashcardSet.findOne({ notebookId })
            if (existingFC) {
                log.skip(`FlashcardSet untuk notebook "${nbDef.title}"`)
            } else {
                await FlashcardSet.create(makeFlashcardSet(notebookId, documentId, nbDef.title))
                log.created(`FlashcardSet: 3 kartu untuk "${nbDef.title}"`)
                totalFlashcards++
            }
        }
    }

    // Ringkasan
    log.section("Ringkasan")
    const rows = [
        ["Users",           totalUsers],
        ["Notebooks",       totalNotebooks],
        ["Documents",       totalDocuments],
        ["Chunks",          totalChunks],
        ["Messages",        totalMessages],
        ["Notes",           totalNotes],
        ["TableOfContents", totalTOCs],
        ["FlashcardSets",   totalFlashcards],
    ]
    for (const [label, count] of rows) {
        if ((count as number) > 0) {
            log.ok(`${String(label).padEnd(18)} +${count} dibuat`)
        } else {
            console.log(`${c.dim}  ${String(label).padEnd(18)} (tidak ada yang baru)${c.reset}`)
        }
    }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
    console.log(`\n${c.bold}${c.cyan}╔══════════════════════════════════════╗`)
    console.log(`║   SiberNote LM — Database Seed       ║`)
    if (FRESH) {
        console.log(`║   ${c.red}MODE: --fresh (hapus semua data)${c.cyan}      ║`)
    }
    console.log(`╚══════════════════════════════════════╝${c.reset}\n`)

    const mongoUrl = process.env["MONGO_URL"]
    if (!mongoUrl) {
        log.error("MONGO_URL tidak di-set di environment. Pastikan .env sudah dikonfigurasi.")
        process.exit(1)
    }

    log.section("Koneksi MongoDB")
    log.info(`Connecting ke ${mongoUrl.replace(/\/\/.*@/, "//***@")}…`)

    try {
        await mongoose.connect(mongoUrl)
        log.ok(`Terhubung ke ${c.bold}${mongoose.connection.name}${c.reset} @ ${mongoose.connection.host}`)
    } catch (err: unknown) {
        const e = err as { message?: string }
        log.error(`Gagal konek ke MongoDB: ${e.message}`)
        process.exit(1)
    }

    const models = await loadModels()

    if (FRESH) {
        await clearAllData(models)
    }

    await seed(models)

    console.log(`\n${c.bold}${c.green}✔ Seed selesai.${c.reset}`)
    console.log(`${c.dim}Akun yang tersedia:${c.reset}`)
    for (const u of USERS) {
        console.log(`  ${c.dim}email: ${u.email}  |  password: ${u.password}${c.reset}`)
    }
    console.log(`${c.dim}`)
    console.log(`Catatan: chunk di-seed dengan zero-embedding.`)
    console.log(`Vector search tidak akan mengembalikan hasil relevan — ini wajar untuk dev.${c.reset}\n`)

    await mongoose.disconnect()
}

main().catch((err: unknown) => {
    const e = err as { message?: string }
    log.error(`Seed gagal: ${e.message}`)
    process.exit(1)
})
