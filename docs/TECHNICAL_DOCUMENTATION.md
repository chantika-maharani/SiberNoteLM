# Dokumentasi Teknis SiberNote LM

> Dokumen ini disusun berdasarkan hasil audit langsung terhadap source code, konfigurasi, skema basis data, dan infrastruktur deployment pada repository **SiberNote LM** untuk keperluan serah terima proyek, pemeliharaan, pengembangan lanjutan, serta penilaian akademik.

---

## Daftar Isi

- [A. Pendahuluan](#a-pendahuluan)
- [B. Teknologi yang Digunakan](#b-teknologi-yang-digunakan)
- [C. Arsitektur Sistem](#c-arsitektur-sistem)
- [D. Struktur Folder](#d-struktur-folder)
- [E. Panduan Instalasi dan Konfigurasi](#e-panduan-instalasi-dan-konfigurasi)
- [F. Arsitektur dan Alur Fitur](#f-arsitektur-dan-alur-fitur)
- [G. Dokumentasi API](#g-dokumentasi-api)
- [H. Database Overview](#h-database-overview)
- [I. Panduan Pengujian](#i-panduan-pengujian)
- [J. Keputusan Teknis](#j-keputusan-teknis)
- [K. Batasan Sistem](#k-batasan-sistem)
- [L. Deployment dan Maintenance](#l-deployment-dan-maintenance)

---

## A. Pendahuluan

### 1. Deskripsi SiberNote LM
**SiberNote LM** adalah aplikasi web asisten belajar berbasis *Artificial Intelligence* (AI) yang menggunakan pendekatan *Retrieval-Augmented Generation* (RAG). Pengguna mengunggah dokumen materi pembelajaran ke dalam ruang kerja terorganisasi (*Notebook*), lalu berinteraksi dengan AI melalui tanya jawab berbasis dokumen, pemetaan daftar bab (*Table of Contents*), ringkasan per bab, pembuatan *flashcard*, serta pencatatan pribadi. Setiap jawaban AI berbasis dokumen disertai tag sitasi (`[1]`, `[2]`, dst.) yang merujuk langsung pada nama dokumen dan nomor halaman sumber sehingga pengguna dapat memverifikasi keakuratan jawaban.

### 2. Tujuan dan Fungsi Utama Aplikasi
Berdasarkan implementasi pada repository dan `README.md`, sistem ini dirancang untuk:
1. **Sentralisasi Sumber Belajar:** Mengelola berbagai format materi kuliah (`PDF`, `PPTX`, `DOCX`, dan `TXT`) ke dalam masing-masing *Notebook* privat milik pengguna.
2. **Tanya Jawab Berbasis Dokumen (RAG):** Mengindeks teks dokumen menjadi *vector embedding* agar AI dapat menjawab pertanyaan berdasarkan konteks materi yang relevan, dilengkapi rujukan halaman.
3. **Pemahaman Bertahap & Evaluasi Mandiri:** Menyediakan pemetaan daftar bab otomatis, ringkasan spesifik per bab, serta pembuatan kartu belajar (*flashcard*) otomatis.
4. **Pengelolaan Catatan Terpadu:** Menyediakan ruang pencatatan (*Notes*) yang berdampingan langsung dengan daftar sumber dan panel chat AI dalam satu antarmuka tiga kolom (*Sumber*, *Chat AI*, dan *Catatan*).

### 3. Ruang Lingkup Sistem
- **Di dalam lingkup implementasi:**
  - Manajemen akun pengguna (registrasi, login, refresh token, logout, ubah username, foto profil, dan password).
  - Manajemen *Notebook* (CRUD, pin/unpin, pencarian, pengurutan, paginasi).
  - Pengelolaan dokumen (upload ke penyimpanan lokal server, ekstraksi teks *hybrid* teks + OCR, *chunking*, *embedding*, cek status pemrosesan, ubah judul, pratinjau halaman, dan hapus dokumen).
  - Chat AI dengan RAG, riwayat percakapan, serta pengambilan detail sitasi.
  - Fitur AI pendukung belajar: *Table of Contents* (ToC), *Chapter Summary*, dan *Flashcard*.
  - Manajemen catatan (*Notes*) di dalam setiap *Notebook*.
  - *Centralized structured logging* (Pino) serta infrastruktur observabilitas kontainer (Dozzle, Promtail, Loki, Grafana).
- **Di luar lingkup (tidak diimplementasikan pada source code):**
  - *Mind map* atau diagram konsep otomatis.
  - Ringkasan audio (*audio overview*).
  - Pemrosesan video YouTube.
  - Berbagi *Notebook*, dokumen, atau catatan ke publik (seluruh data terisolasi per akun pemilik).
  - Fitur kuis interaktif atau evaluasi jawaban esai (tidak ditemukan di route/controller).

### 4. Gambaran Umum Pengguna dan Fitur
- **Pengguna Utama:** Mahasiswa atau pembelajar mandiri (satu tipe peran pengguna terautentikasi di model `User` tanpa sistem multi-role/RBAC admin terpisah).
- **Alur Penggunaan Umum:**
  1. Pengunjung membuka *Landing Page*, melakukan registrasi atau login.
  2. Pengguna masuk ke *Dashboard* untuk membuat, mencari, menyortir, menyematkan (*pin*), atau membuka *Notebook*.
  3. Di dalam *Workspace* (tiga kolom), pengguna mengunggah dokumen ke panel **Sumber**, berdiskusi atau membuat ringkasan bab / *flashcard* di panel **Chat AI**, melihat pratinjau halaman sumber dari tag sitasi atau klik dokumen, dan menulis catatan di panel **Catatan**.

---

## B. Teknologi yang Digunakan

Seluruh versi di bawah ini diverifikasi langsung dari `Frontend/package.json`, `backend/package.json`, `backend/Dockerfile`, `Frontend/Dockerfile`, dan `docker-compose*.yml`.

### 1. Frontend
| Teknologi / Library | Versi | Fungsi dalam Sistem | Lokasi / Bagian Proyek |
|---|---|---|---|
| React | `^18.3.1` | Library UI deklaratif untuk seluruh halaman dan komponen | `Frontend/src/` |
| React DOM | `^18.3.1` | Rendering aplikasi React ke DOM browser | `Frontend/src/main.jsx` |
| React Markdown | `^10.1.0` | Merender format Markdown pada respons chat AI dan ringkasan | `Frontend/src/features/chat/` |
| Vite | `^5.4.0` | *Build tool* dan *dev server* frontend (port default `5143`) | `Frontend/vite.config.js` |
| `@vitejs/plugin-react` | `^4.3.1` | Integrasi JSX dan React Fast Refresh pada Vite | `Frontend/vite.config.js` |
| Nginx (Alpine) | `1.27-alpine` | *Web server* statis dan *SPA fallback* pada container production | `Frontend/Dockerfile`, `Frontend/nginx.conf` |

### 2. Backend
| Teknologi / Library | Versi | Fungsi dalam Sistem | Lokasi / Bagian Proyek |
|---|---|---|---|
| Node.js | `22-alpine` (Docker), ES Modules (`"type": "module"`) | Runtime JavaScript server-side | `backend/Dockerfile`, `backend/package.json` |
| Express | `^5.2.1` | Web framework HTTP & routing REST API | `backend/src/index.ts`, `backend/src/routes/` |
| TypeScript | `^7.0.2` | Bahasa pemrograman ber-tipe statis (`strict: true`, `nodenext`) | `backend/tsconfig.json`, `backend/src/` |
| `tsx` | `^4.23.15` | Eksekutor TypeScript langsung untuk `dev`, migrasi, dan script setup/seed DB | `backend/package.json` |
| Mongoose | `^9.10.2` | ODM untuk skema, validasi, query, dan agregasi MongoDB | `backend/src/models/`, `backend/src/services/mongo.ts` |
| `jsonwebtoken` | `^9.0.3` | Pembuatan dan verifikasi JWT (*access token* & *refresh token*) | `backend/src/controllers/user.controller.ts`, `backend/src/middlewares/auth.middleware.ts` |
| `bcrypt` | `^6.0.0` | Hashing password (`salt rounds = 10`) | `backend/src/controllers/user.controller.ts` |
| `zod` | `^4.6.5` | Validasi payload request (`body`, `query`, `params`) | `backend/src/schemas/`, `backend/src/middlewares/validateSchema.middelare.ts` |
| `multer` | `^2.4.0` | Penanganan upload `multipart/form-data` (memory & disk storage) | `backend/src/middlewares/upload.middleware.ts`, `handleDocument.middleware.ts` |
| `cors` | `^2.8.6` | Mengaktifkan Cross-Origin Resource Sharing | `backend/src/index.ts` |
| `dotenv` | `^18.0.3` | Memuat environment variable dari file `.env` | `backend/src/utils/ENV.ts` |
| `pino` | `^10.4.0` | *Structured JSON logger* terpusat dan redaksi data sensitif | `backend/src/config/logger.ts` |
| `pino-http` | `^11.0.0` | Middleware HTTP request/response logging dan *Request ID* | `backend/src/middlewares/httpLogger.middleware.ts` |
| `pino-roll` | `^4.0.0` | Rotasi file log harian/berbasis ukuran dan retensi file log | `backend/src/config/logger.ts` |
| `pino-pretty` | `^13.2.0` (`devDependencies`) | Pemformat log agar mudah dibaca di terminal saat development | `backend/src/config/logger.ts` |
| `swagger-jsdoc` & `swagger-ui-express` | `^6.3.0` & `^5.0.1` | Dokumentasi OpenAPI 3.0 interaktif di `/api-docs` | `backend/src/swagger.ts`, `backend/src/index.ts` |
| `cloudinary` | `^2.11.0` | SDK Cloudinary (terkonfigurasi di `services/cloudinary.ts`, saat ini upload memakai disk lokal) | `backend/src/services/cloudinary.ts` |

### 3. Database & Pemrosesan Dokumen / AI / ML
| Teknologi / Library | Versi | Fungsi dalam Sistem | Lokasi / Bagian Proyek |
|---|---|---|---|
| MongoDB & MongoDB Atlas Vector Search | Driver via Mongoose `^9.10.2` | Penyimpanan dokumen relasional/non-relasional dan indeks vektor (`$vectorSearch`) | `backend/src/models/`, `backend/src/controllers/chat.controller.ts` |
| `@google/generative-ai` | `^0.24.1` | SDK Google Gemini untuk *embedding* (`gemini-embedding-001`) dan opsi LLM Gemini | `backend/src/services/embedding.ts`, `LLM.ts`, `toc.ts`, `flashcard.ts`, `chat.controller.ts` |
| AIport API (OpenAI-compatible REST) | HTTP `fetch` (`https://aiport.id/v1`) | Provider LLM aktif saat ini untuk Chat RAG (`gemini-3.8-flash`), ToC, Summary, dan Flashcard (`deepseek-v4-flash`) | `backend/src/services/LLM.ts`, `toc.ts`, `flashcard.ts`, `chat.controller.ts` |
| `pdf-parse` | `^2.4.5` | Ekstraksi teks per halaman PDF dan render screenshot halaman untuk OCR | `backend/src/services/chunking.ts` |
| `officeparser` | `^8.1.0` | Parsing AST dokumen PPTX & DOCX serta ekstraksi teks gambar tersemat | `backend/src/services/chunking.ts` |
| `tesseract.js` | `^7.0.0` | OCR (*Optical Character Recognition*) bahasa Indonesia & Inggris (`ind+eng`) untuk PDF hasil scan | `backend/src/services/ocr.ts`, `backend/eng.traineddata`, `backend/ind.traineddata` |

### 4. Deployment, Observability, dan Tools Pendukung
| Teknologi / Library | Versi | Fungsi dalam Sistem | Lokasi / Bagian Proyek |
|---|---|---|---|
| Docker & Docker Compose | Multi-stage Dockerfile (`node:22-alpine`, `nginx:1.27-alpine`) | Kontainerisasi frontend, backend, dan stack observabilitas | `backend/Dockerfile`, `Frontend/Dockerfile`, `docker-compose*.yml` |
| GitHub Actions | Workflow CI/CD | Build TS/Vite, validasi Compose, push image ke GHCR, deploy SSH ke VPS | `.github/workflows/ci-cd.yml` |
| Dozzle | `amir20/dozzle:latest` | Antarmuka web real-time untuk memantau log kontainer Docker | `docker-compose*.yml`, `dozzle/users.yml` |
| Grafana Loki | `grafana/loki:3.0.0` | Agregasi dan penyimpanan log terindeks (retensi 30 hari / `720h`) | `docker-compose*.yml`, `loki/config.yml` |
| Promtail | `grafana/promtail:3.0.0` | Agen pengumpul log kontainer Docker dan parser field JSON Pino ke Loki | `docker-compose*.yml`, `promtail/config.yml` |
| Grafana | `grafana/grafana:11.0.0` | Dashboard visualisasi metrik dan log backend SiberNote LM | `docker-compose*.yml`, `grafana/` |
| Bruno (`opencollection: 1.0.0`) | — | Koleksi skenario pengujian API manual (Auth & Upload) | `SiberNote Auth/` |

---

## C. Arsitektur Sistem

### 1. Gambaran Arsitektur Komponen
SiberNote LM menerapkan arsitektur **client-server terpisah** (decoupled SPA + REST API):
1. **Frontend (React SPA):** Berjalan di browser pengguna (disajikan oleh Vite saat development atau Nginx saat production). Seluruh komunikasi dilakukan melalui `fetch` dan `XMLHttpRequest` (khusus upload dengan *progress event*) ke `VITE_API_BASE_URL` di `Frontend/src/api.js`.
2. **Backend (Node.js + Express 5):** Berjalan pada port default `8080`. Menangani autentikasi JWT, otorisasi kepemilikan sumber daya, validasi skema Zod, penyajian berkas statis `/uploads`, pemrosesan dokumen asinkron (`setImmediate`), orkestrasi RAG/AI, serta *centralized logging*.
3. **Database (MongoDB Atlas):** Menyimpan data terstruktur aplikasi dalam 9 *collection*, termasuk *vector embedding* berdimensi `3072` pada *collection* `chunks` untuk pencarian semantik melalui *Atlas Vector Search*.
4. **Penyimpanan Berkas Lokal (Disk / Docker Volume):** Berkas dokumen asli (`documents/{userId}/{notebookId}/...`) dan foto profil (`avatars/{userId}/avatar.jpg`) disimpan pada filesystem (`UPLOADS_DIR` / `/app/uploads`) dan dilayani oleh Express di `/uploads`.
5. **Layanan AI Eksternal:**
   - **Google Generative AI SDK:** Wajib untuk *embedding* (`gemini-embedding-001`) dan tersedia sebagai opsi provider LLM.
   - **AIport API (`https://aiport.id/v1`):** Endpoint REST kompatibel OpenAI yang saat ini aktif digunakan sebagai provider generasi teks untuk RAG Chat, ToC, Summary, dan Flashcard.
6. **Stack Observability:** Backend menulis log JSON terstruktur ke `stdout` (dan file rotasi di `/app/logs` saat production). Promtail membaca log kontainer dari Docker socket, mem-parsing struktur JSON Pino, mengirimkannya ke Loki, lalu divisualisasikan di Grafana serta Dozzle.

### 2. Diagram Arsitektur Sistem

```mermaid
flowchart LR
    User["Pengguna (Browser)"] -->|"HTTP/HTTPS :3000"| FE["Frontend (React + Nginx)"]
    FE -->|"REST API JSON + Multipart + JWT :8080"| BE["Backend API (Express 5 + TypeScript)"]
    FE -->|"GET /uploads/..."| BE

    subgraph Backend_Internal["Komponen Internal Backend"]
        MW["Middleware (pino-http, CORS, Auth, Authorize, Zod, Multer)"]
        CTRL["Controllers (User, Notebook, Document, Note, Chat, ToC, Flashcard, Citation)"]
        BG["Async Pipeline (setImmediate: Parse, OCR, Chunk, Embed)"]
        LOG["Centralized Logger (Pino + pino-roll)"]
        MW --> CTRL
        CTRL --> BG
        CTRL --> LOG
        BG --> LOG
    end

    BE --> MW
    CTRL -->|"Mongoose ODM & $vectorSearch"| DB[("MongoDB Atlas")]
    BG -->|"Read/Write Files"| UPLOADS[("Volume sibernote_uploads (/app/uploads)")]
    LOG -->|"JSON Logs (14d/30d rotation)"| LOGVOL[("Volume sibernote_logs (/app/logs)")]

    BG -->|"Batch Embeddings (gemini-embedding-001)"| GEMINI["Google Gemini API"]
    CTRL -->|"Query Embedding"| GEMINI
    CTRL -->|"Chat / ToC / Summary / Flashcard"| AIPORT["AIport API (OpenAI-compatible)"]
    CTRL -.->|"Opsi Fallback LLM"| GEMINI

    subgraph Observability["Stack Observability Docker"]
        DOCKER["Docker Daemon (/var/run/docker.sock)"] -->|"Container Logs"| PROMTAIL["Promtail :9080"]
        DOCKER -->|"Live Stream"| DOZZLE["Dozzle :9999"]
        PROMTAIL -->|"Push Parsed Labels"| LOKI["Grafana Loki :3100"]
        LOKI -->|"LogQL"| GRAFANA["Grafana :3001 / :3004"]
    end

    BE -->|"stdout JSON"| DOCKER
```

### 3. Alur Request dan Response
1. **Penerimaan Request (`httpLoggerMiddleware`):** Setiap request masuk diberi `requestId` berformat UUID (memvalidasi header `x-request-id` atau membuat UUID baru), menyimpannya ke `AsyncLocalStorage` dan `req.requestId`, serta mengatur header respons `X-Request-Id`.
2. **Parsing & CORS:** `express.json()` mem-parsing body JSON dan `cors()` mengizinkan akses lintas origin.
3. **Routing & Middleware Keamanan:**
   - Route privat melewati `authenticate` (verifikasi JWT `Bearer` di header `Authorization`, mengisi `req.userId`).
   - Route spesifik sumber daya melewati middleware otorisasi (`isUserAuthorize`, `isDocumentOwner`, `isUserAuthorizeToAccessNote`, `isUserCanAccessCitation`).
   - Route dengan input terstruktur melewati `validateRequest(schema)` berbasis Zod atau handler Multer (`handleDocumentUpload`, `handleAvatarUpload`).
4. **Controller & Service:** Mengeksekusi logika bisnis, berinteraksi dengan MongoDB/AI, dan mengembalikan respons JSON standar melalui helper `backend/src/utils/response.ts`:
   - Sukses tanpa data: `{ "status": "success", "message": "..." }`
   - Sukses dengan data: `{ "status": "success", "message": "...", "data": { ... } }`
   - Gagal / Error: `{ "status": "failed", "message": "..." }`
5. **Error Handling Terpusat:** Error yang tidak tertangani diteruskan ke `errorLoggerMiddleware` (mencatat stack trace dan konteks sekali saja), lalu `globalErrorHandler` mengembalikan JSON `{ "status": "failed", "message": "..." }` tanpa membocorkan detail internal pada status `500`.

### 4. Integrasi Layanan Eksternal
- **MongoDB Atlas:** Koneksi melalui `MONGO_URL`. Selain operasi CRUD standar, `ensureVectorSearchIndex()` di `backend/src/models/chunk.model.ts` mencoba membuat indeks pencarian vektor `chunks_vector_index` secara otomatis saat startup.
- **Google Gemini API (`@google/generative-ai`):** Menggunakan tiga variabel kunci terpisah di `ENV.ts`: `GEMINI_EMBEDDING_KEY`, `GEMINI_MODEL`, dan `GEMINI_MODEL_Flashcard`. Saat ini `GEMINI_EMBEDDING_KEY` aktif dipakai untuk `gemini-embedding-001`, sedangkan LLM teks memiliki fungsi switching ke AIport.
- **AIport API (`https://aiport.id/v1/chat/completions`):** Menggunakan `AIPORT_API_KEY` melalui header `Authorization: Bearer ...` untuk model `gemini-3.8-flash` (Chat RAG) dan `deepseek-v4-flash` (ToC, Summary, Flashcard).

---

## D. Struktur Folder

```text
SiberNote_LM/
├── .github/workflows/
│   └── ci-cd.yml                  # Pipeline GitHub Actions (CI build, Docker push GHCR, CD SSH ke VPS)
├── docker-compose.yml             # Orkestrasi local/dev (backend, frontend, dozzle, loki, promtail, grafana)
├── docker-compose.prod.yml        # Orkestrasi production di VPS dengan resource limits & named volumes
├── docs/
│   └── TECHNICAL_DOCUMENTATION.md # Dokumentasi teknis utama proyek
├── dozzle/                        # Konfigurasi autentikasi Dozzle (users.yml)
├── grafana/                       # Provisioning datasource Loki & dashboard sibernote.json
├── loki/                          # Konfigurasi penyimpanan & retensi Loki (720h / 30 hari)
├── promtail/                      # Konfigurasi scraping Docker logs & parsing field JSON Pino
├── scripts/
│   └── deploy.sh                  # Skrip deployment VPS dengan backup, pull, health check, dan rollback
├── SiberNote Auth/                # Koleksi test API Bruno (register, login, refresh/logout, upload)
├── README.md                      # Ringkasan proyek, latar belakang survei, dan cakupan fitur
├── Frontend/
│   ├── Dockerfile                 # Multi-stage build Vite -> Nginx 1.27 Alpine
│   ├── nginx.conf                 # Konfigurasi Nginx (gzip, cache aset statis, SPA fallback)
│   ├── vite.config.js             # Konfigurasi Vite (dev port 5143)
│   └── src/
│       ├── api.js                 # Klien HTTP terpusat ke backend, auto-refresh JWT, upload XHR
│       ├── App.jsx                # Root component, routing berbasis state view & pemulihan sesi
│       ├── main.jsx               # Entry point React
│       ├── landingpage.jsx        # Halaman awal sebelum login
│       ├── flashcard_modal.jsx    # Modal pemilihan dokumen & jumlah kartu flashcard
│       ├── flashcarduser.jsx      # Tampilan interaktif kartu flashcard
│       ├── components/ui/         # Komponen UI reusable (primitives, shared, dashboard, ToastStack)
│       ├── features/              # Modul fitur UI (chat, dashboard, notes, profile, sources)
│       ├── hooks/                 # Custom hooks (session, useProfile, useSources, useToasts)
│       ├── pages/                 # Halaman utama (AuthPages.jsx, WorkspacePage.jsx)
│       └── utils/                 # Helper frontend (apiErrors, files, validation)
└── backend/
    ├── Dockerfile                 # Multi-stage build TypeScript -> Node 22 Alpine (user non-root `node`)
    ├── package.json               # Dependencies & scripts (`dev`, `build`, `start`, `db:*`)
    ├── tsconfig.json              # Konfigurasi TypeScript ketat (`nodenext`, `strict`, `rootDir: ./src`)
    ├── eng.traineddata            # Model bahasa Inggris untuk Tesseract OCR
    ├── ind.traineddata            # Model bahasa Indonesia untuk Tesseract OCR
    ├── apidocumentation.md        # Catatan dokumentasi API terdahulu
    ├── VPS_UPLOAD_SETUP.md        # Panduan setup direktori upload & Nginx di VPS
    ├── docks/                     # Catatan desain fitur (document-preview.md, toc-summary-flashcard.md)
    ├── migrasi/                   # Skrip import & file JSON export data MongoDB Atlas (`setup.ts`, `SCHEMA.md`)
    ├── scripts/                   # Skrip setup indeks DB (`setup.ts`) dan data dummy (`seed.ts`)
    └── src/
        ├── index.ts               # Entry point Express 5, mount middleware, routes, graceful shutdown
        ├── swagger.ts             # Spesifikasi OpenAPI 3.0 untuk `/api-docs`
        ├── config/
        │   └── logger.ts          # Konfigurasi Pino, redaksi sensitif, rotasi `pino-roll`, AsyncLocalStorage
        ├── controllers/           # Handler bisnis setiap modul (user, notebook, document, note, chat, toc, flashcard, citation)
        ├── middlewares/           # Middleware auth, authorize, httpLogger, errorLogger, upload, handleDocument, validateSchema
        ├── models/                # 9 skema Mongoose (User, RefreshToken, Notebook, Document, Chunk, Message, Note, TableOfContents, FlashcardSet)
        ├── routes/                # Definisi router Express per domain endpoint
        ├── schemas/               # Skema validasi Zod per endpoint
        ├── services/              # Layanan logika inti (LLM, embedding, chunking, ocr, toc, flashcard, mongo, cloudinary)
        ├── types/
        │   └── express.d.ts       # Augmentasi tipe `Express.Request` (`userId`, `requestId`)
        └── utils/
            ├── ENV.ts             # Pembaca & default environment variables
            └── response.ts        # Format standar JSON response API
```

---

## E. Panduan Instalasi dan Konfigurasi

### 1. Prasyarat Software
- **Node.js:** v22.x atau lebih baru (image Docker menggunakan `node:22-alpine`; script migrasi mensyaratkan minimal v18).
- **npm:** v10+ (disertakan bersama Node.js).
- **MongoDB Atlas Cluster:** Diperlukan untuk fitur *Atlas Vector Search* (`$vectorSearch` pada *collection* `chunks`). MongoDB lokal biasa tetap bisa menjalankan CRUD dasar, tetapi query chat RAG (`vectorSearch`) memerlukan MongoDB Atlas atau deployment yang mendukung `$vectorSearch`.
- **Docker & Docker Compose** *(opsional, jika menjalankan via kontainer)*.
- **API Key Eksternal:**
  - Google Gemini API Key (`GEMINI_EMBEDDING_KEY` wajib untuk embedding dokumen & query).
  - AIport API Key (`AIPORT_API_KEY` wajib jika memakai konfigurasi provider aktif saat ini di `LLM.ts`, `toc.ts`, `flashcard.ts`, dan `chat.controller.ts`), atau Gemini API Key (`GEMINI_MODEL`, `GEMINI_MODEL_Flashcard`) jika switch ke opsi Gemini.

### 2. Clone Repository dan Instalasi Dependency
```bash
git clone <URL_REPOSITORY_SIBERNOTE_LM>
cd SiberNote_LM

# Install dependency backend
cd backend
npm install

# Install dependency frontend
cd ../Frontend
npm install
```

### 3. Konfigurasi Environment Variable

Salin contoh konfigurasi dan isi dengan nilai masing-masing environment. **Jangan pernah menyimpan file `.env` asli ke version control.**

#### Contoh `backend/.env` (berdasarkan `backend/.env.example`, `backend/src/utils/ENV.ts`, dan `backend/scripts/setup.ts`)
```env
# MongoDB Atlas connection string
MONGO_URL=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority

# Server
PORT=8080
NODE_ENV=development

# JWT Secrets (WAJIB diganti dengan string acak yang kuat di production)
JWT_KEY=<random_secret_access_token>
REFRESH_TOKEN_KEY=<random_secret_refresh_token>

# Penyimpanan File Upload Lokal
UPLOAD_BASE_URL=http://localhost:8080/uploads
UPLOADS_DIR=./uploads

# API Key AI
GEMINI_EMBEDDING_KEY=<your_gemini_embedding_api_key>
GEMINI_MODEL=<your_gemini_llm_api_key>
GEMINI_MODEL_Flashcard=<your_gemini_flashcard_api_key>
AIPORT_API_KEY=<your_aiport_api_key>

# Konfigurasi Cloudinary (diperiksa oleh scripts/setup.ts jika dijalankan; upload saat ini ke disk lokal)
CLOUDINARY_CLOUD_NAME=<your_cloudinary_cloud_name>
CLOUDINARY_API_KEY=<your_cloudinary_api_key>
CLOUDINARY_API_SECRET=<your_cloudinary_api_secret>

# Centralized Logging (Pino)
LOG_LEVEL=debug
LOG_DIR=./logs
LOG_TO_FILE=false
LOG_RETENTION_INFO_DAYS=14
LOG_RETENTION_ERROR_DAYS=30
LOG_MAX_FILE_SIZE=20m
```

#### Contoh `Frontend/.env` (berdasarkan `Frontend/.env.example`)
```env
VITE_API_BASE_URL=http://localhost:8080
```

> **Catatan tentang `ENV.ts`:** Apabila `JWT_KEY` atau `REFRESH_TOKEN_KEY` tidak diset, `backend/src/utils/ENV.ts` memiliki nilai fallback default development. Untuk keamanan, selalu isi keduanya secara eksplisit.

### 4. Setup Database, Index, dan Data Awal
Dari folder `backend/`:
```bash
# 1. Membuat semua regular index, TTL index, text index, dan Vector Search index di MongoDB Atlas
npm run db:setup

# 2. (Opsional untuk development) Mengisi database dengan data sample
npm run db:seed
# Atau hapus semua data lalu seed ulang:
npm run db:seed:fresh
```
> Jika membuat database dari data ekspor di folder `backend/migrasi/`, tersedia juga `npm run db:migrate` (peringatan: skrip ini menghapus isi collection target sebelum mengimpor ulang).

### 5. Menjalankan Aplikasi Secara Lokal (Development)
Buka dua terminal terpisah:

**Terminal 1 — Backend (port `8080`):**
```bash
cd backend
npm run dev
```
Untuk membuild dan menjalankan hasil kompilasi TypeScript:
```bash
cd backend
npm run build
npm run start
```

**Terminal 2 — Frontend (port `5143`):**
```bash
cd Frontend
npm run dev
```
> Vite dikonfigurasi pada port `5143` (`Frontend/vite.config.js`).

### 6. Menjalankan dengan Docker Compose
Pastikan file `backend/.env` dan `Frontend/.env` sudah tersedia, lalu jalankan dari root repository:
```bash
docker compose up -d --build
```
Layanan yang aktif:
- **Frontend:** `http://localhost:3000`
- **Backend:** `http://localhost:8080`
- **Dozzle (Log Viewer):** `http://localhost:9999`
- **Grafana:** `http://localhost:3001` (development) atau `3004` (production)
- **Loki:** `http://localhost:3100` (pada `docker-compose.prod.yml` di-bind ke `127.0.0.1:3100`)

### 7. Verifikasi Aplikasi Berjalan
1. Cek root backend: `curl http://localhost:8080/` → mengembalikan `{"status":"success","message":"server healthy"}`.
2. Cek health check backend: `curl http://localhost:8080/health` → mengembalikan status `"healthy"`, `timestamp`, `uptime`, dan `environment`.
3. Buka Swagger UI: `http://localhost:8080/api-docs`.
4. Buka antarmuka web di browser: `http://localhost:5143` (dev) atau `http://localhost:3000` (Docker).

### 8. Troubleshooting Masalah Umum
| Gejala | Penyebab Umum | Solusi |
|---|---|---|
| Backend langsung berhenti saat startup (`process.exit(1)`) | `MONGO_URL` kosong/salah atau IP VPS/lokal belum di-*whitelist* di MongoDB Atlas | Periksa `MONGO_URL` di `backend/.env` dan Network Access di MongoDB Atlas |
| Vector Search gagal / hasil RAG selalu fallback AI umum | Index `chunks_vector_index` belum dibuat atau dimensi tidak `3072` | Jalankan `npm run db:setup` atau buat Vector Search index di Atlas UI (`chunks`, `numDimensions: 3072`, `cosine`) |
| Error `401` / gagal panggil AIport atau Gemini | `AIPORT_API_KEY` atau `GEMINI_EMBEDDING_KEY` belum diisi atau kuota habis | Pastikan API key aktif dan sesuai provider yang sedang dipilih di `LLM.ts`, `toc.ts`, `flashcard.ts`, `chat.controller.ts` |
| Gagal upload / avatar tidak tersimpan (`EACCES`) | User proses Node tidak memiliki izin tulis ke `UPLOADS_DIR` atau `LOG_DIR` | Pastikan direktori ada dan dimiliki user yang menjalankan proses (`chown -R node:node /app/uploads /app/logs` di Docker) |
| Build TypeScript lokal error `TS5055` | Cache/artefak lama di `dist/` | Jalankan `rm -rf backend/dist && npm run build` |

---

## F. Arsitektur dan Alur Fitur

### 1. Registrasi dan Autentikasi
- **Tujuan:** Mengamankan akses aplikasi dengan mekanisme dual-token JWT (*access token* berumur `1h` dan *refresh token* berumur `7d` yang tercatat di database) serta pengelolaan profil pengguna.
- **Alur Proses:**
  1. **Registrasi:** Validasi input via `registerSchema` (username alfanumerik/`_`/`-` maks 16 karakter, email valid, password 8–16 karakter dan tidak boleh sama dengan username). Password di-hash menggunakan `bcrypt` (10 salt rounds), user disimpan ke MongoDB, lalu sistem membuat `accessToken` + `refreshToken` (disimpan juga ke `RefreshToken`).
  2. **Login:** Validasi input via `loginSchema`, verifikasi email & password (`bcrypt.compare`), menerbitkan pasangan token baru dan menyimpan `refreshToken` ke database. Di frontend (`App.jsx` & `api.js`), `accessToken` disimpan di memori state React sedangkan `refreshToken` disimpan di `localStorage` (`sibernotelm_refresh_token`).
  3. **Pemulihan & Auto-Refresh Sesi:** Saat halaman di-refresh atau request API mendapat `401`, frontend memanggil `POST /user/refresh` dengan `refreshToken`. Backend memeriksa keberadaan token di koleksi `refreshtokens` dan memverifikasi tanda tangan JWT. Jika tidak valid/kedaluwarsa, entri di database dihapus.
  4. **Logout:** `POST /user/logout` menghapus `refreshToken` dari koleksi `refreshtokens`; frontend membersihkan state dan token lokal.
  5. **Update Profil & Password:** `PUT /user` menerima *multipart* `username` dan/atau `avatar` (JPG maks 5 MB disimpan ke `{UPLOADS_DIR}/avatars/{userId}/avatar.jpg`); `PUT /user/password` memverifikasi `oldPassword` sebelum memperbarui hash `newPassword`.
- **Komponen Terlibat:** `user.route.ts`, `user.controller.ts`, `user.schema.ts`, `auth.middleware.ts`, `handleDocument.middleware.ts`, `upload.middleware.ts`, `AuthPages.jsx`, `ProfilePages.jsx`, `api.js`, `hooks/session.js`.
- **Endpoint Terkait:** `POST /user/register`, `POST /user/login`, `POST /user/refresh`, `POST /user/logout`, `GET /user/me`, `PUT /user`, `PUT /user/password`.
- **Database / Layanan:** MongoDB (`users`, `refreshtokens`), filesystem lokal (`avatars/`).

### 2. Manajemen Notebook
- **Tujuan:** Mengelompokkan dokumen, chat, dan catatan ke dalam ruang kerja terpisah milik pengguna.
- **Alur Proses:**
  1. Setiap operasi melewati `authenticate` (`req.userId`). Operasi spesifik ID melewati `isUserAuthorize` untuk memverifikasi `notebook._id` dan `notebook.userId === req.userId`.
  2. `GET /notebooks` mengambil daftar notebook milik user dengan paginasi tetap `limit = 10`, pengurutan `isPinned: -1` diikuti `title: 1` (jika `sortBy === "title"`) atau `createdAt: -1`, serta mem-populate virtual `jumlah_sumber` (tanpa `fileUrl`).
  3. `DELETE /notebooks/:notebookId` melakukan *cascade delete*: menghapus berkas fisik semua dokumen di disk, menghapus seluruh dokumen di `chunks`, `documents`, `notes`, `messages`, `tableofcontents`, dan `notebooks`.
- **Komponen Terlibat:** `notebook.route.ts`, `notebook.controller.ts`, `notebook.schema.ts`, `authorize.middleware.ts`, `DashboardPage.jsx`.
- **Endpoint Terkait:** `POST /notebooks`, `GET /notebooks`, `GET /notebooks/:notebookId`, `PUT /notebooks/:notebookId`, `PATCH /notebooks/:notebookId/pin`, `DELETE /notebooks/:notebookId`.
- **Database / Layanan:** MongoDB (`notebooks`, serta `documents`, `chunks`, `notes`, `messages`, `tableofcontents` saat delete).

### 3. Manajemen Catatan (Notes)
- **Tujuan:** Menyimpan ringkasan atau catatan pribadi pengguna di dalam suatu *Notebook*.
- **Alur Proses:** Validasi kepemilikan notebook (`isUserAuthorize`), dan untuk operasi item note tertentu ditambah `isUserAuthorizeToAccessNote` (`_id` + `notebookId`). Mendukung buat, daftar semua per notebook, detail, edit, dan hapus catatan.
- **Komponen Terlibat:** `note.route.ts`, `note.controller.ts`, `note.schema.ts`, `NotesPanel.jsx`.
- **Endpoint Terkait:** `POST /notes/:notebookId`, `GET /notes/:notebookId/all`, `GET /notes/:notebookId/:noteId`, `PUT /notes/:notebookId/:noteId`, `DELETE /notes/:notebookId/:noteId`.
- **Database / Layanan:** MongoDB (`notes`).

### 4. Upload, Parsing, OCR, Chunking, dan Embedding Dokumen
- **Tujuan:** Menerima berkas materi dari pengguna, mengekstrak teksnya (termasuk dokumen hasil pindai via OCR), memecahnya menjadi potongan teks (*chunks*), dan membangkitkan *vector embedding* secara asinkron tanpa memblokir respons HTTP upload.
- **Alur Proses Lengkap:**
  1. **Upload & Validasi:** Multer (`documentMemoryStorage`) menerima field `file` dengan batas `20 MB` dan filter MIME type `PDF`, `PPTX`, `DOCX`, `TXT`.
  2. **Penyimpanan Awal:** `document.controller.ts` memvalidasi kepemilikan notebook, membuat nama file unik (`generateUniqueFileName`), menulis buffer ke `{UPLOADS_DIR}/documents/{userId}/{notebookId}/{filename}`, membuat record `Document` dengan `parseStatus: "pending"`, lalu **langsung mengembalikan HTTP `201`** ke klien.
  3. **Pemrosesan Latar Belakang (`setImmediate`):**
     - **Parsing & Ekstraksi (`services/chunking.ts` & `services/ocr.ts`):**
       - **PDF (`chunkPDF`):** Mengekstrak teks per halaman dengan `pdf-parse`. Halaman dengan teks `< 30` karakter dianggap halaman scan/gambar, dirender ke PNG (`scale: 2.0`), lalu diproses dengan Tesseract OCR (`ind+eng`). Teks dibersihkan dengan `cleanPdfText()`.
       - **PPTX (`chunkPPTX`):** Menggunakan `OfficeParser.parseOffice` dengan `extractAttachments: true` dan `ocr: true` (`ind+eng`), mengekstrak teks per slide beserta teks OCR dari gambar tersemat.
       - **DOCX (`chunkDOCX`):** Menggunakan `OfficeParser.parseOffice` dengan OCR gambar tersemat. Jika panjang teks total `<= 15.000` karakter dijadikan 1 chunk utuh; jika lebih besar dipecah per `6.000` karakter (pada `pageStart: 1, pageEnd: 1`).
       - **TXT (`chunkTXT`):** Membaca UTF-8 dan memecah per `3.000` karakter (`pageStart: 1, pageEnd: 1`).
     - **Chunking:** Untuk PDF/PPTX/TXT, batas ukuran chunk adalah `MAX_CHARS_PER_CHUNK = 3000` karakter dan fragmen `< 20` karakter diabaikan.
     - **Embedding (`services/embedding.ts`):** Seluruh chunk dikirim ke Google Gemini `gemini-embedding-001` (`TaskType.RETRIEVAL_DOCUMENT`, `3072` dimensi) dalam batch maksimal `20` chunk per panggilan, jeda `15 detik` antar-batch, serta mekanisme retry hingga `2` kali (jeda `65 detik`) jika terkena rate limit `429`.
     - **Validasi Akhir & Finalisasi:** Jika total karakter `< 50` (`MIN_CONTENT_CHARS`), dokumen ditolak dan dihapus dari MongoDB dan disk. Jika berhasil, seluruh chunk disimpan via `Chunk.insertMany`, status dokumen diubah menjadi `parseStatus: "done"`, `totalPages` diperbarui, dan cache `TableOfContents` lama untuk notebook tersebut dihapus.
     - **Polling Status dari Frontend:** `useSources.js` melakukan polling ke `GET /documents/status/:documentId` setiap `2000 ms` selama masih ada dokumen berstatus `pending`.
  4. **Pengelolaan & Pratinjau Halaman:** `PATCH /documents/:documentId` memperbarui judul dokumen sekaligus `citations.$[citation].documentTitle` pada `Message`; `GET /documents/:documentId/pages/:page` menyusun teks halaman dari `Chunk`; `DELETE /documents/:documentId` menghapus file fisik, chunks, dan dokumen.
- **Komponen Terlibat:** `document.route.ts`, `document.controller.ts`, `upload.middleware.ts`, `handleDocument.middleware.ts`, `chunking.ts`, `ocr.ts`, `embedding.ts`, `useSources.js`, `SourcesPanel.jsx`.
- **Endpoint Terkait:** `POST /documents/:notebookId`, `GET /documents/:notebookId`, `GET /documents/status/:documentId`, `GET /documents/:documentId/pages/:page`, `PATCH /documents/:documentId`, `DELETE /documents/:documentId`.
- **Database / Layanan:** MongoDB (`documents`, `chunks`, `tableofcontents`, `messages`), Disk (`UPLOADS_DIR`), Google Gemini Embedding API.

#### Diagram Sequence: Alur Upload dan Pemrosesan Dokumen

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant FE as Frontend (useSources)
    participant API as Express (document.controller)
    participant Disk as Disk (/app/uploads)
    participant DB as MongoDB Atlas
    participant Parser as Chunking & OCR
    participant Gemini as Gemini Embedding API

    User->>FE: Pilih / drag-and-drop file (PDF/PPTX/DOCX/TXT)
    FE->>API: POST /documents/:notebookId (XHR Multipart + JWT)
    API->>API: Multer validasi MIME & ukuran <= 20MB
    API->>Disk: Tulis file ke documents/{userId}/{notebookId}/
    API->>DB: Insert Document (parseStatus: "pending")
    API-->>FE: 201 Created { document }
    API->>Parser: setImmediate() proses latar belakang

    loop Polling setiap 2 detik saat pending
        FE->>API: GET /documents/status/:documentId
        API->>DB: Query parseStatus & totalPages
        API-->>FE: 200 OK { parseStatus, totalPages }
    end

    Parser->>Parser: Ekstrak teks (pdf-parse / officeparser) + OCR (tesseract.js jika scan)
    Parser->>Parser: Split chunks (3000 / 6000 chars)
    Parser->>Gemini: batchEmbedContents (batch=20, dim=3072)
    Gemini-->>Parser: Array vektor embedding
    Parser->>DB: Chunk.insertMany(chunks)
    Parser->>DB: Update Document (parseStatus: "done", totalPages)
    Parser->>DB: Hapus cache TableOfContents notebook
    FE->>API: GET /documents/status/:documentId -> "done"
```

### 5. Retrieval dan Chat Berbasis Dokumen (RAG) + Sitasi
- **Tujuan:** Menjawab pertanyaan pengguna berdasarkan materi di *Notebook* dengan konteks percakapan multi-turn serta rujukan halaman yang dapat diklik.
- **Alur Proses:**
  1. Validasi akses notebook dan pastikan terdapat minimal 1 dokumen dengan `parseStatus: "done"` (jika belum ada, kembalikan `422`).
  2. Simpan pesan `user` ke `messages`.
  3. Ambil maksimal `HISTORY_LIMIT = 4` pesan sebelumnya secara kronologis sebagai konteks multi-turn.
  4. Bangkitkan *query embedding* dari pertanyaan pengguna via `generateQueryEmbedding()` (`gemini-embedding-001`, `TaskType.RETRIEVAL_QUERY`).
  5. Jalankan agregasi `$vectorSearch` pada `chunks` menggunakan indeks `chunks_vector_index` (`NUM_CANDIDATES = 100`, `TOP_K = 5`, filter `documentId` milik notebook).
  6. Format blok `SOURCE [1..n]` dan kirim ke LLM aktif (`askLLM` di `LLM.ts`: saat ini `askLLMViaAIport` model `gemini-3.8-flash`, dengan opsi `askLLMViaGemini` model `gemini-3.5-flash`).
  7. `parseCitations()` mengekstrak nomor sitasi `[n]` yang valid dari jawaban LLM, mengurutkan berdasarkan `score` tertinggi, menduplikasi berdasarkan `(documentId, pageStart)`, membatasi maksimal `MAX_CITATIONS = 5`, dan menormalkan nomor sitasi menjadi berurutan `[1], [2], ...`.
  8. Menentukan `sourceType`: `"document"` (hanya sitasi dokumen), `"mixed"` (dokumen + marker `[AI]`), atau `"ai"` (pengetahuan umum).
  9. Simpan pesan `assistant` beserta array `citations` ke `messages` dan kembalikan `{ userMessage, assistantMessage }`.
  10. Saat pengguna mengklik tag sitasi `[n]` di frontend, frontend memanggil `GET /citations/:messageId/:citationIndex` untuk membuka pratinjau halaman dokumen terkait.
- **Komponen Terlibat:** `chat.route.ts`, `chat.controller.ts`, `LLM.ts`, `embedding.ts`, `citation.route.ts`, `citation.controller.ts`, `ChatPanel.jsx`, `ChatMessage.jsx`.
- **Endpoint Terkait:** `POST /chats/:notebookId`, `GET /chats/:notebookId`, `GET /citations/:messageId/:citationIndex`.
- **Database / Layanan:** MongoDB Atlas (`documents`, `messages`, `chunks` + `$vectorSearch`), Google Gemini Embedding API, AIport API / Gemini API.

#### Diagram Sequence: Alur Chat RAG dan Pengambilan Sitasi

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant FE as Frontend (WorkspacePage)
    participant Chat as chat.controller
    participant DB as MongoDB Atlas
    participant Emb as embedding.ts (Gemini)
    participant LLM as LLM.ts (AIport / Gemini)

    User->>FE: Kirim pertanyaan chat
    FE->>Chat: POST /chats/:notebookId { message }
    Chat->>DB: Cek dokumen parseStatus "done" di notebook
    Chat->>DB: Simpan userMessage ke collection messages
    Chat->>DB: Ambil 4 pesan terakhir (history)
    Chat->>Emb: generateQueryEmbedding(message)
    Emb-->>Chat: queryVector (3072 float)
    Chat->>DB: Chunk.aggregate($vectorSearch, numCandidates=100, limit=5)
    DB-->>Chat: Top-5 chunks + score + metadata dokumen
    Chat->>LLM: askLLM(message, chunks, history)
    LLM-->>Chat: Jawaban + parsed citations (max 5) + sourceType
    Chat->>DB: Simpan assistantMessage + citations
    Chat-->>FE: 200 OK { userMessage, assistantMessage }

    User->>FE: Klik tag sitasi [1] pada jawaban
    FE->>Chat: GET /citations/:messageId/1
    Chat->>DB: Ambil citation index 1 dari Message
    Chat-->>FE: 200 OK { citation (documentId, pageStart, pageEnd, chunkContent) }
```

### 6. Fitur AI Lainnya
1. **Pemetaan Daftar Bab (*Table of Contents* / ToC):**
   - **Tujuan:** Menyusun daftar bab terstruktur beserta rentang halaman dari dokumen-dokumen siap pakai di dalam *Notebook*.
   - **Alur Proses:** `GET /notebooks/:notebookId/toc` memeriksa cache di koleksi `tableofcontents`. Jika belum ada (atau dipicu ulang via `POST /notebooks/:notebookId/toc`), `services/toc.ts` mengambil sampel hingga `MAX_CHUNKS = 300` chunk (70% awal + 30% akhir untuk PDF; seluruh chunk untuk DOCX/TXT), mengirim prompt JSON ke LLM (`deepseek-v4-flash` via AIport, dengan opsi Gemini `gemini-3.1-flash-lite`), memvalidasi array bab, dan menyimpannya dengan `upsert` ke `tableofcontents`.
   - **Endpoint:** `GET /notebooks/:notebookId/toc`, `POST /notebooks/:notebookId/toc`.
2. **Ringkasan per Bab (*Chapter Summary*):**
   - **Tujuan:** Membuat ringkasan 5–8 poin utama dari bab dan rentang halaman tertentu beserta sitasinya.
   - **Alur Proses:** `POST /chats/:notebookId/summary` mengambil maksimal `MAX_SUMMARY_CHUNKS = 25` chunk dalam rentang `pageStart..pageEnd`, menyimpan permintaan user ke riwayat chat, memanggil LLM stateless (`deepseek-v4-flash` via AIport, opsi Gemini `gemini-3.5-flash`), menormalisasi nomor sitasi `[1..n]`, dan menyimpan hasil ringkasan ke `messages` (`sourceType: "document"`).
   - **Endpoint:** `POST /chats/:notebookId/summary`.
3. **Pembuatan *Flashcard*:**
   - **Tujuan:** Menghasilkan tepat `3`, `5`, `7`, atau `10` kartu tanya-jawab belajar dari dokumen yang dipilih user.
   - **Alur Proses:** `POST /notebooks/:notebookId/flashcards` memvalidasi `count` (`[3, 5, 7, 10]`) dan `documentIds`, `services/flashcard.ts` mengambil sampel merata maksimal `MAX_TOTAL_CHUNKS = 80` chunk, mendistribusikan jumlah kartu per dokumen, memanggil LLM (`deepseek-v4-flash` via AIport, opsi Gemini `gemini-3.5-flash`), memvalidasi struktur `{ front, back, documentTitle, pageStart, pageEnd }` (dengan 1x retry otomatis jika validasi JSON gagal), dan mengembalikan `{ cards }`.
   - **Endpoint:** `POST /notebooks/:notebookId/flashcards`.

---

## G. Dokumentasi API

Semua endpoint aplikasi mengembalikan format JSON standar dari `backend/src/utils/response.ts`:
- **Sukses (tanpa data):** `{ "status": "success", "message": "..." }`
- **Sukses (dengan data):** `{ "status": "success", "message": "...", "data": { ... } }`
- **Gagal:** `{ "status": "failed", "message": "..." }`

Swagger UI interaktif tersedia pada endpoint `GET /api-docs`.

### 1. System & Health Check
| HTTP Method | Endpoint | Fungsi | Auth / Authorization | Request Body / Parameter | Response | Status Code |
|---|---|---|---|---|---|---|
| `GET` | `/` | Cek status dasar server | Publik | — | `{ status: "success", message: "server healthy" }` | `200` |
| `GET` | `/health` | Health check container Docker/K8s | Publik | — | `{ status: "healthy", timestamp, uptime, environment }` | `200` |
| `GET` | `/uploads/*` | Akses file statis dokumen & avatar | Publik (static middleware) | Path file di `UPLOADS_DIR` | Konten biner / statis file | `200`, `404` |
| `GET` | `/api-docs` | Antarmuka Swagger OpenAPI 3.0 | Publik | — | HTML Swagger UI | `200` |

### 2. User & Authentication (`/user`)
| HTTP Method | Endpoint | Fungsi | Auth / Authorization | Request Body / Parameter | Response | Status Code |
|---|---|---|---|---|---|---|
| `POST` | `/user/register` | Registrasi akun baru | Publik (`validateRequest(registerSchema)`) | JSON: `{ email, username, password }` | `{ status, message, data: { accessToken, refreshToken } }` | `201`, `400`, `409`, `500` |
| `POST` | `/user/login` | Login pengguna | Publik (`validateRequest(loginSchema)`) | JSON: `{ email, password }` | `{ status, message, data: { accessToken, refreshToken } }` | `200`, `400`, `500` |
| `POST` | `/user/refresh` | Perbarui `accessToken` | Publik (memvalidasi `refreshToken` di DB & JWT) | JSON: `{ refreshToken }` | `{ status, message, data: { accessToken } }` | `200`, `400`, `500` |
| `POST` | `/user/logout` | Revoke `refreshToken` dari DB | Publik | JSON: `{ refreshToken }` | `{ status, message, data: {} }` | `200`, `400`, `500` |
| `GET` | `/user/me` | Ambil profil pengguna login | Bearer JWT (`authenticate`) | — | `{ status, message, data: { user } }` (tanpa `password`) | `200`, `400`, `401`, `404`, `500` |
| `PUT` | `/user` | Ubah `username` dan/atau `avatar` | Bearer JWT + `handleAvatarUpload` + Zod | `multipart/form-data`: `username` (opt), `avatar` (JPG ≤ 5 MB, opt) | `{ status, message, data: { user } }` | `200`, `400`, `401`, `500` |
| `PUT` | `/user/password` | Ubah password akun | Bearer JWT + `validateRequest(updatePasswordUserSchema)` | JSON: `{ oldPassword, newPassword }` | `{ status, message }` | `200`, `400`, `401`, `404`, `500` |

### 3. Notebooks, ToC & Flashcards (`/notebooks`)
Semua route di `/notebooks` memerlukan Bearer JWT (`authenticate`).

| HTTP Method | Endpoint | Fungsi | Auth / Authorization | Request Body / Parameter | Response | Status Code |
|---|---|---|---|---|---|---|
| `POST` | `/notebooks` | Buat notebook baru | `authenticate` + `validateRequest(notebookSchema)` | JSON: `{ title, description }` | `{ status, message, data: { notebook } }` | `201`, `400`, `401`, `500` |
| `GET` | `/notebooks` | Daftar notebook user (10/halaman) | `authenticate` | Query: `page` (≥1), `sortBy` (`"title"` \| lainnya), `title` (filter regex) | `{ status, message, data: { notebooks, pagination } }` | `200`, `400`, `401`, `500` |
| `GET` | `/notebooks/:notebookId` | Detail notebook + notes + documents | `authenticate` + `isUserAuthorize` | Param: `notebookId` | `{ status, message, data: { notebook, notes, documents } }` | `200`, `400`, `401`, `404`, `500` |
| `PUT` | `/notebooks/:notebookId` | Update judul/deskripsi notebook | `authenticate` + `isUserAuthorize` + Zod | Param: `notebookId`; JSON: `{ title?, description? }` | `{ status, message, data: { notebook } }` | `200`, `400`, `401`, `404`, `500` |
| `PATCH` | `/notebooks/:notebookId/pin` | Sematkan/lepas sematan notebook | `authenticate` + `isUserAuthorize` + Zod | Param: `notebookId`; JSON: `{ pinned: boolean }` | `{ status, message, data: { notebook } }` | `200`, `400`, `401`, `404`, `500` |
| `DELETE` | `/notebooks/:notebookId` | Hapus notebook & seluruh isinya | `authenticate` + `isUserAuthorize` | Param: `notebookId` | `{ status, message }` | `200`, `401`, `404`, `500` |
| `GET` | `/notebooks/:notebookId/toc` | Ambil/generate daftar bab (ToC) | `authenticate` + `isUserAuthorize` | Param: `notebookId` | `{ status, message, data: { toc } }` | `200`, `400`, `401`, `404`, `422`, `500` |
| `POST` | `/notebooks/:notebookId/toc` | Regenerate daftar bab dari awal | `authenticate` + `isUserAuthorize` | Param: `notebookId` | `{ status, message, data: { toc } }` | `201`, `400`, `401`, `404`, `422`, `500` |
| `POST` | `/notebooks/:notebookId/flashcards` | Generate kartu belajar flashcard | `authenticate` + `isUserAuthorize` | Param: `notebookId`; JSON: `{ documentIds: string[], count: 3\|5\|7\|10 }` | `{ status, message, data: { cards } }` | `200`, `400`, `401`, `404`, `422`, `500` |

> **Catatan keselarasan kode:** Pada `backend/src/controllers/notebook.controller.ts` (baris 97–105), filter pencarian membaca `req.query.title`, sedangkan `Frontend/src/api.js` (baris 178) mengirimkan query parameter bernama `search`. Selain itu, pada `backend/src/routes/notebook.route.ts` (baris 15), middleware `validateRequest(getAllNotebookSchema)` dalam keadaan ter-comment.

### 4. Documents (`/documents`)
Semua route di `/documents` memerlukan Bearer JWT (`authenticate`).

| HTTP Method | Endpoint | Fungsi | Auth / Authorization | Request Body / Parameter | Response | Status Code |
|---|---|---|---|---|---|---|
| `POST` | `/documents/:notebookId` | Upload dokumen & proses latar belakang | `authenticate` + `handleDocumentUpload` + cek kepemilikan notebook | Param: `notebookId`; `multipart/form-data`: `file` (PDF/PPTX/DOCX/TXT, ≤ 20 MB) | `{ status, message, data: { document } }` | `201`, `400`, `401`, `404`, `500` |
| `GET` | `/documents/:notebookId` | Daftar dokumen (`done` & `pending`) | `authenticate` + cek kepemilikan notebook | Param: `notebookId` | `{ status, message, data: { documents } }` | `200`, `400`, `401`, `404`, `500` |
| `GET` | `/documents/status/:documentId` | Cek status parsing/OCR dokumen | `authenticate` + cek `doc.notebookId.userId` | Param: `documentId` | `{ status, message, data: { parseStatus, parseError, totalPages } }` | `200`, `400`, `401`, `403`, `404`, `500` |
| `GET` | `/documents/:documentId/pages/:page` | Ambil teks halaman dokumen untuk preview | `authenticate` + `isDocumentOwner` | Param: `documentId`, `page` (≥ 1) | `{ status, message, data: { documentId, documentTitle, fileType, page, totalPages, content } }` | `200`, `400`, `401`, `403`, `404`, `500` |
| `PATCH` | `/documents/:documentId` | Ubah judul dokumen (+ update sitasi) | `authenticate` + `validateRequest(updateDocumentSchema)` + `isDocumentOwner` | Param: `documentId`; JSON: `{ name }` | `{ status, message, data: { document } }` | `200`, `400`, `401`, `403`, `404`, `500` |
| `DELETE` | `/documents/:documentId` | Hapus dokumen, chunks, dan file fisik | `authenticate` + `isDocumentOwner` | Param: `documentId` | `{ status, message }` | `200`, `400`, `401`, `403`, `404`, `500` |

### 5. Notes (`/notes`)
Semua route di `/notes` memerlukan Bearer JWT (`authenticate`).

| HTTP Method | Endpoint | Fungsi | Auth / Authorization | Request Body / Parameter | Response | Status Code |
|---|---|---|---|---|---|---|
| `POST` | `/notes/:notebookId` | Buat catatan baru | `authenticate` + `validateRequest(noteSchema)` + `isUserAuthorize` | Param: `notebookId`; JSON: `{ title, content }` | `{ status, message, data: { note } }` | `201`, `400`, `401`, `404`, `500` |
| `GET` | `/notes/:notebookId/all` | Ambil semua catatan di notebook | `authenticate` + `isUserAuthorize` | Param: `notebookId` | `{ status, message, data: { notes } }` | `200`, `400`, `401`, `404`, `500` |
| `GET` | `/notes/:notebookId/:noteId` | Ambil detail satu catatan | `authenticate` + `isUserAuthorize` + `isUserAuthorizeToAccessNote` | Param: `notebookId`, `noteId` | `{ status, message, data: { note } }` | `200`, `400`, `401`, `404`, `500` |
| `PUT` | `/notes/:notebookId/:noteId` | Update judul/isi catatan | `authenticate` + `validateRequest(updateNoteSchema)` + `isUserAuthorize` + `isUserAuthorizeToAccessNote` | Param: `notebookId`, `noteId`; JSON: `{ title?, content? }` | `{ status, message, data: { note } }` | `200`, `400`, `401`, `404`, `500` |
| `DELETE` | `/notes/:notebookId/:noteId` | Hapus catatan | `authenticate` + `isUserAuthorize` + `isUserAuthorizeToAccessNote` | Param: `notebookId`, `noteId` | `{ status, message }` | `200`, `400`, `401`, `404`, `500` |

### 6. Chats & Citations (`/chats`, `/citations`)
Semua route memerlukan Bearer JWT (`authenticate`).

| HTTP Method | Endpoint | Fungsi | Auth / Authorization | Request Body / Parameter | Response | Status Code |
|---|---|---|---|---|---|---|
| `GET` | `/chats/:notebookId` | Ambil riwayat chat kronologis | `authenticate` + `isUserAuthorize` | Param: `notebookId` | `{ status, message, data: { messages } }` | `200`, `400`, `401`, `404`, `500` |
| `POST` | `/chats/:notebookId` | Kirim pertanyaan ke RAG AI | `authenticate` + `isUserAuthorize` + `validateRequest(messageSchema)` | Param: `notebookId`; JSON: `{ message }` | `{ status, message, data: { userMessage, assistantMessage } }` | `200`, `400`, `401`, `404`, `422`, `500` |
| `POST` | `/chats/:notebookId/summary` | Buat ringkasan bab dokumen | `authenticate` + `isUserAuthorize` + `validateRequest(summarySchema)` | Param: `notebookId`; JSON: `{ documentId, chapterTitle, pageStart, pageEnd }` | `{ status, message, data: { userMessage, assistantMessage } }` | `200`, `400`, `401`, `404`, `422`, `500` |
| `GET` | `/citations/:messageId/:citationIndex` | Ambil konten rujukan sitasi | `authenticate` + `isUserCanAccessCitation` | Param: `messageId`, `citationIndex` (≥ 1) | `{ status, message, data: { citation } }` | `200`, `400`, `401`, `403`, `404`, `500` |

### 7. Contoh Request dan Response Aktual

#### Contoh Login (`POST /user/login`)
Request:
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```
Response (`200 OK`):
```json
{
  "status": "success",
  "message": "berhasil login",
  "data": {
    "accessToken": "<jwt_access_token>",
    "refreshToken": "<jwt_refresh_token>"
  }
}
```

#### Contoh Kirim Chat RAG (`POST /chats/:notebookId`)
Request:
```json
{
  "message": "Jelaskan konsep normalisasi database pada dokumen ini"
}
```
Response (`200 OK`):
```json
{
  "status": "success",
  "message": "berhasil kirim pesan",
  "data": {
    "userMessage": {
      "_id": "665f1a2b3c4d5e6f7a8b9c10",
      "notebookId": "665f1a2b3c4d5e6f7a8b9c0e",
      "role": "user",
      "content": "Jelaskan konsep normalisasi database pada dokumen ini",
      "citations": [],
      "sourceType": null
    },
    "assistantMessage": {
      "_id": "665f1a2b3c4d5e6f7a8b9c11",
      "notebookId": "665f1a2b3c4d5e6f7a8b9c0e",
      "role": "assistant",
      "content": "Normalisasi adalah proses pengorganisasian tabel untuk mengurangi redundansi data [1].",
      "citations": [
        {
          "citationIndex": 1,
          "documentId": "665f1a2b3c4d5e6f7a8b9c0f",
          "documentTitle": "Basis_Data_Lanjut",
          "pageStart": 11,
          "pageEnd": 11,
          "chunkContent": "..."
        }
      ],
      "sourceType": "document"
    }
  }
}
```

#### Contoh Error Validasi / Tidak Siap (`422 Unprocessable Entity` / `400 Bad Request`)
```json
{
  "status": "failed",
  "message": "belum ada dokumen yang selesai diproses di notebook ini"
}
```

---

## H. Database Overview

### 1. Mesin Database
Aplikasi menggunakan **MongoDB** melalui **Mongoose ODM** dan fitur **MongoDB Atlas Vector Search** (`$vectorSearch`) untuk pencarian kesamaan vektor semantik.

### 2. Daftar Collection, Fungsi, dan Struktur Field

| Nama Collection (Mongoose Model) | Fungsi | Field Penting & Tipe Data | Relasi |
|---|---|---|---|
| `users` (`User`) | Menyimpan akun pengguna | `_id` (ObjectId), `email` (String, unique), `username` (String, unique), `password` (String, bcrypt hash), `avatarUrl` (String), `createdAt`, `updatedAt` | 1-to-many ke `notebooks`, `refreshtokens` |
| `refreshtokens` (`RefreshToken`) | Menyimpan refresh token aktif untuk validasi & logout | `_id` (ObjectId), `userId` (ObjectId → User), `token` (String, unique), `expiresAt` (Date, TTL), `createdAt`, `updatedAt` | Many-to-1 ke `users` |
| `notebooks` (`Notebook`) | Menyimpan ruang kerja/notebook pengguna | `_id` (ObjectId), `userId` (ObjectId → User), `title` (String), `description` (String), `isPinned` (Boolean, default `false`), virtual `jumlah_sumber` | Many-to-1 ke `users`; 1-to-many ke `documents`, `notes`, `messages`; 1-to-1 ke `tableofcontents`, `flashcardsets` |
| `documents` (`Document`) | Metadata berkas yang diunggah dan status parsing | `_id` (ObjectId), `notebookId` (ObjectId → Notebook), `title` (String), `fileType` (`"pdf"\|"pptx"\|"txt"\|"docx"`), `fileUrl` (String), `fileSize` (Number), `totalPages` (Number), `parseStatus` (`"pending"\|"done"\|"error"`), `parseError` (String) | Many-to-1 ke `notebooks`; 1-to-many ke `chunks` |
| `chunks` (`Chunk`) | Potongan teks dokumen beserta embedding vektor | `_id` (ObjectId), `documentId` (ObjectId → Document), `chunkIndex` (Number), `content` (String), `pageStart` (Number), `pageEnd` (Number), `embedding` (`Number[]`, 3072 dimensi) | Many-to-1 ke `documents` |
| `messages` (`Message`) | Riwayat percakapan user & assistant beserta sitasi | `_id` (ObjectId), `notebookId` (ObjectId → Notebook), `role` (`"user"\|"assistant"`), `content` (String), `citations` (`[{ citationIndex, documentId, documentTitle, pageStart, pageEnd, chunkContent }]`), `sourceType` (`"document"\|"ai"\|"mixed"\|null`) | Many-to-1 ke `notebooks`; subdokumen `citations` mereferensikan `documents` |
| `notes` (`Note`) | Catatan pribadi pengguna per notebook | `_id` (ObjectId), `notebookId` (ObjectId → Notebook), `title` (String), `content` (String) | Many-to-1 ke `notebooks` |
| `tableofcontents` (`TableOfContents`) | Cache daftar bab hasil generasi AI per notebook | `_id` (ObjectId), `notebookId` (ObjectId → Notebook, unique), `chapters` (`[{ chapterNumber, title, pageStart, pageEnd, documentId, documentTitle }]`), `generatedAt` (Date) | 1-to-1 ke `notebooks`; subdokumen `chapters` mereferensikan `documents` |
| `flashcardsets` (`FlashcardSet`) | Skema penyimpanan set flashcard per notebook *(model tersedia; belum dipakai controller)* | `_id` (ObjectId), `notebookId` (ObjectId → Notebook, unique), `documentIds` (`ObjectId[]`), `cards` (`[{ front, back, documentId, documentTitle, pageStart, pageEnd }]`), `generatedAt` (Date) | 1-to-1 ke `notebooks`; mereferensikan `documents` |

### 3. Indeks Database (Berdasarkan Model & `backend/scripts/setup.ts`)
| Collection | Nama / Tipe Index | Definisi Field | Keterangan |
|---|---|---|---|
| `users` | `unique` | `{ email: 1 }`, `{ username: 1 }` | Mencegah duplikasi akun |
| `refreshtokens` | `unique` & TTL Index | `{ token: 1 }` (unique), `{ expiresAt: 1 }` (`expireAfterSeconds: 0`) | Menghapus otomatis token kadaluarsa |
| `documents` | Regular / Compound (`setup.ts`) | `{ notebookId: 1 }`, `{ parseStatus: 1 }`, `{ notebookId: 1, parseStatus: 1 }` | Mempercepat daftar dokumen & cek dokumen siap RAG |
| `chunks` | Text & Compound | `{ content: "text" }`, `{ documentId: 1, chunkIndex: 1 }` | Mendukung urutan chunk & pencarian teks |
| `chunks` | **Atlas Vector Search** (`chunks_vector_index`) | `vector` pada `embedding` (`numDimensions: 3072`, `similarity: "cosine"`), `filter` pada `documentId` | Digunakan oleh `$vectorSearch` di `chat.controller.ts` |
| `messages` | Compound | `{ notebookId: 1, createdAt: 1 }` | Pengambilan riwayat chat kronologis |
| `notes` | Regular (`setup.ts`) | `{ notebookId: 1 }` | Filter catatan per notebook |
| `tableofcontents` | `unique` | `{ notebookId: 1 }` | Satu dokumen cache ToC per notebook |
| `flashcardsets` | `unique` | `{ notebookId: 1 }` | Satu set cache flashcard per notebook |

### 4. Diagram ERD Database

```mermaid
erDiagram
    USERS ||--o{ REFRESHTOKENS : "memiliki"
    USERS ||--o{ NOTEBOOKS : "membuat"
    NOTEBOOKS ||--o{ DOCUMENTS : "berisi"
    NOTEBOOKS ||--o{ NOTES : "memiliki"
    NOTEBOOKS ||--o{ MESSAGES : "memuat"
    NOTEBOOKS ||--o| TABLEOFCONTENTS : "memiliki_cache"
    NOTEBOOKS ||--o| FLASHCARDSETS : "memiliki_set"
    DOCUMENTS ||--o{ CHUNKS : "dipecah_menjadi"

    USERS {
        ObjectId _id PK
        string email UK
        string username UK
        string password
        string avatarUrl
    }
    REFRESHTOKENS {
        ObjectId _id PK
        ObjectId userId FK
        string token UK
        date expiresAt
    }
    NOTEBOOKS {
        ObjectId _id PK
        ObjectId userId FK
        string title
        string description
        boolean isPinned
    }
    DOCUMENTS {
        ObjectId _id PK
        ObjectId notebookId FK
        string title
        string fileType
        string parseStatus
        number fileSize
        number totalPages
    }
    CHUNKS {
        ObjectId _id PK
        ObjectId documentId FK
        number chunkIndex
        string content
        number pageStart
        number pageEnd
        number_array embedding
    }
    MESSAGES {
        ObjectId _id PK
        ObjectId notebookId FK
        string role
        string content
        array citations
        string sourceType
    }
    NOTES {
        ObjectId _id PK
        ObjectId notebookId FK
        string title
        string content
    }
    TABLEOFCONTENTS {
        ObjectId _id PK
        ObjectId notebookId UK
        array chapters
        date generatedAt
    }
    FLASHCARDSETS {
        ObjectId _id PK
        ObjectId notebookId UK
        array documentIds
        array cards
        date generatedAt
    }
```

---

## I. Panduan Pengujian

### 1. Tools dan Artefak Pengujian yang Tersedia
1. **Koleksi Pengujian API Manual (Bruno):**
   - Folder `SiberNote Auth/` (`opencollection: 1.0.0`) berisi 4 kelompok skenario uji terstruktur:
     - `modul register` (`TC-AUTH-01` s.d. `TC-AUTH-12`)
     - `Modul Login` (`TC-AUTH-13` s.d. `TC-AUTH-17`)
     - `Modul Refresh Token & Logout` (`TC-AUTH-18` s.d. `TC-AUTH-21`)
     - `Modul Upload` (`TC-DOC-01A` s.d. `TC-DOC-15`), dilengkapi berkas sampel PDF/DOCX dan helper DB (`cek db.yml`, `hapus db.yml`).
2. **Swagger UI Interaktif:**
   - Tersedia di endpoint `GET /api-docs` (`backend/src/swagger.ts`) untuk mencoba endpoint API secara langsung.
3. **Verifikasi Build & Konfigurasi (CI Check):**
   - Kompilasi TypeScript backend (`npm run build`), build bundle produksi frontend (`npm run build`), dan validasi sintaks `docker compose config --quiet` (seperti didefinisikan pada `.github/workflows/ci-cd.yml`).

### 2. Cara Menjalankan Verifikasi Build & Konfigurasi

**TypeScript Check (Backend):**
```bash
cd backend
npm run build
```

**Build Production Check (Frontend):**
```bash
cd Frontend
npm run build
```

**Validasi Konfigurasi Docker Compose:**
```bash
docker compose -f docker-compose.yml config --quiet
docker compose -f docker-compose.prod.yml config --quiet
```

**Status Hasil Pemeriksaan Saat Dokumentasi Ini Disusun:**
- `cd backend && npm run build` (`tsc`) berhasil dijalankan dan selesai dengan **exit code `0`**.
- `docker compose -f docker-compose.yml config --quiet` dan `docker compose -f docker-compose.prod.yml config --quiet` berhasil tervalidasi.
- Build production `Frontend` dan pengujian fungsional API/UI secara end-to-end masih memerlukan verifikasi manual pada environment target (`[PERLU KONFIRMASI]`).

### 3. Panduan Pengujian Manual Endpoint Utama
Jika menjalankan pengujian fungsional menggunakan aplikasi **Bruno** (membuka folder `SiberNote Auth/`) atau `curl` / Swagger UI:
1. Pastikan MongoDB Atlas aktif dan `npm run db:setup` sudah dijalankan.
2. Jalankan skenario registrasi (`POST /user/register`) dan login (`POST /user/login`), lalu simpan `accessToken` dan `refreshToken`.
3. Buat notebook (`POST /notebooks`), lalu unggah dokumen PDF/DOCX/PPTX/TXT (`POST /documents/:notebookId`) dan pantau hingga `GET /documents/status/:documentId` berstatus `"done"`.
4. Uji chat RAG (`POST /chats/:notebookId`), verifikasi kemunculan tag sitasi `[1]`, lalu uji `GET /citations/:messageId/1` dan `GET /documents/:documentId/pages/1`.
5. Uji fitur ToC (`GET /notebooks/:notebookId/toc`), Summary (`POST /chats/:notebookId/summary`), dan Flashcard (`POST /notebooks/:notebookId/flashcards`).

---

## J. Keputusan Teknis

Berikut pemetaan keputusan arsitektur dengan pemisahan tegas antara **fakta dari source code** dan **analisis / rekomendasi**.

### 1. Pemilihan Database (MongoDB Atlas + Atlas Vector Search)
- **Fakta Source Code:** Seluruh data (entitas relasional seperti User/Notebook/Document maupun vektor `embedding` berukuran 3072 float di `Chunk`) disimpan dalam satu cluster MongoDB menggunakan Mongoose, dan pencarian semantik memakai agregasi `$vectorSearch` (`chunks_vector_index`).
- **Analisis & Rekomendasi:** Menyatukan dokumen dan vektor pada MongoDB Atlas menghilangkan kebutuhan menjalankan database vektor terpisah (mis. Qdrant/Pinecone) sehingga hemat biaya dan infrastruktur untuk tim kecil/VPS. Konsekuensinya, proyek bergantung pada fitur Atlas Vector Search (tidak jalan di MongoDB Community lokal standar). Jika suatu saat berpindah ke self-hosted penuh tanpa Atlas, modul `vectorSearch` di `chat.controller.ts` dan `ensureVectorSearchIndex` di `chunk.model.ts` perlu diganti ke *vector database* mandiri atau `pgvector`.

### 2. Pemisahan Frontend dan Backend
- **Fakta Source Code:** Frontend adalah React SPA (Nginx) yang memanggil backend Express REST API langsung melalui `VITE_API_BASE_URL` tanpa server-side rendering maupun proxy API di `Frontend/nginx.conf`.
- **Analisis & Rekomendasi:** Pemisahan ini memudahkan deployment independen dan skalabilitas terpisah. Namun, karena `VITE_API_BASE_URL` di-*bake* saat build image Docker Frontend (`Frontend/Dockerfile`), perubahan domain API memerlukan rebuild image frontend. Penambahan reverse proxy di level Nginx/VPS untuk `/api` dapat dipertimbangkan di masa depan agar lebih fleksibel.

### 3. Mekanisme Autentikasi (Access Token Stateless + Refresh Token Stateful)
- **Fakta Source Code:** `accessToken` berumur 1 jam (`stateless` JWT), sementara `refreshToken` berumur 7 hari disimpan di collection `refreshtokens` dengan TTL index dan dapat di-revoke saat logout (`POST /user/logout`). Di frontend, `accessToken` hanya disimpan di state memori React, sedangkan `refreshToken` disimpan di `localStorage`.
- **Analisis & Rekomendasi:** Menyimpan `accessToken` di memori mengurangi risiko pencurian token jangka pendek, sementara penyimpanan `refreshToken` di DB memungkinkan pencabutan sesi saat logout. Sebagai penguatan keamanan lanjutan, `refreshToken` di frontend idealnya dipindah ke `HttpOnly Secure Cookie` guna memitigasi risiko XSS terhadap `localStorage`.

### 4. Pendekatan Pemrosesan Dokumen Asinkron (`setImmediate`) & Penyimpanan Lokal
- **Fakta Source Code:** Upload dokumen dimuat ke RAM (`multer.memoryStorage()`), ditulis ke disk lokal (`UPLOADS_DIR`), langsung membalas HTTP `201`, lalu mengekstrak teks/OCR/embedding di dalam callback `setImmediate(...)`.
- **Analisis & Rekomendasi:** Pola `setImmediate` mencegah timeout HTTP pada file besar/OCR dan tidak memerlukan broker pesan eksternal (seperti Redis/BullMQ atau layanan antrean lainnya). Namun, jika proses Node.js mati atau restart di tengah pemrosesan `setImmediate`, pekerjaan yang sedang berjalan tidak otomatis diulang dan dokumen dapat tertinggal dalam status `"pending"` sampai dibersihkan manual. Untuk skala trafik tinggi, disarankan menambah worker queue berbasis DB/Redis atau mekanisme recovery status `"pending"` saat startup.

### 5. Mekanisme RAG & Multi-Provider AI (Google Gemini + AIport)
- **Fakta Source Code:** *Embedding* selalu memakai Google Gemini (`gemini-embedding-001`, 3072 dimensi). Generasi teks (RAG chat, ToC, summary, flashcard) mengimplementasikan dua fungsi provider di dalam file layanan masing-masing (Google Gemini SDK dan AIport OpenAI-compatible HTTP `fetch`), dan saat ini seluruhnya di-switch aktif ke AIport (`LLM.ts`, `toc.ts`, `flashcard.ts`, `chat.controller.ts`).
- **Analisis & Rekomendasi:** Adanya abstraksi dua provider memungkinkan tim berpindah cepat saat kuota salah satu API habis. Namun, saat ini switching dilakukan dengan mengomentari/membuka komentar baris kode dan melakukan rebuild. Untuk pengembangan lanjutan, sebaiknya pemilihan provider dan nama model dikendalikan melalui environment variable (mis. `LLM_PROVIDER=aiport|gemini`) agar tidak memerlukan perubahan source code.

### 6. Observabilitas (Pino + Loki/Promtail/Grafana/Dozzle)
- **Fakta Source Code:** Backend memakai `pino`, `pino-http`, dan `pino-roll` (`src/config/logger.ts`) yang menulis JSON terstruktur ke stdout dan volume `/app/logs` (dengan redaksi data sensitif dan `requestId` via `AsyncLocalStorage`). Stack Docker Compose menambahkan Dozzle, Promtail, Loki, dan Grafana (`grafana/dashboards/sibernote.json`).
- **Analisis & Rekomendasi:** Redaksi path di Pino dan sanitasi error mencegah kebocoran token/password ke log. Perlu dicatat bahwa menjalankan Loki + Promtail + Grafana + Dozzle di VPS ber-RAM kecil menambah overhead memori sekitar ~500–650 MB (sesuai batas reservasi/limit di `docker-compose.prod.yml`); pada VPS dengan RAM terbatas, stack observabilitas eksternal tersebut bersifat opsional dan dapat dinonaktifkan sambil tetap mengandalkan log rotasi Pino di `/app/logs`.

---

## K. Batasan Sistem

Semua batasan berikut dibuktikan langsung dari konstanta dan konfigurasi pada source code:

1. **Batas Ukuran & Format File Upload (`backend/src/middlewares/upload.middleware.ts`):**
   - Dokumen maksimal **20 MB** (`MAX_DOCUMENT_SIZE_MB = 20`); hanya mendukung format `PDF`, `PPTX`, `DOCX`, dan `TXT`.
   - Foto profil avatar maksimal **5 MB** (`MAX_AVATAR_SIZE_MB = 5`); hanya mendukung format `image/jpeg` (`avatar.jpg`).
   - *Catatan:* `README.md` menyebutkan batas "maksimal 100 halaman atau 20 MB", namun di source code backend hanya ditemukan validasi ukuran 20 MB—tidak ada validasi penolakan jumlah halaman `> 100` di `document.controller.ts` maupun `chunking.ts`.
2. **Batas Minimal Konten Dokumen (`backend/src/controllers/document.controller.ts`):**
   - Dokumen yang hasil ekstraksi teksnya kurang dari **50 karakter** (`MIN_CONTENT_CHARS = 50`) otomatis ditolak dan dihapus dari database serta disk.
   - Halaman PDF atau teks OCR gambar dengan kurang dari **30 karakter** (`MIN_CHARS_FOR_TEXT_PAGE = 30`, `MIN_OCR_CHARS = 30`) diabaikan.
3. **Batas Pemrosesan & Konteks AI/RAG:**
   - **Chunking (`chunking.ts`):** `3.000` karakter per chunk untuk PDF/PPTX/TXT; `6.000` karakter per chunk untuk DOCX (`1` chunk utuh jika `<= 15.000` karakter).
   - **Embedding (`embedding.ts`):** Batch `20` chunk dengan jeda paksa `15 detik` antar-batch (sehingga dokumen dengan ratusan chunk membutuhkan waktu beberapa menit untuk selesai), maks `2` kali retry `65 detik` pada error `429`.
   - **RAG Chat (`chat.controller.ts`, `LLM.ts`):** Mengambil maksimal `TOP_K = 5` chunk dari `NUM_CANDIDATES = 100` kandidat, menyertakan `HISTORY_LIMIT = 4` pesan terakhir, dan menampilkan maksimal `MAX_CITATIONS = 5` sitasi.
   - **Chapter Summary (`chat.controller.ts`):** Membatasi maksimal `MAX_SUMMARY_CHUNKS = 25` chunk per rentang halaman bab.
   - **Table of Contents (`toc.ts`):** Membatasi maksimal `MAX_CHUNKS = 300` chunk per request (preview 400–800 karakter per chunk).
   - **Flashcards (`flashcard.ts`, `flashcard.controller.ts`):** Mengambil sampel maksimal `MAX_TOTAL_CHUNKS = 80` chunk; pilihan jumlah kartu dibatasi tetap `[3, 5, 7, 10]`.
   - **Paginasi Notebook (`notebook.controller.ts`):** Tetap `10` notebook per halaman (`limit = 10`).
4. **Ketergantungan Layanan Eksternal:**
   - Upload dokumen gagal total jika API Google Gemini Embedding tidak dapat diakses atau kuota habis.
   - Fitur Chat RAG, ToC, Summary, dan Flashcard bergantung penuh pada ketersediaan AIport API (atau Gemini API).
   - Fitur Chat RAG bergantung pada **MongoDB Atlas Vector Search** (`$vectorSearch`).
5. **Keterbatasan Infrastruktur & Penyimpanan:**
   - Penyimpanan upload di disk lokal (`/app/uploads`) bersifat *single-node*; tidak mendukung horizontal scaling multi-instance backend tanpa *shared storage* (NFS/S3).
   - Di `docker-compose.prod.yml`, backend dibatasi `1 CPU` / `1 GB RAM`, sedangkan frontend `0.5 CPU` / `256 MB RAM` (proses OCR Tesseract pada PDF besar beresolusi tinggi perlu memperhatikan konsumsi memori).
6. **Celah Minor Teramati di Kode:**
   - Endpoint `GET /notebooks` di backend membaca query `req.query.title` untuk filter pencarian, sedangkan `Frontend/src/api.js` mengirim query `search`.
   - Model `FlashcardSet` sudah tersedia di `models/flashcard.model.ts` dan dibuatkan index di `scripts/setup.ts`, tetapi `flashcard.controller.ts` belum menyimpan/mengambil cache dari collection tersebut.
   - Paket `cloudinary` masih terdaftar di `dependencies` meskipun alur upload sudah beralih ke disk lokal.

---

## L. Deployment dan Maintenance

### 1. Gambaran Deployment Saat Ini
Deployment production mengandalkan **GitHub Actions** (`.github/workflows/ci-cd.yml`) dan **Docker Compose** (`docker-compose.prod.yml`) pada satu server VPS:
1. **CI (`ci` job):** Pada setiap push/PR ke `main`, CI membangun backend (`npm run build` dengan `.env.ci`), membangun frontend (`npm run build`), dan memvalidasi `docker-compose.yml` serta `docker-compose.prod.yml`.
2. **Build (`build` job):** Pada push ke `main`, CI membangun image Docker `sibernote-backend` dan `sibernote-frontend` lalu mengunggahnya ke **GitHub Container Registry (GHCR)** dengan tag commit SHA (`main-<7-char-sha>`) dan `latest`.
3. **CD (`deploy` job):** CI melakukan SSH ke VPS (atau dapat dijalankan manual menggunakan `scripts/deploy.sh`), menarik image terbaru dari GHCR, menjalankan `docker compose -f docker-compose.prod.yml up -d --no-build`, dan memverifikasi endpoint health check.

### 2. Konfigurasi Docker & Environment Production
- **Backend (`backend/Dockerfile`):** Multi-stage build `node:22-alpine`. Stage 1 mengkompilasi TypeScript ke `./dist`; Stage 2 menginstal dependensi production + `libc6-compat`, `cairo-dev`, `pango-dev` (untuk `tesseract.js`/PDF canvas), menyalin `eng.traineddata` & `ind.traineddata`, menyiapkan folder `/app/uploads` dan `/app/logs` milik user non-root `node`, lalu menjalankan `npm run start` (`node ./dist/index.js`).
- **Frontend (`Frontend/Dockerfile`):** Multi-stage build `node:22-alpine` (menjalankan `npm run build` dengan `ARG VITE_API_BASE_URL`) lalu disajikan oleh `nginx:1.27-alpine` dengan `Frontend/nginx.conf` (port `80`, gzip aktif, cache aset 1 tahun, fallback SPA ke `/index.html`).
- **Environment Production (`docker-compose.prod.yml`):** Memuat `./backend/.env` dan memaksa `NODE_ENV=production`, `LOG_DIR=/app/logs`, serta `LOG_TO_FILE="true"` pada layanan `backend`.
- **Variabel/Secret yang harus ada di GitHub Secrets / VPS (tanpa menampilkan nilai asli):** `VPS_HOST`, `VPS_USERNAME`, `VPS_SSH_KEY`, `VPS_DEPLOY_PATH`, `VITE_API_BASE_URL`, `UPLOADS_DIR`, `GHCR_TOKEN`, serta file `backend/.env` di VPS.

### 3. Health Check
- **Backend:** Endpoint `GET /health` pada port `8080`. Docker Compose menjalankan `wget -qO- http://localhost:8080/health` setiap `30s` (`timeout: 10s`, `retries: 3`, `start_period: 15s`).
- **Frontend:** Docker Compose menjalankan `wget -qO- http://localhost:80/` setiap `30s`; layanan `frontend` menunggu `backend` berstatus `service_healthy`.
- **Loki & Grafana:** Memiliki healthcheck masing-masing ke `http://localhost:3100/ready` dan `http://localhost:3000/api/health`.

### 4. Volume dan Persistent Storage
| Volume Docker | Path di Container | Tipe / Driver | Fungsi |
|---|---|---|---|
| `sibernote_uploads` | `/app/uploads` (`backend`) | Dev: local volume; Prod: local bind mount ke `${UPLOADS_DIR:-/var/www/sibernote/uploads}` | Menyimpan permanen file dokumen & avatar user |
| `sibernote_logs` | `/app/logs` (`backend`) | Docker Named Volume (`local`) | Menyimpan file log rotasi JSON Pino (`app.*.log` & `error.*.log`) agar tahan restart/recreate |
| `loki_data` | `/loki` (`loki`) | Docker Named Volume (`local`) | Menyimpan chunk dan indeks log Loki (retensi 30 hari / `720h`) |
| `promtail_positions` | `/tmp` (`promtail`) | Docker Named Volume (`local`) | Menyimpan posisi pembacaan log agar tidak duplikat saat restart |
| `grafana_data` | `/var/lib/grafana` (`grafana`) | Docker Named Volume (`local`) | Menyimpan state dan konfigurasi runtime Grafana |

> **Peringatan Operasional:** Jangan menjalankan `docker compose down -v` pada deployment rutin karena flag `-v` akan menghapus seluruh named volume termasuk `sibernote_logs` dan `loki_data`.

### 5. Cara Melihat Log dan Monitoring
1. **Log Kontainer Langsung via CLI:**
   ```bash
   docker compose -f docker-compose.prod.yml logs -f backend
   ```
2. **Log Persisten JSON di Named Volume (`/app/logs`):**
   ```bash
   # Lihat daftar file log di container backend
   docker compose -f docker-compose.prod.yml exec backend ls -lh /app/logs
   # Pantau log aplikasi (info+) atau error (warn+)
   docker compose -f docker-compose.prod.yml exec backend tail -f /app/logs/app.*.log
   docker compose -f docker-compose.prod.yml exec backend tail -f /app/logs/error.*.log
   ```
   Kebijakan rotasi default di `backend/src/config/logger.ts`: rotasi harian (`yyyy-MM-dd`) dan saat ukuran mencapai `20m`, retensi `14` file untuk `app` (`info+`) dan `30` file untuk `error` (`warn+`).
3. **Dashboard Web:**
   - **Dozzle:** `http://<host>:9999` (proteksi login sederhana melalui `dozzle/users.yml` — `[PERLU KONFIRMASI]` pastikan kredensial default di `dozzle/users.yml` diganti sebelum terekspos ke publik).
   - **Grafana:** `http://<host>:3004` (production) atau `http://localhost:3001` (dev), menggunakan datasource **Loki** dan dashboard ter-provision otomatis `grafana/dashboards/sibernote.json` (gunakan variabel env `GRAFANA_ADMIN_USER` dan `GRAFANA_ADMIN_PASSWORD` di production).

### 6. Prosedur Update, Redeploy, dan Rollback
**Update / Redeploy Otomatis:**
- Push perubahan ke branch `main` untuk memicu GitHub Actions CI → Build & Push GHCR → SSH Deploy.

**Update / Redeploy Manual di VPS (menggunakan `scripts/deploy.sh` atau Compose):**
```bash
# Menggunakan skrip deployment (menyediakan backup compose, pull, health check, dan auto-rollback)
./scripts/deploy.sh <image-tag>

# Atau manual dengan Docker Compose
export GHCR_REGISTRY=ghcr.io/<org>
export IMAGE_TAG=<commit-tag>
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d --no-build
```
> Jika melakukan perubahan skema/indeks baru di MongoDB, jalankan `docker compose -f docker-compose.prod.yml exec backend npm run db:setup` (atau dari host dengan `.env` yang sesuai) setelah deployment.
