# Skema Database SiberNote LM

Database: **MongoDB Atlas**  
Nama database: `sibernote_lm`  
Total collection: **9**

---

## ERD (Entity Relationship Diagram)

```
┌─────────────┐       ┌──────────────┐       ┌──────────────┐
│    users    │       │  notebooks   │       │  documents   │
│─────────────│       │──────────────│       │──────────────│
│ _id (PK)    │──1:N──│ _id (PK)     │──1:N──│ _id (PK)     │
│ email       │       │ userId (FK)  │       │ notebookId   │
│ username    │       │ title        │       │ (FK)         │
│ password    │       │ description  │       │ title        │
│ avatarUrl   │       │ isPinned     │       │ fileType     │
│ createdAt   │       │ createdAt    │       │ fileUrl      │
│ updatedAt   │       │ updatedAt    │       │ fileSize     │
└─────────────┘       └──────────────┘       │ totalPages   │
                            │                │ parseStatus  │
                            │                │ parseError   │
                            │                │ createdAt    │
                            │                │ updatedAt    │
                            │                └──────────────┘
                            │                       │
                  ┌─────────┼─────────┐             │
                  │         │         │             │
                  ▼         ▼         ▼             ▼
           ┌──────────┐ ┌───────┐ ┌──────────┐ ┌────────┐
           │ messages │ │ notes │ │tableofcon│ │ chunks │
           │──────────│ │───────│ │tents     │ │────────│
           │notebookId│ │note   │ │──────────│ │documen-│
           │role      │ │bookId │ │notebookId│ │tId(FK) │
           │content   │ │title  │ │chapters[]│ │chunkIdx│
           │citations │ │content│ │generated │ │content │
           └──────────┘ └───────┘ └──────────┘ │pageStart│
                                                │pageEnd │
                                                │embed[] │
                                                └────────┘

┌──────────────┐     ┌───────────────┐
│ refreshtokens│     │ flashcardsets │
│──────────────│     │───────────────│
│ userId (FK)  │     │ notebookId(FK)│
│ token        │     │ documentIds[] │
│ expiresAt    │     │ cards[]       │
└──────────────┘     │ generatedAt   │
                     └───────────────┘
```

---

## Detail Collection

### 1. `users`

Akun pengguna aplikasi.

| Field       | Type     | Constraint           | Keterangan                     |
|-------------|----------|----------------------|--------------------------------|
| `_id`       | ObjectId | PK, auto-generate    | ID unik user                   |
| `email`     | String   | required, unique     | Email login                    |
| `username`  | String   | required, unique     | Username tampil                |
| `password`  | String   | required             | Bcrypt hash password           |
| `avatarUrl` | String   | default: `""`        | URL foto profil                |
| `createdAt` | Date     | auto                 | Waktu registrasi               |
| `updatedAt` | Date     | auto                 | Waktu update terakhir          |

**Index:** `email` (unique), `username` (unique)

---

### 2. `notebooks`

Workspace/notebook milik user. Satu user bisa punya banyak notebook.

| Field         | Type     | Constraint        | Keterangan                        |
|---------------|----------|-------------------|-----------------------------------|
| `_id`         | ObjectId | PK, auto-generate | ID unik notebook                  |
| `userId`      | ObjectId | FK → `users`      | Pemilik notebook                  |
| `title`       | String   | required          | Judul notebook                    |
| `description` | String   | required          | Deskripsi notebook                |
| `isPinned`    | Boolean  | default: `false`  | Apakah notebook disematkan        |
| `createdAt`   | Date     | auto              | Waktu dibuat                      |
| `updatedAt`   | Date     | auto              | Waktu update terakhir             |

**Virtual:** `jumlah_sumber` — hitung dokumen yang terhubung ke notebook ini

---

### 3. `documents`

Dokumen yang diupload user ke suatu notebook.

| Field         | Type     | Constraint                             | Keterangan                          |
|---------------|----------|----------------------------------------|-------------------------------------|
| `_id`         | ObjectId | PK, auto-generate                      | ID unik dokumen                     |
| `notebookId`  | ObjectId | FK → `notebooks`                       | Notebook induk                      |
| `title`       | String   | required                               | Nama file dokumen                   |
| `fileType`    | String   | required, enum: pdf/pptx/txt/docx      | Tipe file                           |
| `fileUrl`     | String   | required                               | URL file di Cloudinary              |
| `fileSize`    | Number   | required                               | Ukuran file dalam bytes             |
| `totalPages`  | Number   | default: `0`                           | Jumlah halaman/slide                |
| `parseStatus` | String   | enum: pending/done/error               | Status pemrosesan dokumen           |
| `parseError`  | String   | default: `""`                          | Pesan error jika parseStatus: error |
| `createdAt`   | Date     | auto                                   | Waktu upload                        |
| `updatedAt`   | Date     | auto                                   | Waktu update terakhir               |

