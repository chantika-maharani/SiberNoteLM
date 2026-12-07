# SiberNoteLM — Dokumentasi Frontend Web Application

SiberNoteLM adalah aplikasi web asisten belajar berbasis dokumen (serupa NotebookLM) untuk mengelola buku catatan (*notebook*), mengunggah sumber bacaan (`PDF`, `PPTX`, `DOCX`, `TXT`), berdiskusi dengan AI disertai sitasi halaman sumber, mempelajari materi per bab, membuat *flashcard* otomatis, serta menulis catatan terstruktur dalam satu ruang kerja tiga panel.

---

## 1. Tech Stack & Prasyarat

* **Library Utama:** React `18.3.1`, React DOM `18.3.1`, `react-markdown` `10.1.0`
* **Build Tool & Dev Server:** Vite `5.4.0` (`@vitejs/plugin-react` `4.3.1`)
* **Testing (Dev):** Playwright `1.59.1`
* **Container & Web Server Production:** Docker (Multi-stage Node 20 Alpine) + Nginx Alpine
* **Prasyarat Lokal:**
  * Node.js versi **18.x** atau **20.x** (`node -v`) dan npm (`npm -v`)
  * Backend API SiberNoteLM sudah berjalan (lokal maupun server *production*)

---

## 2. Instalasi & Menjalankan Proyek (< 10 Menit)

1. **Clone repositori dan masuk ke folder frontend:**
   ```bash
   git clone <url-repositori-frontend>
   cd Frontend
   ```

2. **Instal dependensi:**
   ```bash
   npm install
   ```

3. **Salin dan sesuaikan Environment Variable:**
   Salin templat `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
   Sesuaikan nilai variabel di dalam `.env`:
   ```env
   VITE_API_BASE_URL=http://localhost:5000
   ```

4. **Jalankan server pengembangan:**
   ```bash
   npm run dev
   ```
   Aplikasi dapat diakses melalui `http://localhost:5173`.

### Konfigurasi Environment Variables (`.env.example`)

| Variabel | Wajib | Default / Contoh | Keterangan |
| :--- | :---: | :--- | :--- |
| `VITE_API_BASE_URL` | Ya | `http://localhost:5000` (atau `/api` via Nginx proxy) | URL dasar server Backend API. Jangan diakhiri tanda garis miring (`/`). |
| `VITE_SHOW_DEV_TOOLS` | Tidak | `false` | Menampilkan atau menyembunyikan alat bantu pengembang di antarmuka jika diaktifkan. |

### Daftar Perintah (`package.json` Scripts)

| Script | Perintah | Kegunaan |
| :--- | :--- | :--- |
| `npm run dev` | `vite` | Menjalankan server pengembangan lokal dengan Hot Module Replacement (HMR). |
| `npm run build` | `vite build` | Mem-build aset statis teroptimasi ke folder `dist/` (JS, CSS, SVG). |
| `npm run preview` | `vite preview` | Menjalankan pratinjau lokal terhadap hasil build folder `dist/`. |

---

## 3. Arsitektur & Struktur Proyek

Aplikasi ini menerapkan **Feature-Based Modular Architecture** yang memisahkan komponen antarmuka murni (*presentational UI*), modul domain fitur, *custom hooks*, penyusun halaman, dan utilitas murni.

