/**
 * migrasi/setup.ts
 *
 * Import data dari file JSON export MongoDB Atlas ke database baru.
 *
 * File yang diimport:
 *   - user.json          → collection: users
 *   - notebooks.json     → collection: notebooks
 *   - documents.json     → collection: documents
 *   - chunks.json        → collection: chunks
 *   - messages.json      → collection: messages
 *   - notes.json         → collection: notes
 *   - refreshtokens.json → collection: refreshtokens
 *   - tableofcontents.json → collection: tableofcontents
 *
 * Cara pakai:
 *   cd backend
 *   npx tsx migrasi/setup.ts
 *
 * Script ini:
 *   1. Koneksi ke MongoDB
 *   2. HAPUS semua data di collection target (drop collection)
 *   3. Import data dari file JSON
 *   4. Report jumlah dokumen yang berhasil diimport
 *
 * PERINGATAN: Script ini akan MENGHAPUS semua data yang ada di database target!
 */

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import mongoose from "mongoose"
import dotenv from "dotenv"

dotenv.config()

const __dirname = fileURLToPath(new URL(".", import.meta.url))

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
}

// ─── Mapping file → collection ────────────────────────────────────────────────

interface ImportConfig {
    file: string
    collection: string
}

const IMPORTS: ImportConfig[] = [
    { file: "user.json", collection: "users" },
    { file: "notebooks.json", collection: "notebooks" },
    { file: "documents.json", collection: "documents" },
    { file: "chunks.json", collection: "chunks" },
    { file: "messages.json", collection: "messages" },
    { file: "notes.json", collection: "notes" },
    { file: "refreshtokens.json", collection: "refreshtokens" },
    { file: "tableofcontents.json", collection: "tableofcontents" },
]

// ─── Konversi Extended JSON → native ──────────────────────────────────────────

/**
 * Konversi MongoDB Extended JSON format ($oid, $date, $numberInt, dll) ke native JS.
 * Ini perlu karena file export dari Atlas pakai format Extended JSON v2.
 */
function parseExtendedJSON(data: unknown): unknown {
    if (data === null || data === undefined) return data
    if (typeof data !== "object") return data

    if (Array.isArray(data)) {
        return data.map((item) => parseExtendedJSON(item))
    }

    const obj = data as Record<string, unknown>

    // ObjectId
    if ("$oid" in obj && typeof obj.$oid === "string") {
        return new mongoose.Types.ObjectId(obj.$oid)
    }

    // Date
    if ("$date" in obj) {
        const dateVal = obj.$date
        if (typeof dateVal === "string") {
            return new Date(dateVal)
        }
        if (typeof dateVal === "object" && dateVal !== null && "$numberLong" in dateVal) {
            return new Date(Number((dateVal as Record<string, unknown>).$numberLong))
        }
        return new Date(dateVal as string)
    }

    // NumberLong
    if ("$numberLong" in obj && typeof obj.$numberLong === "string") {
        return Number(obj.$numberLong)
    }

    // NumberInt
    if ("$numberInt" in obj && typeof obj.$numberInt === "string") {
        return Number(obj.$numberInt)
    }

    // NumberDouble
    if ("$numberDouble" in obj && typeof obj.$numberDouble === "string") {
        return Number(obj.$numberDouble)
    }

    // Recursively process nested objects
    const result: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(obj)) {
        result[key] = parseExtendedJSON(val)
    }
    return result
}

// ─── Import satu file ─────────────────────────────────────────────────────────

async function importFile(
    db: mongoose.mongo.Db,
    filePath: string,
    collectionName: string,
): Promise<number> {
    const content = readFileSync(filePath, "utf-8")
    const rawData = JSON.parse(content) as unknown[]

    if (!Array.isArray(rawData)) {
        throw new Error(`${filePath} bukan array`)
    }

    if (rawData.length === 0) {
        log.warn(`${collectionName}: file kosong, skip`)
        return 0
    }

    // Konversi Extended JSON → native
    const documents = rawData.map((doc) => parseExtendedJSON(doc))

    // Drop collection lama (clear semua data)
    try {
        await db.collection(collectionName).drop()
        log.info(`${collectionName}: collection lama dihapus`)
    } catch (err: unknown) {
        const e = err as { message?: string }
        if (e.message?.includes("ns not found")) {
            // Collection belum ada, aman
        } else {
            throw err
        }
    }

    // Insert semua dokumen
    const result = await db.collection(collectionName).insertMany(documents as mongoose.mongo.Document[])
    return result.insertedCount
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
    console.log(`\n${c.bold}${c.cyan}╔══════════════════════════════════════╗`)
    console.log(`║   SiberNote LM — Database Migration  ║`)
    console.log(`╚══════════════════════════════════════╝${c.reset}\n`)

    log.warn(`${c.bold}Script ini akan MENGHAPUS semua data di database target!${c.reset}`)
    log.info("Tekan Ctrl+C dalam 3 detik untuk membatalkan…\n")
    await new Promise((resolve) => setTimeout(resolve, 3000))

    // 1. Koneksi
    log.section("Koneksi MongoDB")
    const mongoUrl = process.env["MONGO_URL"]
    if (!mongoUrl) {
        log.error("MONGO_URL tidak di-set di .env")
        process.exit(1)
    }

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

    // 2. Import setiap file
    log.section("Import Data")

    const results: { collection: string; count: number }[] = []

    for (const { file, collection } of IMPORTS) {
        const filePath = join(__dirname, file)
        try {
            log.info(`Import ${c.dim}${file}${c.reset} → ${c.bold}${collection}${c.reset}…`)
            const count = await importFile(db, filePath, collection)
            log.ok(`${collection}: ${c.bold}${count}${c.reset} dokumen diimport`)
            results.push({ collection, count })
        } catch (err: unknown) {
            const e = err as { message?: string; code?: string }
            if (e.code === "ENOENT") {
                log.warn(`${file} tidak ditemukan, skip`)
            } else {
                log.error(`Gagal import ${file}: ${e.message}`)
                throw err
            }
        }
    }

    // 3. Summary
    log.section("Summary")
    const totalDocs = results.reduce((sum, r) => sum + r.count, 0)
    for (const { collection, count } of results) {
        console.log(`  ${c.bold}${collection.padEnd(20)}${c.reset} ${c.dim}${count.toLocaleString()} dokumen${c.reset}`)
    }
    console.log(`  ${"─".repeat(40)}`)
    console.log(`  ${c.bold}Total${c.reset}${" ".repeat(15)} ${c.bold}${c.green}${totalDocs.toLocaleString()} dokumen${c.reset}`)

    console.log(`\n${c.bold}${c.green}✔ Import selesai.${c.reset}`)
    console.log(`${c.dim}Jalankan "npm run db:setup" untuk buat index (jika belum).${c.reset}\n`)

    await mongoose.disconnect()
}

main().catch((err: unknown) => {
    const e = err as { message?: string }
    log.error(`Import gagal: ${e.message}`)
    process.exit(1)
})
