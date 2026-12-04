/**
 * scripts/setup.ts
 *
 * Setup awal database SiberNote LM.
 * Jalankan satu kali di environment baru (VPS baru, dev baru) sebelum server pertama kali dinyalakan.
 *
 * Yang dilakukan:
 *   1. Validasi semua environment variable wajib
 *   2. Koneksi ke MongoDB
 *   3. Buat semua regular index (compound, unique, TTL, text)
 *   4. Buat MongoDB Atlas Vector Search index untuk chunks
 *
 * Cara pakai:
 *   npm run db:setup
 *
 * Script ini idempotent — aman dijalankan berulang kali, index yang sudah ada di-skip.
 */

import mongoose from "mongoose"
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
}

// ─── 1. Validasi env ──────────────────────────────────────────────────────────

const REQUIRED_ENV: { key: string; desc: string }[] = [
    { key: "MONGO_URL",             desc: "MongoDB connection string" },
    { key: "JWT_KEY",               desc: "Secret untuk JWT access token" },
    { key: "REFRESH_TOKEN_KEY",     desc: "Secret untuk JWT refresh token" },
    { key: "GEMINI_EMBEDDING_KEY",  desc: "API key Google Generative AI untuk embedding" },
    { key: "GEMINI_MODEL",          desc: "API key Google Generative AI untuk chat LLM" },
    { key: "GEMINI_MODEL_Flashcard",desc: "API key Google Generative AI untuk flashcard" },
    { key: "CLOUDINARY_CLOUD_NAME", desc: "Cloudinary cloud name" },
    { key: "CLOUDINARY_API_KEY",    desc: "Cloudinary API key" },
    { key: "CLOUDINARY_API_SECRET", desc: "Cloudinary API secret" },
    { key: "UPLOAD_BASE_URL",       desc: "URL publik folder uploads (https://domain.com/uploads)" },
    { key: "UPLOADS_DIR",           desc: "Path absolut folder uploads di server (/var/www/sibernote/uploads)" },
]

const OPTIONAL_ENV: { key: string; desc: string; default: string }[] = [
    { key: "PORT",                      desc: "Port server",               default: "8080" },
    { key: "NODE_ENV",                  desc: "Environment",               default: "development" },
    { key: "AIPORT_API_KEY",            desc: "API key AIport (opsional, untuk fallback LLM)", default: "(kosong)" },
    { key: "LOG_LEVEL",                 desc: "Level logging",             default: "info (prod) / debug (dev)" },
    { key: "LOG_DIR",                   desc: "Direktori log",             default: "./logs" },
    { key: "LOG_TO_FILE",               desc: "Tulis log ke file",         default: "true (prod) / false (dev)" },
    { key: "LOG_RETENTION_INFO_DAYS",   desc: "Retensi log info (hari)",   default: "14" },
    { key: "LOG_RETENTION_ERROR_DAYS",  desc: "Retensi log error (hari)",  default: "30" },
    { key: "LOG_MAX_FILE_SIZE",         desc: "Ukuran maks file log",      default: "20m" },
]

function validateEnv(): boolean {
    log.section("Validasi Environment Variables")

    let allOk = true

    for (const { key, desc } of REQUIRED_ENV) {
        const val = process.env[key]
        if (!val || val.trim() === "") {
            log.error(`${c.bold}${key}${c.reset} — ${desc}`)
            allOk = false
        } else {
            const preview = val.length > 40 ? val.slice(0, 40) + "…" : val
            log.ok(`${c.bold}${key}${c.reset} = ${c.dim}${preview}${c.reset}`)
        }
    }

    console.log()
    log.info("Env opsional (pakai default jika tidak di-set):")
    for (const { key, desc, default: def } of OPTIONAL_ENV) {
        const val = process.env[key]
        if (val) {
            log.ok(`${key} = ${c.dim}${val}${c.reset}`)
        } else {
            log.warn(`${key} tidak di-set → pakai default: ${c.dim}${def}${c.reset}  (${desc})`)
        }
    }

    return allOk
}

// ─── 2. Setup regular indexes ─────────────────────────────────────────────────

type IndexSpec = Record<string, 1 | -1 | "text" | "2dsphere">

interface IndexDef {
    collection: string
    name: string
    spec: IndexSpec
    options?: Record<string, unknown>
}

const INDEXES: IndexDef[] = [
    // users
    { collection: "users", name: "users_email_unique",    spec: { email: 1 },    options: { unique: true } },
    { collection: "users", name: "users_username_unique", spec: { username: 1 }, options: { unique: true } },

    // notebooks — tidak ada index tambahan, hanya userId query lewat find biasa

    // documents
    { collection: "documents", name: "documents_notebookId", spec: { notebookId: 1 } },
    { collection: "documents", name: "documents_parseStatus", spec: { parseStatus: 1 } },
    { collection: "documents", name: "documents_notebookId_parseStatus", spec: { notebookId: 1, parseStatus: 1 } },

    // chunks
    { collection: "chunks", name: "chunks_documentId_chunkIndex", spec: { documentId: 1, chunkIndex: 1 } },
    { collection: "chunks", name: "chunks_content_text",          spec: { content: "text" } },

    // messages
    { collection: "messages", name: "messages_notebookId_createdAt", spec: { notebookId: 1, createdAt: 1 } },

    // notes
    { collection: "notes", name: "notes_notebookId", spec: { notebookId: 1 } },

    // refreshtokens
    { collection: "refreshtokens", name: "refreshtokens_token_unique", spec: { token: 1 }, options: { unique: true } },
    { collection: "refreshtokens", name: "refreshtokens_ttl",          spec: { expiresAt: 1 }, options: { expireAfterSeconds: 0 } },

    // tableofcontents
    { collection: "tableofcontents", name: "toc_notebookId_unique", spec: { notebookId: 1 }, options: { unique: true } },

    // flashcardsets
    { collection: "flashcardsets", name: "flashcardsets_notebookId_unique", spec: { notebookId: 1 }, options: { unique: true } },
]