```text
Frontend/
├── Dockerfile                   # Multi-stage build (Node 20 Alpine -> Nginx Alpine)
├── nginx.conf                   # Konfigurasi routing SPA (try_files) & reverse proxy /api/
├── .env.example                 # Templat variabel lingkungan
├── index.html                   # Entry HTML utama
├── package.json                 # Daftar dependensi dan script build
└── src/
    ├── main.jsx                 # Entry point React DOM & pemuat styles.css
    ├── api.js                   # Klien HTTP terpusat, wrapper fetch/XHR upload, & auto-refresh token
    ├── styles.css               # Design tokens (:root) dan styling global aplikasi
    ├── App.jsx                  # Root orchestrator: routing tampilan, auth guard, & restore sesi
    ├── landingpage.jsx          # Halaman awal (Landing Page) sebelum autentikasi
    ├── components/
    │   └── ui/                  # Komponen tampilan murni (tanpa panggilan API)
    │       ├── primitives.jsx   # Atom dasar: LogoIcon, Header publik, Field, TextInput, PasswordInput, ErrorSummary, ButtonSpinner
    │       ├── dashboard.jsx    # Elemen & helper visual dashboard: Avatar, SearchIcon, PinIcon, TrashIcon, formatDate, truncateTitle
    │       ├── shared.jsx       # Komponen lintas halaman: AppHeader, Modal (<dialog>), CreateNotebookDialog, RenameNotebookDialog, ConfirmDeleteDialog
    │       └── ToastStack.jsx   # Tumpukan notifikasi melayang (sukses/error) dengan auto-dismiss
    ├── features/                # Kode yang dikelompokkan berdasarkan domain fitur
    │   ├── dashboard/
    │   │   └── DashboardPage.jsx# Halaman daftar notebook: fetch API, pencarian, pengurutan, pagination, pin, buat, rename, & hapus
    │   ├── sources/
    │   │   └── SourcesPanel.jsx # Panel kiri workspace: drag & drop upload, daftar sumber, polling OCR, pratinjau dokumen, & rename dokumen
    │   ├── chat/
    │   │   ├── ChatPanel.jsx    # Panel tengah workspace: daftar pesan, status loading, kolom kirim, menu fitur, & pemutar flashcard
    │   │   └── ChatMessage.jsx  # Gelembung pesan user/AI, tag kutipan sumber [1], daftar pilihan bab, & auto-grow textarea
    │   ├── notes/
    │   │   └── NotesPanel.jsx   # Panel kanan workspace: daftar & editor catatan kaya teks, hook useNotes, auto-save, & sanitasi HTML
    │   └── profile/
    │       └── ProfilePages.jsx # Halaman lihat profil, ubah username, ubah password, & upload foto profil
    ├── hooks/                   # Logika state, efek samping, & siklus hidup data
    │   ├── session.js           # Pemulihan sesi setelah refresh (refreshToken) & penyimpanan halaman terakhir (sessionStorage)
    │   ├── useProfile.js        # Fetch profil (/user/me), normalisasi data, & validasi file avatar
    │   ├── useSources.js        # Fetch dokumen, pelacakan progres upload, rename/hapus, & polling status OCR
    │   └── useToasts.js         # Pengelolaan antrean notifikasi toast (notify & dismiss)
    ├── pages/                   # Perakit halaman tingkat atas
    │   ├── AuthPages.jsx        # LoginPage dan RegisterPage beserta validasi & pemanggilan API autentikasi
    │   └── WorkspacePage.jsx    # Koordinator ruang kerja 3 panel (Sumber, Chat AI, Catatan) & jembatan interaksi antar-panel
    └── utils/                   # Fungsi bantuan murni (tanpa state React / JSX)
        ├── apiErrors.js         # Penyederhanaan error API dan pemetaan error per field (fieldErrors)
        ├── files.js             # Ekstraksi ekstensi file
        └── validation.js        # Aturan validasi email, username, password, dan berkas unggahan
```

### Alur Data & Navigasi
* **Alur Satu Arah:** `App.jsx` memilih halaman $\rightarrow$ halaman menyusun fitur $\rightarrow$ fitur menggunakan *custom hook* & `api.js` $\rightarrow$ komponen UI menampilkan hasilnya.
* **Navigasi:** Dikendalikan melalui state `view` di `App.jsx` (`landing`, `login`, `register`, `dashboard`, `workspace`, `profile`, `edit-username`, `edit-password`) tanpa library router eksternal, dan disinkronkan ke `sessionStorage` (`sibernotelm_last_view`) agar posisi halaman serta notebook aktif tetap bertahan saat browser di-refresh.

---

## 4. Integrasi API & Kontrak Data

Seluruh permintaan jaringan dikelola secara terpusat melalui `src/api.js`.

