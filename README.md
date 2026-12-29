# 0078_Memo_PWS — REST API Aplikasi Memo

Final Project **Pengembangan Web Service**. Backend REST API untuk aplikasi catatan **Memo** (catatan teks dan checklist, label, pengingat, template, dan kunci catatan dengan PIN).
Dibangun dengan **Node.js + Express.js + Sequelize** dan **PostgreSQL di Supabase**, di-deploy ke **Vercel**, dengan dokumentasi **Swagger/OpenAPI**.
Seluruh spesifikasi mengacu pada **SRS Memo v1.2**.

| | |
| :--- | :--- |
| Deployment (Vercel) | https://0078-memo-pws.vercel.app |
| Swagger UI | https://0078-memo-pws.vercel.app/api-docs |
| OpenAPI JSON | https://0078-memo-pws.vercel.app/openapi.json |
| Asisten Memo (chatbot) | https://0078-memo-pws.vercel.app/chat |
| ERD (Google Docs) | https://docs.google.com/document/d/19SfhMqpog2W4hlwZkotoZqA_lX7ZhL_qkVpAWhCVSwo/edit?usp=sharing |
| Use Case Diagram (Google Docs) | https://docs.google.com/document/d/1WHNzLnJ4y5OCx_pvcH_DOnHcTnjG0ZrV-eSTFP8Q7Zo/edit?usp=sharing |
| Aplikasi Android | [`0078_memo`](https://github.com/dfamrln/0078_memo) |

Repo ini adalah lanjutan dari [`0078_API_memo`](https://github.com/dfamrln/0078_API_memo). **Kontrak endpoint tidak diubah** (URL, nama field, format respons, kode status), sehingga aplikasi Android bisa diarahkan ke backend ini tanpa perubahan. Kesamaan respons dicek dengan menjalankan backend lama dan baru pada skenario yang sama (88 request).

## Pemenuhan Ketentuan Final Project

| Ketentuan | Implementasi |
| :--- | :--- |
| Authentication | Register, login, **JWT access token** (15 menit), **refresh token** (7 hari, disimpan sebagai hash SHA-256), logout, `me` |
| Authorization | Middleware `authorize('user')` di `src/middleware/role.js`; role dibaca dari token, tidak pernah dari klien |
| Minimal 4 entitas berelasi | `users`, `catatan`, `label`, `checklist_item`, `pengingat`, `template_catatan` (+ `refresh_tokens`; `catatan_label` adalah tabel penghubung) |
| Minimal 5 fitur CRUDS | Catatan, Label, Checklist, Pengingat, Template (semuanya punya `?search=`) + PIN |
| REST API JSON | Respons seragam `{ success, message, data }` |
| Node.js, Express, PostgreSQL, Sequelize | 8 model Sequelize dengan relasi `hasMany`, `belongsTo`, `belongsToMany` di `src/models` |
| Keamanan | bcrypt (password dan PIN), JWT, `helmet`, rate limit login dan PIN, query berparameter |
| Validasi dan error handling | Validasi per isian (400), 401, 403, 404, 409, 429, 500, error handler terpusat |
| Swagger / OpenAPI | `/api-docs` dan `/openapi.json`, 33 operasi, skema request/response, Bearer token |
| Deployment | Vercel + Supabase |
| Chatbot (nilai tambah) | Asisten Memo di `/chat`: menjawab pertanyaan berdasarkan catatan user lewat `POST /api/chat` (OpenRouter, streaming) |
| Environment variable | `.env.example`, kredensial tidak di-commit |

## Teknologi

Node.js, Express.js 5, Sequelize 6, PostgreSQL (Supabase), jsonwebtoken, bcrypt, helmet, express-rate-limit, cors, Swagger UI.

## Struktur Folder

```
├── database/schema.sql     # skema 8 tabel (sama dengan aplikasi Android)
├── scripts/initDb.js       # npm run db:init: membuat tabel di database baru
├── src/
│   ├── app.js              # konfigurasi Express dan daftar route (entry Vercel)
│   ├── server.js           # menjalankan server lokal
│   ├── config/db.js        # koneksi Sequelize ke Supabase (SSL)
│   ├── models/             # model Sequelize dan relasinya
│   ├── controllers/        # logika tiap fitur
│   ├── routes/             # definisi endpoint
│   ├── middleware/         # auth (JWT), role, rate limit, error handler
│   ├── docs/               # OpenAPI dan Swagger UI
│   └── utils/              # format respons, validasi, token
└── tests/                  # tes Swagger dan tes integrasi
```

## Use Case Diagram

![Use Case Diagram](docs/use-case.png)

## Basis Data

![ERD](docs/erd.png)

Semua foreign key `ON DELETE CASCADE`. RLS Supabase diaktifkan tanpa policy agar tabel tidak bisa dibaca lewat API publik Supabase.

## Daftar Endpoint

Prefix `/api`. Semua endpoint selain `health`, `register`, `login`, dan `refresh` wajib header `Authorization: Bearer <accessToken>`.
Data milik pengguna lain dijawab **404**. Catatan terkunci dibuka dengan header `X-Unlock-Token` dari `POST /api/pin/verify`; token hanya berlaku untuk catatan yang diverifikasi.

| Metode | Endpoint | Fungsi |
| :--- | :--- | :--- |
| GET | `/health` | Cek koneksi database |
| POST | `/auth/register` | Daftar akun |
| POST | `/auth/login` | Login, dapat access + refresh token |
| POST | `/auth/refresh` | Tukar refresh token dengan access token baru |
| POST | `/auth/logout` | Cabut refresh token |
| GET | `/auth/me` | Data akun yang login |
| GET / POST | `/catatan` | Daftar (`search`, `label`, `status`) dan buat catatan |
| GET / PUT / DELETE | `/catatan/:id` | Detail, ubah, hapus permanen (dari Sampah) |
| PATCH | `/catatan/:id/status` | Sematkan, arsip, kunci, sampah, pulihkan |
| GET / POST | `/catatan/:id/checklist` | Daftar (`search`) dan tambah item checklist |
| PUT / DELETE | `/checklist/:id` | Ubah dan hapus item checklist |
| GET / POST | `/label` | Daftar (`search`) dan buat label |
| PUT / DELETE | `/label/:id` | Ubah dan hapus label |
| GET / POST | `/pengingat` | Daftar (`search`) dan buat pengingat |
| PUT / DELETE | `/pengingat/:id` | Ubah dan hapus pengingat |
| POST | `/pin` | Buat atau ubah PIN |
| POST | `/pin/verify` | Verifikasi PIN untuk satu catatan (`catatan_id` wajib), dapat unlock token 5 menit |
| POST | `/pin/reset` | Reset PIN dengan password akun |
| GET / POST | `/template` | Daftar (`search`) dan buat template |
| GET / PUT / DELETE | `/template/:id` | Detail, ubah, hapus template |
| POST | `/chat` | Tanya Asisten Memo tentang catatan sendiri (Server-Sent Events) |

Detail request, response, dan kode status ada di Swagger UI (`/api-docs`), 33 operasi.

## Asisten Memo (Chatbot)

Halaman `/chat` adalah chatbot yang menjawab pertanyaan tentang catatan milik user yang login, misalnya "Pengingat apa yang paling dekat?" atau "Item checklist apa yang belum selesai?".

* **Backend:** `POST /api/chat` mengambil catatan user lewat Sequelize (catatan aktif dan arsip, label, checklist, pengingat aktif), menyusunnya menjadi konteks, lalu meneruskan pertanyaan ke OpenRouter dan mengirim jawabannya secara streaming (Server-Sent Events), seperti pada Pertemuan 10.
* **Keamanan:** wajib login dan role `user`; isi catatan terkunci tidak pernah dikirim ke AI (hanya judulnya); catatan user lain tidak ikut; asisten hanya membaca dan tidak mengubah data; pertanyaan di luar catatan dan aplikasi Memo diarahkan untuk ditolak lewat system prompt; dibatasi 10 pesan per menit; API key hanya ada di server.
* **Tampilan:** `public/chat.html`, `chat.css`, `chat.js`. Login dengan akun Memo, daftar catatan yang dibaca asisten di samping, dan jawaban muncul bertahap.
* **Konfigurasi:** isi `OPENROUTER_API_KEY` di `.env` (lokal) dan di Environment Variables Vercel. Tanpa key, endpoint menjawab 503.

## Menjalankan di Lokal

1. Salin `.env.example` menjadi `.env`, lalu isi `DATABASE_URL` dan dua secret JWT. File `.env` tidak boleh di-commit.
2. Install dan buat tabel:
   ```bash
   npm install
   npm run db:init        # atau jalankan database/schema.sql di Supabase SQL Editor
   ```
3. Jalankan server:
   ```bash
   npm run dev            # atau: npm start
   ```
4. Buka `http://localhost:3000/api-docs` untuk Swagger dan `http://localhost:3000/chat` untuk Asisten Memo. Dari emulator Android, alamat laptop adalah `http://10.0.2.2:3000/`.

## Pengujian

```bash
npm test
```

* `tests/chat.test.js`: chatbot dengan OpenRouter tiruan (tanpa memakai kuota AI): validasi, 401, 503, isi konteks, catatan terkunci tidak bocor, streaming, dan 502.
* `tests/swagger.test.js`: tanpa database. Mengecek Swagger UI, halaman chat, kesesuaian 33 operasi OpenAPI dengan router, referensi schema, 401 tanpa token, 403 role lain, dan 404.
* `tests/api.test.js`: tes integrasi semua fitur. Hanya berjalan jika `TEST_DATABASE_URL` diisi. **Pakai database kosong khusus tes**, karena tabelnya dihapus dan dibuat ulang.
  ```bash
  TEST_DATABASE_URL=postgresql://postgres:pass@localhost:5432/memo_test DB_SSL=false npm test
  ```

### Mencoba lewat Swagger UI

1. `POST /auth/register`, lalu `POST /auth/login`. Salin `accessToken`.
2. Klik **Authorize**, tempel token di `bearerAuth` (tanpa awalan `Bearer`).
3. Untuk catatan terkunci: `POST /pin`, lalu `POST /pin/verify` dengan `pin` dan `catatan_id`, lalu tempel `unlockToken` di `unlockToken` pada **Authorize**. Token hanya membuka catatan itu.

## Deployment Vercel + Supabase

1. Vercel → **Storage** → **Create Database** → **Supabase**, region Singapore.
2. Buat tabel: jalankan `database/schema.sql` di Supabase SQL Editor, atau `npm run db:init` dengan `DATABASE_URL` mengarah ke database itu.
3. Vercel → **Add New → Project** → import repo ini. Framework Preset **Express**, Root Directory kosong.
4. Environment Variables: `POSTGRES_URL` (atau `DATABASE_URL`), `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, dan `OPENROUTER_API_KEY` untuk chatbot.
5. **Deploy**, lalu buka `/api/health` dan `/api-docs`.

Entry point Vercel adalah `src/app.js` yang meng-export app Express.

## Progress Mingguan

### Minggu 3 (26 November – 2 Desember 2026)
* Inisialisasi project Express.js, `.gitignore`, koneksi Supabase PostgreSQL, endpoint `/api/health`.

### Minggu 4 – 5 (3 – 16 Desember 2026) *(Gabungan Minggu 4 & 5)*
* Struktur folder (routes, controllers, middleware, utils) dan format respons seragam.
* Autentikasi: register, login, refresh token, logout, me, middleware JWT (REQ-AUTH, REQ-OTO).
* CRUDS catatan: daftar, detail, buat, ubah, status (pin, arsip, kunci, sampah, pulihkan), hapus permanen, pencarian (REQ-CAT).
* CRUDS label: daftar dengan jumlah catatan, buat, ubah, hapus, pencarian, filter catatan per label (REQ-LBL).

### Minggu 6 (17 – 23 Desember 2026)
* Repo Web Service `0078_Memo_PWS` dibuat dari `0078_API_memo`.
* Akses data dipindahkan ke **Sequelize**: 8 model dan relasinya, transaksi, tanpa mengubah kontrak endpoint.
* CRUDS checklist (REQ-CHK), pengingat (REQ-REM), template (REQ-TPL), dan PIN: buat, ubah, verifikasi, reset (REQ-LOCK).
* Middleware role, `helmet`, rate limit login dan PIN.
* Dokumentasi Swagger/OpenAPI di `/api-docs`.
* Tes otomatis dan skrip `npm run db:init`.
* Deployment Vercel + Supabase (region Singapore), dokumentasi ERD dan Use Case.
* Menyesuaikan dengan Spesifikasi API v2: verifikasi PIN per catatan (`catatan_id`), `jumlah_item` dan `item_selesai` di daftar catatan, `lampiran` hanya berubah jika dikirim, respons checklist dan PIN disamakan dengan backend aplikasi Android, koneksi database dengan keep-alive dan coba ulang.
* Asisten Memo (chatbot): `POST /api/chat` dengan konteks catatan user, streaming dari OpenRouter, dan halaman `/chat`.

### Minggu 7 (24 – 30 Desember 2026)
* Memperbaiki petunjuk Asisten Memo untuk item checklist: mencentang lewat `PUT /checklist/{id}`, bukan `PUT /catatan/{id}`.
* Menyesuaikan Use Case Diagram dengan Web Service: menambah Asisten Memo dan reset PIN, menghapus lampiran foto, ekspor, dan impor yang hanya ada di aplikasi Android.
* Membatasi topik Asisten Memo pada catatan user dan cara memakai Memo, dengan jawaban penolakan yang seragam.
