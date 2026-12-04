# Migrasi Database SiberNote LM

Folder ini berisi data export MongoDB Atlas dan skrip untuk membangun database dari nol.

## Struktur File

```
migrasi/
├── README.md              ← dokumentasi ini
├── SCHEMA.md              ← skema database (ERD & deskripsi collection)
├── setup.ts               ← script import data ke database baru
├── user.json              ← data collection: users
├── notebooks.json         ← data collection: notebooks
├── documents.json         ← data collection: documents
├── chunks.json            ← data collection: chunks
├── messages.json          ← data collection: messages
├── notes.json             ← data collection: notes
├── refreshtokens.json     ← data collection: refreshtokens
└── tableofcontents.json   ← data collection: tableofcontents
```

##  Cara Menjalankan Migrasi

### Prasyarat

- Node.js >= 18
- MongoDB Atlas cluster
- File `.env` sudah diisi dengan `MONGO_URL` yang valid

### Langkah-langkah

1. **Install dependencies**
   ```bash
   cd backend
   npm install
   ```

2. **Set environment variable**
   
   Edit file `backend/.env` dan pastikan `MONGO_URL` mengarah ke database target:
   ```env
   MONGO_URL=mongodb+srv://user:password@cluster.mongodb.net/sibernote_lm?retryWrites=true&w=majority
   ```

3. **Jalankan script migrasi**
   ```bash
   npm run db:migrate
   ```
   
   atau langsung:
   ```bash
   npx tsx migrasi/setup.ts
   ```

4. **Buat index database**
   
   Setelah data diimport, buat index untuk performa optimal:
   ```bash
   npm run db:setup
   ```

### Peringatan

**Script `db:migrate` akan MENGHAPUS semua data yang ada di database target!**

Pastikan:
- Database target adalah database kosong atau development database
- JANGAN jalankan di production database yang sudah berisi data user aktif
- Backup data lama jika diperlukan sebelum menjalankan migrasi

## Yang Dilakukan Script

Script `migrasi/setup.ts` melakukan:

1. **Validasi koneksi** — cek `MONGO_URL` dan koneksi ke MongoDB
2. **Drop collection lama** — hapus semua data di collection target (users, notebooks, dll.)
3. **Parse Extended JSON** — konversi format MongoDB Extended JSON (`$oid`, `$date`) ke native JS
4. **Insert data** — import semua dokumen dari file JSON ke collection
5. **Report** — tampilkan summary jumlah dokumen yang berhasil diimport

## 🗂️ Format Data

File JSON menggunakan **MongoDB Extended JSON v2** format:

```json
{
  "_id": { "$oid": "6abcb09e47b168e70129769b" },
  "email": "user@example.com",
  "createdAt": { "$date": "2026-09-30T06:47:58.278Z" }
}
```

Script otomatis konversi ke native MongoDB types:
- `{"$oid": "..."}` → `ObjectId(...)`
- `{"$date": "..."}` → `Date(...)`
- `{"$numberLong": "..."}` → `Number(...)`

## 📋 Collections yang Diimport

| File JSON             | Collection Target   | Deskripsi                            |
|-----------------------|---------------------|--------------------------------------|
| `user.json`           | `users`             | Data akun user (email, password)     |
| `notebooks.json`      | `notebooks`         | Workspace/notebook user              |
| `documents.json`      | `documents`         | Dokumen yang diupload (PDF, DOCX)    |
| `chunks.json`         | `chunks`            | Chunk teks + embedding untuk RAG     |
| `messages.json`       | `messages`          | Riwayat chat AI per notebook         |
| `notes.json`          | `notes`             | Catatan user                         |
| `refreshtokens.json`  | `refreshtokens`     | Token refresh JWT                    |
| `tableofcontents.json`| `tableofcontents`   | Daftar bab per notebook              |

## 🔗 Langkah Selanjutnya

Setelah migrasi selesai:

1. **Buat index** (jika belum):
   ```bash
   npm run db:setup
   ```

2. **Buat Vector Search Index di MongoDB Atlas**
   
   Vector Search Index hanya bisa dibuat via Atlas UI (tidak bisa via script):
   
   - Login ke [MongoDB Atlas Console](https://cloud.mongodb.com)
   - Pilih cluster → Database → Search Indexes
   - Klik **Create Search Index** → **JSON Editor**
   - Collection: `chunks`
   - Index Name: `chunks_vector_index`
   - Definition:
     ```json
     {
       "fields": [
         {
           "type": "vector",
           "path": "embedding",
           "numDimensions": 3072,
           "similarity": "cosine"
         },
         {
           "type": "filter",
           "path": "documentId"
         }
       ]
     }
     ```
   - Klik **Create Search Index**

3. **Jalankan server backend**
   ```bash
   npm run dev
   ```

## Verifikasi Import

Cek jumlah dokumen di setiap collection via MongoDB Compass atau mongo shell:

```javascript
// Via mongo shell
use sibernote_lm

db.users.countDocuments()
db.notebooks.countDocuments()
db.documents.countDocuments()
db.chunks.countDocuments()
db.messages.countDocuments()
db.notes.countDocuments()
db.refreshtokens.countDocuments()
db.tableofcontents.countDocuments()
```

## 📖 Dokumentasi Lainnya

- **Skema database lengkap**: lihat [SCHEMA.md](./SCHEMA.md)

## Troubleshooting

### Error: `MONGO_URL tidak di-set`
- Pastikan file `.env` ada di folder `backend/`
- Pastikan `MONGO_URL` sudah diisi dengan connection string yang valid

### Error: `Gagal konek ke MongoDB`
- Cek connection string (username, password, cluster URL)
- Cek whitelist IP di MongoDB Atlas (tambahkan IP kamu atau `0.0.0.0/0` untuk allow all)
- Cek koneksi internet

### Error: `File tidak ditemukan`
- Pastikan semua file `.json` ada di folder `backend/migrasi/`
- File yang tidak ada akan di-skip otomatis dengan warning

### Import berhasil tapi data kosong
- Cek isi file `.json` — pastikan file berisi array JSON yang valid
- Cek log output script — lihat jumlah dokumen yang diimport per collection

---

**Dibuat**: Desember 2026  
**Versi**: 1.0  
**Maintainer**: Backend Team — SiberNote LM