### Alur Autentikasi & Refresh Otomatis
1. **Penyimpanan Token:** `accessToken` disimpan di memori state React (`App.jsx`), sedangkan `refreshToken` disimpan di `localStorage`.
2. **Pemulihan Sesi:** Saat halaman dibuka ulang, `hooks/session.js` menjalankan `restoreSession()` yang menukar `refreshToken` ke `POST /auth/refresh` dalam satu *promise* tunggal (*deduplicated request*) untuk mencegah *race condition*.
3. **Auto-Refresh saat `401`:** Wrapper HTTP di `api.js` mendeteksi respons `401 Unauthorized`, meminta `accessToken` baru secara otomatis, lalu mengulang permintaan awal tanpa memutus aktivitas pengguna.

### Pemetaan Fitur ke Endpoint

| Fitur | Endpoint | Bagian Respons yang Dipakai | Penanganan Error & Catatan |
| :--- | :--- | :--- | :--- |
| **Autentikasi** | `POST /auth/register`<br>`POST /auth/login`<br>`POST /auth/refresh`<br>`POST /auth/logout` | `accessToken`, `refreshToken` | Error validasi `400` dipetakan ke bawah tiap input melalui `mapFieldErrors()`. |
| **Profil Pengguna** | `GET /user/me`<br>`PATCH /user/me`<br>`PATCH /user/me/password`<br>`POST /user/me/avatar` | `data.user` (`username`, `email`, `avatarUrl`) | Avatar wajib format JPG/JPEG (`image/jpeg`) dengan ukuran maksimal **5 MB**. |
| **Dashboard Notebook** | `GET /notebooks`<br>`POST /notebooks`<br>`PATCH /notebooks/:id`<br>`DELETE /notebooks/:id` | `data.notebooks[]`, `data.pagination` | Pencarian (`search`), pengurutan (`sort`), dan `page`/`limit` diproses di server. |
| **Sumber Dokumen** | `GET /notebooks/:id/documents`<br>`POST /notebooks/:id/documents`<br>`GET /documents/:id/status`<br>`GET /documents/:id/pages/:page`<br>`PATCH /documents/:id`<br>`DELETE /documents/:id` | `data.documents[]`, `parseStatus`, `data.content`, `data.totalPages` | Upload memakai `XMLHttpRequest` untuk progres persentase. Dokumen `pending` di-*polling* tiap **2 detik**. |
| **Chat AI, Bab, & Flashcard** | `GET /notebooks/:id/chats`<br>`POST /notebooks/:id/chats`<br>`GET /notebooks/:id/chapters`<br>`GET /notebooks/:id/flashcards`<br>`POST /notebooks/:id/flashcards` | `messages[]`, `citations[]`, `chapters[]`, `flashcards[]` | Klik tag `[1]` membuka `DocumentPreview` di panel kiri pada halaman terkait. |
| **Catatan (Notes)** | `GET /notebooks/:id/notes`<br>`POST /notebooks/:id/notes`<br>`PATCH /notes/:id`<br>`DELETE /notes/:id` | `data.notes[]` (`_id`, `title`, `content`, `updatedAt`) | Mendukung *auto-save* saat mengetik dan pembersihan tag HTML berbahaya sebelum simpan. |

### Ketidaksesuaian Kontrak API yang Ditangani di Frontend
* **Field Total Pagination:** Dokumentasi awal API mencantumkan `totalNotebook`, sedangkan respons aktual backend mengembalikan `pagination.totalItems`. Frontend menormalisasi pembacaan ini di `DashboardPage.jsx`.
* **Inkosistensi Properti ID Dokumen:** Respons daftar dokumen memakai `_id`, sedangkan objek sitasi/bab memakai `id` atau `documentId`. Fungsi normalisasi di `useSources.js` menyeragamkan seluruh objek agar memakai properti `id`.
* **Fallback Pratinjau Dokumen:** Jika `GET /documents/:id/pages/:page` gagal memuat isi halaman (misalnya pada dokumen teks non-paginasi), `DocumentPreview` otomatis melakukan *fallback* ke `fetchDocumentContent()` untuk menampilkan potongan teks sitasi (`chunkContent`).

---

## 5. Fitur, Alur Pengguna, & Kondisi Layar

Alur pengguna utama: **Landing Page $\rightarrow$ Register / Login $\rightarrow$ Dashboard Notebook $\rightarrow$ Workspace 3 Panel (Sumber, Chat AI, Catatan)**.

### Kondisi Layar (UI States)