async function setupIndexes(db: mongoose.mongo.Db): Promise<void> {
    log.section("Regular Indexes")

    for (const idx of INDEXES) {
        try {
            const col = db.collection(idx.collection)
            await col.createIndex(idx.spec, { name: idx.name, ...idx.options })
            log.ok(`${idx.collection}.${idx.name}`)
        } catch (err: unknown) {
            const e = err as { codeName?: string; message?: string }
            if (e.codeName === "IndexAlreadyExists" || e.message?.includes("already exists")) {
                log.skip(`${idx.collection}.${idx.name}`)
            } else {
                log.error(`Gagal buat index ${idx.collection}.${idx.name}: ${e.message}`)
                throw err
            }
        }
    }
}

// ─── 3. Setup vector search index ────────────────────────────────────────────

const EMBEDDING_DIMENSIONS = 3072

async function setupVectorSearchIndex(db: mongoose.mongo.Db): Promise<void> {
    log.section("Vector Search Index (MongoDB Atlas)")

    try {
        await db.command({
            createSearchIndexes: "chunks",
            indexes: [
                {
                    name: "chunks_vector_index",
                    type: "vectorSearch",
                    definition: {
                        fields: [
                            {
                                type: "vector",
                                path: "embedding",
                                numDimensions: EMBEDDING_DIMENSIONS,
                                similarity: "cosine",
                            },
                            {
                                type: "filter",
                                path: "documentId",
                            },
                        ],
                    },
                },
            ],
        })
        log.ok(`chunks.chunks_vector_index (${EMBEDDING_DIMENSIONS} dimensi, cosine)`)
    } catch (err: unknown) {
        const e = err as { codeName?: string; message?: string }
        if (e.codeName === "IndexAlreadyExists" || e.message?.includes("already exists")) {
            log.skip("chunks.chunks_vector_index")
        } else if (e.message?.includes("not supported") || e.message?.includes("Atlas")) {
            log.warn("Vector Search index tidak bisa dibuat di sini.")
            log.warn("Ini fitur MongoDB Atlas — buat manual lewat Atlas UI atau Atlas CLI:")
            console.log(`
  ${c.dim}Buka: https://cloud.mongodb.com
  Database → Search Indexes → Create Search Index → JSON Editor

  Nama index : chunks_vector_index
  Collection : chunks

  {
    "fields": [
      {
        "type": "vector",
        "path": "embedding",
        "numDimensions": ${EMBEDDING_DIMENSIONS},
        "similarity": "cosine"
      },
      {
        "type": "filter",
        "path": "documentId"
      }
    ]
  }${c.reset}
`)
        } else {
            log.error(`Gagal buat vector search index: ${e.message}`)
            throw err
        }
    }
}

// ─── 4. Validasi collections ──────────────────────────────────────────────────

const EXPECTED_COLLECTIONS = [
    "users", "notebooks", "documents", "chunks",
    "messages", "notes", "refreshtokens", "tableofcontents", "flashcardsets",
]

async function validateCollections(db: mongoose.mongo.Db): Promise<void> {
    log.section("Collections")

    const existing = await db.listCollections().toArray()
    const existingNames = new Set(existing.map((c) => c.name))

    for (const name of EXPECTED_COLLECTIONS) {
        if (existingNames.has(name)) {
            const count = await db.collection(name).countDocuments()
            log.ok(`${name} ${c.dim}(${count} dokumen)${c.reset}`)
        } else {
            log.warn(`${name} belum ada — akan dibuat otomatis saat data pertama diinsert`)
        }
    }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
    console.log(`\n${c.bold}${c.cyan}╔══════════════════════════════════════╗`)
    console.log(`║   SiberNote LM — Database Setup      ║`)
    console.log(`╚══════════════════════════════════════╝${c.reset}\n`)

    // 1. Validasi env
    const envOk = validateEnv()
    if (!envOk) {
        console.log()
        log.error("Setup dibatalkan: ada environment variable wajib yang belum di-set.")
        log.info("Salin .env.example ke .env lalu isi nilainya, kemudian jalankan ulang.")
        process.exit(1)
    }

    // 2. Koneksi
    log.section("Koneksi MongoDB")
    const mongoUrl = process.env["MONGO_URL"]!
    log.info(`Connecting ke ${mongoUrl.replace(/\/\/.*@/, "//***@")}…`)

    try {
        await mongoose.connect(mongoUrl)
        log.ok(`Terhubung ke ${c.bold}${mongoose.connection.name}${c.reset} @ ${mongoose.connection.host}`)
    } catch (err: unknown) {
        const e = err as { message?: string }
        log.error(`Gagal konek ke MongoDB: ${e.message}`)
        process.exit(1)
    }

    const db = mongoose.connection.db
    if (!db) {
        log.error("Koneksi database tidak tersedia.")
        process.exit(1)
    }

    // 3. Regular indexes
    await setupIndexes(db)

    // 4. Vector search index
    await setupVectorSearchIndex(db)

    // 5. Validasi collections
    await validateCollections(db)

    // Done
    console.log(`\n${c.bold}${c.green}✔ Setup selesai.${c.reset}`)
    console.log(`${c.dim}Jalankan "npm run db:seed" untuk mengisi data sample (opsional).${c.reset}\n`)

    await mongoose.disconnect()
}

main().catch((err: unknown) => {
    const e = err as { message?: string }
    log.error(`Setup gagal: ${e.message}`)
    process.exit(1)
})
