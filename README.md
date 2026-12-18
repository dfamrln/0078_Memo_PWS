# 0078_Memo_PWS — REST API Aplikasi Memo

Final Project **Pengembangan Web Service**. Backend REST API untuk aplikasi catatan **Memo** (catatan teks dan checklist, label, pengingat, template, dan kunci catatan dengan PIN).
Dibangun dengan **Node.js + Express.js + Sequelize** dan **PostgreSQL di Supabase**, di-deploy ke **Vercel**, dengan dokumentasi **Swagger/OpenAPI**.
Seluruh spesifikasi mengacu pada **SRS Memo v1.2**.

| | |
| :--- | :--- |
| Deployment (Vercel) | `https://<nama-project>.vercel.app` *(isi setelah deploy)* |
| Swagger UI | `https://<nama-project>.vercel.app/api-docs` |
| OpenAPI JSON | `https://<nama-project>.vercel.app/openapi.json` |
| ERD (Google Docs) | *(isi link)* |
| Use Case Diagram (Google Docs) | *(isi link)* |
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
| Swagger / OpenAPI | `/api-docs` dan `/openapi.json`, 32 operasi, skema request/response, Bearer token |
| Deployment | Vercel + Supabase |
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

## Basis Data

```mermaid
erDiagram
    users ||--o{ catatan : memiliki
    users ||--o{ label : memiliki
    users ||--o{ template_catatan : memiliki
    users ||--o{ refresh_tokens : memiliki
    catatan ||--o{ checklist_item : berisi
    catatan ||--o{ pengingat : memiliki
    catatan ||--o{ catatan_label : ""
    label ||--o{ catatan_label : ""
    users {
        int id PK
        varchar nama
        varchar email UK
        text password_hash
        text pin_hash
        varchar role
    }
    catatan {
        int id PK
        int user_id FK
        varchar judul
        text isi
        varchar tipe
        boolean is_pinned
        boolean is_archived
        boolean is_locked
        timestamp deleted_at
    }
    label {
        int id PK
        int user_id FK
        varchar nama
        varchar warna
    }
    catatan_label {
        int catatan_id PK
        int label_id PK
    }
    checklist_item {
        int id PK
        int catatan_id FK
        varchar teks
        boolean is_checked
        int urutan
    }
    pengingat {
        int id PK
        int catatan_id FK
        timestamptz waktu_pengingat
        varchar keterangan
        boolean is_active
    }
    template_catatan {
        int id PK
        int user_id FK
        varchar nama_template
        varchar judul_default
        text isi_default
    }
    refresh_tokens {
        int id PK
        int user_id FK
        text token_hash
        timestamp expires_at
    }
```

Semua foreign key `ON DELETE CASCADE`. RLS Supabase diaktifkan tanpa policy agar tabel tidak bisa dibaca lewat API publik Supabase.

## Daftar Endpoint

Prefix `/api`. Semua endpoint selain `health`, `register`, `login`, dan `refresh` wajib header `Authorization: Bearer <accessToken>`.
Data milik pengguna lain dijawab **404**. Catatan terkunci dibuka dengan header `X-Unlock-Token` dari `POST /api/pin/verify`.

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
| POST | `/pin/verify` | Verifikasi PIN, dapat unlock token 5 menit |
| POST | `/pin/reset` | Reset PIN dengan password akun |
| GET / POST | `/template` | Daftar (`search`) dan buat template |
| GET / PUT / DELETE | `/template/:id` | Detail, ubah, hapus template |

Detail request, response, dan kode status ada di Swagger UI (`/api-docs`).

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
4. Buka `http://localhost:3000/api-docs`. Dari emulator Android, alamat laptop adalah `http://10.0.2.2:3000/`.

## Pengujian

```bash
npm test
```

* `tests/swagger.test.js`: tanpa database. Mengecek Swagger UI, kesesuaian 32 operasi OpenAPI dengan router, referensi schema, 401 tanpa token, 403 role lain, dan 404.
* `tests/api.test.js`: tes integrasi semua fitur. Hanya berjalan jika `TEST_DATABASE_URL` diisi. **Pakai database kosong khusus tes**, karena tabelnya dihapus dan dibuat ulang.
  ```bash
  TEST_DATABASE_URL=postgresql://postgres:pass@localhost:5432/memo_test DB_SSL=false npm test
  ```

### Mencoba lewat Swagger UI

1. `POST /auth/register`, lalu `POST /auth/login`. Salin `accessToken`.
2. Klik **Authorize**, tempel token di `bearerAuth` (tanpa awalan `Bearer`).
3. Untuk catatan terkunci: `POST /pin`, `POST /pin/verify`, lalu tempel `unlockToken` di `unlockToken` pada **Authorize**.

## Deployment Vercel + Supabase

1. Vercel → **Storage** → **Create Database** → **Supabase**, region Singapore.
2. Buat tabel: jalankan `database/schema.sql` di Supabase SQL Editor, atau `npm run db:init` dengan `DATABASE_URL` mengarah ke database itu.
3. Vercel → **Add New → Project** → import repo ini. Framework Preset **Express**, Root Directory kosong.
4. Environment Variables: `POSTGRES_URL` (atau `DATABASE_URL`), `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`.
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
* Persiapan deployment Vercel + Supabase.