| Layar / Panel | Kondisi Loading | Kondisi Kosong (Empty) | Kondisi Error |
| :--- | :--- | :--- | :--- |
| **Dashboard** | Menampilkan indikator memuat daftar notebook. | Menampilkan pesan panduan membuat catatan baru. | Menampilkan pesan galat beserta opsi muat ulang. |
| **Panel Sumber** | Menampilkan *progress bar* persentase saat upload dan animasi *indeterminate* saat ekstraksi OCR. | Menampilkan tombol *"Tambah Sumber +"* dan area *drag-and-drop*. | Menampilkan pesan galat selama 5 detik (otomatis memperluas panel jika sedang menyusut). |
| **Panel Chat** | Menampilkan animasi gelombang (*skeleton loading*) saat menunggu jawaban AI. | Menampilkan tampilan awal ajakan memulai diskusi dengan sumber. | Menampilkan pesan galat dan mempertahankan teks pertanyaan user di kolom input. |
| **Panel Catatan** | Menampilkan status memuat daftar catatan. | Menampilkan tombol buat catatan baru. | Menampilkan notifikasi *Toast* merah jika penyimpanan otomatis gagal. |

### Aturan Validasi Sisi Klien (Known Limits)
* **Username:** Tidak boleh kosong, maksimal 16 karakter, hanya huruf, angka, underscore (`_`), dan strip (`-`).
* **Password:** Minimal 8 karakter, maksimal 16 karakter, tidak boleh sama dengan username.
* **Upload Sumber Dokumen:** 1 file per unggahan, ekstensi `.pdf`, `.pptx`, `.docx`, `.txt`, ukuran maksimal **20 MB**, dan menolak nama file duplikat dalam satu notebook.
* **Upload Foto Profil:** Format `.jpg` / `.jpeg` (`image/jpeg`), ukuran maksimal **5 MB**.

---

## 6. Komponen UI & Design System (`src/styles.css`)

### Design Tokens (`:root`)
Seluruh warna, tipografi, dan spasi dikendalikan melalui variabel CSS global pada `src/styles.css`:
* **Tipografi:** Font utama `'Plus Jakarta Sans', system-ui, -apple-system, sans-serif`.
* **Palet Warna Utama:**
  * Warna Latar & Permukaan: Putih bersih & abu-abu lembut untuk panel kerja tiga kolom.
  * Warna Aksen Utama: Biru SiberNoteLM (`#007FAD` dan variasinya untuk tombol primer, status aktif, dan badge sitasi).
  * Warna Status: Merah semantik (`#E53935`) untuk pesan galat/hapus dan hijau untuk notifikasi sukses (*Toast*).

### Katalog Komponen Reusable (`src/components/ui/`)
* **`Modal` (`shared.jsx`):** Pembungkus elemen `<dialog>` HTML5 dengan `showModal()`, menangani penutupan otomatis saat klik area *backdrop* luar maupun tombol `Escape` (kecuali saat proses simpan/hapus sedang berlangsung melalui prop `canClose={false}`).
* **`ConfirmDeleteDialog` (`shared.jsx`):** Dialog konfirmasi standar untuk penghapusan notebook, sumber dokumen, maupun catatan dengan penguncian tombol ganda saat *request* berjalan.
* **`ToastStack` (`ToastStack.jsx`):** Menampilkan antrean notifikasi melayang (`role="alert"` untuk error, `role="status"` untuk sukses) yang hilang otomatis setelah **5 detik**.
* **`Field`, `TextInput`, `PasswordInput`, `ErrorSummary` (`primitives.jsx`):** Komponen formulir terstandar yang otomatis menghubungkan label, status error ARIA, dan tombol tampil/sembunyikan kata sandi.

---

## 7. Architecture Decision Records (ADR)

### ADR-01: Memisahkan `NotesPanel.jsx` dan `useNotes` sebagai Modul Mandiri
* **Konteks:** Pada tahap awal pengembangan, logika catatan berada di dalam file monolitik `App.jsx` bersama panel sumber dan chat sehingga memicu *re-render* berlebih dan menyulitkan kolaborasi tim.
* **Pilihan:** Mengisolasi antarmuka daftar/editor catatan beserta hook `useNotes` ke dalam `src/features/notes/NotesPanel.jsx`.
* **Alasan:** Editor catatan memiliki siklus *auto-save* dan sanitasi HTML yang independen dari panel lain, sehingga pemisahan ini menjaga stabilitas dan kemudahan pemeliharaan kode.