**Index:** `notebookId`, `parseStatus`, compound `(notebookId, parseStatus)`

---

### 4. `chunks`

Potongan teks dokumen beserta embedding vektor untuk RAG pipeline.

| Field         | Type       | Constraint        | Keterangan                                    |
|---------------|------------|-------------------|-----------------------------------------------|
| `_id`         | ObjectId   | PK, auto-generate | ID unik chunk                                 |
| `documentId`  | ObjectId   | FK → `documents`  | Dokumen asal chunk                            |
| `chunkIndex`  | Number     | required          | Urutan chunk dalam dokumen (0-based)          |
| `content`     | String     | required          | Teks isi chunk                                |
| `pageStart`   | Number     | required          | Halaman awal chunk dalam dokumen              |
| `pageEnd`     | Number     | required          | Halaman akhir chunk dalam dokumen             |
| `embedding`   | Number[]   | default: `[]`     | Vektor embedding 3072 dimensi (text-embedding-004) |
| `createdAt`   | Date       | auto              | Waktu dibuat                                  |
| `updatedAt`   | Date       | auto              | Waktu update terakhir                         |

**Index:**
- `(documentId, chunkIndex)` — compound index untuk query per dokumen
- `content` text index — full-text search fallback
- **Vector Search Index** `chunks_vector_index` (Atlas only):
  - field `embedding`: vector, 3072 dimensi, cosine similarity
  - field `documentId`: filter

---

### 5. `messages`

Riwayat percakapan chat AI per notebook.

| Field        | Type     | Constraint                            | Keterangan                             |
|--------------|----------|---------------------------------------|----------------------------------------|
| `_id`        | ObjectId | PK, auto-generate                     | ID unik pesan                          |
| `notebookId` | ObjectId | FK → `notebooks`                      | Notebook induk                         |
| `role`       | String   | required, enum: user/assistant        | Pengirim pesan                         |
| `content`    | String   | required                              | Isi pesan                              |
| `citations`  | Array    | default: `[]`                         | Daftar sitasi dokumen (lihat sub-tabel)|
| `sourceType` | String   | enum: document/ai/mixed/null          | Sumber jawaban AI                      |
| `createdAt`  | Date     | auto                                  | Waktu pesan dikirim                    |
| `updatedAt`  | Date     | auto                                  | Waktu update                           |

**Sub-dokumen `citations[]`:**

| Field           | Type     | Keterangan                        |
|-----------------|----------|-----------------------------------|
| `citationIndex` | Number   | Nomor sitasi di teks ([1], [2])   |
| `documentId`    | ObjectId | FK → `documents`                  |
| `documentTitle` | String   | Nama dokumen                      |
| `pageStart`     | Number   | Halaman awal sumber               |
| `pageEnd`       | Number   | Halaman akhir sumber              |
| `chunkContent`  | String   | Teks chunk yang dikutip           |

**Index:** `(notebookId, createdAt)` — untuk query riwayat chat berurutan

---

### 6. `notes`

Catatan manual yang ditulis user di dalam notebook.

| Field        | Type     | Constraint        | Keterangan              |
|--------------|----------|-------------------|-------------------------|
| `_id`        | ObjectId | PK, auto-generate | ID unik catatan         |
| `notebookId` | ObjectId | FK → `notebooks`  | Notebook induk          |
| `title`      | String   | required          | Judul catatan           |
| `content`    | String   | required          | Isi catatan             |
| `createdAt`  | Date     | auto              | Waktu dibuat            |
| `updatedAt`  | Date     | auto              | Waktu update terakhir   |

**Index:** `notebookId`

---

### 7. `refreshtokens`

Token refresh JWT untuk manajemen sesi login.

| Field       | Type     | Constraint        | Keterangan                          |
|-------------|----------|-------------------|-------------------------------------|
| `_id`       | ObjectId | PK, auto-generate | ID unik token                       |
| `userId`    | ObjectId | FK → `users`      | Pemilik token                       |
| `token`     | String   | required, unique  | String JWT refresh token            |
| `expiresAt` | Date     | required          | Waktu kadaluarsa token              |
| `createdAt` | Date     | auto              | Waktu dibuat                        |
| `updatedAt` | Date     | auto              | Waktu update                        |

**Index:**
- `token` (unique) — lookup token saat refresh
- `expiresAt` TTL index (`expireAfterSeconds: 0`) — auto-hapus token yang sudah kadaluarsa