### ADR-02: Pagination, Pencarian, dan Pengurutan di Sisi Server
* **Konteks:** Daftar notebook pengguna di dashboard akan terus bertambah seiring waktu pemakaian.
* **Pilihan:** Meneruskan parameter `page`, `limit`, `search`, dan `sort` ke endpoint `GET /notebooks` daripada mengunduh semua data sekaligus.
* **Alasan:** Menekan konsumsi memori browser dan menjaga waktu muat dashboard tetap cepat meskipun pengguna memiliki puluhan hingga ratusan notebook.

### ADR-03: Penggunaan Elemen `<dialog>` Bawaan Browser untuk Modal
* **Konteks:** Aplikasi membutuhkan berbagai popup modal (buat notebook, ganti nama, konfirmasi hapus, pemutar flashcard) tanpa menambah ukuran bundel aplikasi.
* **Pilihan:** Menggunakan elemen HTML5 `<dialog>` dengan metode `.showModal()` di `components/ui/shared.jsx`.
* **Alasan:** Mendapatkan dukungan aksesibilitas bawaan peramban (*focus management*, `::backdrop`, dan dukungan tombol `Escape`) tanpa dependensi pustaka pihak ketiga.

### ADR-04: Sanitasi HTML Sebelum Penyimpanan Catatan
* **Konteks:** Editor catatan menyimpan konten berformat kaya teks (*rich text* HTML) ke backend dan merendernya kembali saat catatan dibuka.
* **Pilihan:** Membersihkan tag dan atribut berbahaya dari string HTML catatan di `NotesPanel.jsx` sebelum dikirim ke endpoint `POST/PATCH /notes`.
* **Alasan:** Mencegah kerentanan *Stored Cross-Site Scripting* (XSS) apabila pengguna menyalin (*copy-paste*) teks yang mengandung skrip dari sumber eksternal.

---

## 8. Keamanan, Aksesibilitas, & Performa

* **Keamanan (Security):**
  * `accessToken` disimpan di memori state React (tidak terekspos permanen di penyimpanan disk browser) dan diperbarui otomatis melalui `refreshToken`.
  * Konten respons AI dirender menggunakan `react-markdown` tanpa mengaktifkan HTML mentah, sedangkan konten catatan disanitasi sebelum disimpan.
  * Validasi ukuran dan ekstensi file diterapkan di sisi klien sebelum unggahan dikirim ke jaringan.
* **Aksesibilitas (A11y):**
  * Seluruh kolom input terhubung dengan `<label htmlFor>`, dilengkapi `aria-invalid`, `aria-describedby`, dan `role="alert"` saat terjadi kesalahan validasi.
  * Tombol ikon menggunakan `aria-label` deskriptif, dropdown memakai `aria-expanded` dan `role="menu"`, serta item daftar dokumen dapat dioperasikan dengan keyboard (`Enter` / `Space`).
* **Performa:**
  * *Polling* status ekstraksi OCR di `useSources.js` hanya aktif ketika terdapat dokumen berstatus `pending` dan berhenti otomatis saat selesai atau komponen ditutup.
  * `DocumentPreview` menerapkan pemuatan halaman bertahap (*infinite scroll* saat jarak gulir `< 120px` dari bawah) sehingga dokumen berhalaman banyak tidak membebani rendering awal.

---

## 9. Masalah yang Diketahui (Known Issues) & Rencana Lanjutan

1. **Pratinjau Dokumen Berbasis Teks Hasil Ekstraksi:** `DocumentPreview` saat ini menampilkan hasil ekstraksi teks per halaman/slide dari backend, belum menampilkan render visual PDF asli (*PDF canvas/viewer*).
2. **Penyimpanan `refreshToken` di `localStorage`:** Saat ini `refreshToken` disimpan di `localStorage` untuk kemudahan integrasi lintas-origin; pada pengembangan lanjutan disarankan memindahkannya ke cookie `HttpOnly; Secure; SameSite=Strict` dari sisi backend.
3. **Otomatisasi Pengujian E2E:** Dependensi `playwright` (`1.59.1`) sudah terpasang di `package.json`, namun skrip pengujian otomatis end-to-end penuh belum diintegrasikan ke pipeline CI/CD dan masih mengandalkan pengujian manual terstruktur (*black-box QA* dan *User Acceptance Testing*).

---

## 10. Panduan Deployment (Docker / Nginx), Rollback, & Changelog

### A. Deployment Menggunakan Docker (Direkomendasikan — Sesuai `Dockerfile` & `nginx.conf`)
Repositori sudah dilengkapi `Dockerfile` (*multi-stage build* Node 20 Alpine $\rightarrow$ Nginx Alpine) dan `nginx.conf` yang menangani *routing* SPA (`try_files $uri $uri/ /index.html;`) serta *reverse proxy* `/api/` ke container backend (`http://backend:5000/`):

1. **Build image Docker production:**
   ```bash
   docker build --build-arg VITE_API_BASE_URL=/api -t sibernotelm-frontend:1.0.0 .
   ```
2. **Jalankan container:**
   ```bash
   docker run -d --name sibernotelm-fe -p 80:80 --restart unless-stopped sibernotelm-frontend:1.0.0
   ```
   *(Flag `--restart unless-stopped` memastikan layanan frontend otomatis hidup kembali apabila server atau laptop di-restart).*

### B. Deployment Statis Manual (Non-Docker)
1. Atur `VITE_API_BASE_URL` pada environment build ke URL HTTPS backend production.
2. Jalankan `npm ci && npm run build`.
3. Unggah isi folder `dist/` ke web server (Nginx/Vercel/Netlify) dengan aturan *fallback* seluruh rute ke `index.html`.

### C. Prosedur Rollback (Jika Rilis `1.0.0` Bermasalah)
* **Otoritas Keputusan:** Project Manager (PM) bersama Lead Frontend.
* **Notifikasi Pengguna:** Pengumuman pemeliharaan disampaikan melalui grup koordinasi pengguna/kelas.
* **Langkah Teknis:**
  1. Checkout tag versi stabil sebelumnya (`v0.4.0`):
     ```bash
     git fetch --tags
     git checkout v0.4.0
     ```
  2. Jika menggunakan Docker, build ulang dan ganti container aktif:
     ```bash
     docker build --build-arg VITE_API_BASE_URL=/api -t sibernotelm-frontend:0.4.0 .
     docker stop sibernotelm-fe && docker rm sibernotelm-fe
     docker run -d --name sibernotelm-fe -p 80:80 --restart unless-stopped sibernotelm-frontend:0.4.0
     ```
  3. **Dampak Basis Data:** Tidak ada perubahan skema database dari sisi frontend; seluruh data notebook, chat, sumber, dan catatan pengguna tetap aman di server backend.

### D. Changelog

* **`1.0.0` (Rilis Production / Serah Terima)**
  * Refactor penuh ke arsitektur modular (`components/ui`, `features`, `hooks`, `pages`, `utils`).
  * Penambahan fitur *Flashcard* (buat & putar kartu belajar dari sumber) dan pembelajaran terstruktur per bab.
  * Halaman manajemen profil lengkap (lihat profil, ubah username, ubah password, dan upload avatar JPG).
  * Penambahan konfigurasi kontainerisasi production (`Dockerfile` multi-stage & `nginx.conf`).
* **`0.4.0`**
  * Implementasi ruang kerja tiga panel (*Sumber*, *Chat AI*, *Catatan*) dengan sitasi interaktif `[1]` dan editor catatan *auto-save*.
* **`0.3.0`**
  * Fitur unggah sumber dokumen (`PDF`, `PPTX`, `DOCX`, `TXT`) dengan *drag-and-drop*, *polling* status ekstraksi OCR, dan pratinjau halaman.
* **`0.2.0`**
  * Halaman Dashboard Notebook dengan pencarian, pengurutan, *pagination* server-side, *pin*, buat, ganti nama, dan hapus catatan.
* **`0.1.0`**
  * Rilis awal: Landing Page, Register, Login, Logout, dan pemulihan sesi otomatis via `refreshToken`.