---

### 8. `tableofcontents`

Daftar bab yang di-generate AI dari dokumen-dokumen dalam notebook.

| Field         | Type     | Constraint        | Keterangan                     |
|---------------|----------|-------------------|--------------------------------|
| `_id`         | ObjectId | PK, auto-generate | ID unik ToC                    |
| `notebookId`  | ObjectId | FK → `notebooks`, unique | Notebook induk (1 ToC per notebook) |
| `chapters`    | Array    | default: `[]`     | Daftar bab (lihat sub-tabel)   |
| `generatedAt` | Date     | required          | Waktu terakhir di-generate     |
| `createdAt`   | Date     | auto              | Waktu pertama dibuat           |
| `updatedAt`   | Date     | auto              | Waktu update terakhir          |

**Sub-dokumen `chapters[]`:**

| Field           | Type     | Keterangan                        |
|-----------------|----------|-----------------------------------|
| `chapterNumber` | Number   | Nomor urut bab                    |
| `title`         | String   | Judul bab                         |
| `pageStart`     | Number   | Halaman awal bab                  |
| `pageEnd`       | Number   | Halaman akhir bab                 |
| `documentId`    | ObjectId | FK → `documents` (sumber bab)     |
| `documentTitle` | String   | Nama dokumen asal                 |

**Index:** `notebookId` (unique) — satu notebook hanya punya satu ToC

---

### 9. `flashcardsets`

Set kartu belajar yang di-generate AI dari dokumen-dokumen terpilih.

| Field          | Type       | Constraint                           | Keterangan                            |
|----------------|------------|--------------------------------------|---------------------------------------|
| `_id`          | ObjectId   | PK, auto-generate                    | ID unik flashcard set                 |
| `notebookId`   | ObjectId   | FK → `notebooks`, unique             | Notebook induk (1 set per notebook)   |
| `documentIds`  | ObjectId[] | FK → `documents`                     | Dokumen yang dipakai saat generate    |
| `cards`        | Array      | default: `[]`                        | Daftar kartu (lihat sub-tabel)        |
| `generatedAt`  | Date       | required                             | Waktu terakhir di-generate            |
| `createdAt`    | Date       | auto                                 | Waktu pertama dibuat                  |
| `updatedAt`    | Date       | auto                                 | Waktu update terakhir                 |

**Sub-dokumen `cards[]`:**

| Field           | Type     | Keterangan                        |
|-----------------|----------|-----------------------------------|
| `front`         | String   | Sisi depan kartu (pertanyaan)     |
| `back`          | String   | Sisi belakang kartu (jawaban)     |
| `documentId`    | ObjectId | FK → `documents` (sumber kartu)   |
| `documentTitle` | String   | Nama dokumen asal                 |
| `pageStart`     | Number   | Halaman awal sumber               |
| `pageEnd`       | Number   | Halaman akhir sumber              |

**Index:** `notebookId` (unique) — satu notebook hanya punya satu set flashcard

---

## Ringkasan Relasi

| Dari             | Ke            | Tipe   | Via field                  |
|------------------|---------------|--------|----------------------------|
| `notebooks`      | `users`       | N:1    | `notebooks.userId`         |
| `documents`      | `notebooks`   | N:1    | `documents.notebookId`     |
| `chunks`         | `documents`   | N:1    | `chunks.documentId`        |
| `messages`       | `notebooks`   | N:1    | `messages.notebookId`      |
| `messages`       | `documents`   | N:N    | `messages.citations[].documentId` |
| `notes`          | `notebooks`   | N:1    | `notes.notebookId`         |
| `tableofcontents`| `notebooks`   | 1:1    | `tableofcontents.notebookId` |
| `tableofcontents`| `documents`   | N:N    | `chapters[].documentId`    |
| `flashcardsets`  | `notebooks`   | 1:1    | `flashcardsets.notebookId` |
| `flashcardsets`  | `documents`   | N:N    | `documentIds[]`            |
| `refreshtokens`  | `users`       | N:1    | `refreshtokens.userId`     |

---

## Catatan Teknis

- **Embedding dimensi**: 3072 (model `text-embedding-004` Google)
- **TTL otomatis**: `refreshtokens` auto-hapus via MongoDB TTL index pada field `expiresAt`
- **Vector Search**: hanya tersedia di MongoDB Atlas (tidak bisa di MongoDB lokal)
- **Penomoran halaman**:
  - PDF: nomor halaman asli dari dokumen
  - PPTX: nomor slide
  - DOCX/TXT: dihitung per 3000 karakter (tidak ada halaman fisik, `totalPages = 1`)
