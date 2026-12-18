-- =====================================================================
-- Memo: skema basis data PostgreSQL (Supabase)
-- Cara pakai: buka Supabase > SQL Editor > New query > tempel isi file ini > Run.
-- Skema ini sesuai dengan Kamus Data pada SRS v1.2 (Lampiran B.4).
-- =====================================================================

-- 1. users ------------------------------------------------------------
CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    nama          VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT         NOT NULL,
    pin_hash      TEXT,
    role          VARCHAR(10)  NOT NULL DEFAULT 'user' CHECK (role IN ('user')),
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. catatan ----------------------------------------------------------
CREATE TABLE catatan (
    id          SERIAL PRIMARY KEY,
    user_id     INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    judul       VARCHAR(100) NOT NULL,
    isi         TEXT,
    tipe        VARCHAR(10)  NOT NULL DEFAULT 'teks' CHECK (tipe IN ('teks', 'checklist')),
    warna       VARCHAR(7)   NOT NULL DEFAULT '#FFFFFF',
    is_pinned   BOOLEAN      NOT NULL DEFAULT FALSE,
    is_archived BOOLEAN      NOT NULL DEFAULT FALSE,
    is_locked   BOOLEAN      NOT NULL DEFAULT FALSE,
    lampiran    VARCHAR(255),
    deleted_at  TIMESTAMP,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. label ------------------------------------------------------------
CREATE TABLE label (
    id      SERIAL PRIMARY KEY,
    user_id INT         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nama    VARCHAR(30) NOT NULL,
    warna   VARCHAR(7)  NOT NULL DEFAULT '#9E9E9E',
    UNIQUE (user_id, nama)
);

-- 4. catatan_label (penghubung banyak ke banyak) -----------------------
CREATE TABLE catatan_label (
    catatan_id INT NOT NULL REFERENCES catatan(id) ON DELETE CASCADE,
    label_id   INT NOT NULL REFERENCES label(id)   ON DELETE CASCADE,
    PRIMARY KEY (catatan_id, label_id)
);

-- 5. checklist_item ---------------------------------------------------
CREATE TABLE checklist_item (
    id         SERIAL PRIMARY KEY,
    catatan_id INT          NOT NULL REFERENCES catatan(id) ON DELETE CASCADE,
    teks       VARCHAR(200) NOT NULL,
    is_checked BOOLEAN      NOT NULL DEFAULT FALSE,
    urutan     INT          NOT NULL DEFAULT 0
);

-- 6. pengingat --------------------------------------------------------
CREATE TABLE pengingat (
    id              SERIAL PRIMARY KEY,
    catatan_id      INT          NOT NULL REFERENCES catatan(id) ON DELETE CASCADE,
    waktu_pengingat TIMESTAMPTZ  NOT NULL,
    keterangan      VARCHAR(100),
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE
);

-- 7. template_catatan -------------------------------------------------
CREATE TABLE template_catatan (
    id            SERIAL PRIMARY KEY,
    user_id       INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nama_template VARCHAR(50)  NOT NULL,
    judul_default VARCHAR(100),
    isi_default   TEXT,
    warna         VARCHAR(7)   NOT NULL DEFAULT '#FFFFFF',
    UNIQUE (user_id, nama_template)
);

-- 8. refresh_tokens ---------------------------------------------------
CREATE TABLE refresh_tokens (
    id         SERIAL PRIMARY KEY,
    user_id    INT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT      NOT NULL,
    expires_at TIMESTAMP NOT NULL
);

-- Indeks untuk mempercepat daftar dan pencarian ------------------------
CREATE INDEX idx_catatan_user        ON catatan (user_id, deleted_at);
CREATE INDEX idx_label_user          ON label (user_id);
CREATE INDEX idx_checklist_catatan   ON checklist_item (catatan_id);
CREATE INDEX idx_pengingat_catatan   ON pengingat (catatan_id);
CREATE INDEX idx_pengingat_waktu     ON pengingat (waktu_pengingat);
CREATE INDEX idx_template_user       ON template_catatan (user_id);
CREATE INDEX idx_refresh_user        ON refresh_tokens (user_id);

-- Keamanan Supabase ----------------------------------------------------
-- Supabase otomatis membuka tabel di schema public lewat API publiknya.
-- Memo hanya mengakses data lewat backend Express (koneksi Postgres langsung),
-- sehingga RLS diaktifkan tanpa policy agar API publik Supabase tidak bisa
-- membaca tabel. Koneksi backend memakai role postgres yang melewati RLS.
ALTER TABLE users            ENABLE ROW LEVEL SECURITY;
ALTER TABLE catatan          ENABLE ROW LEVEL SECURITY;
ALTER TABLE label            ENABLE ROW LEVEL SECURITY;
ALTER TABLE catatan_label    ENABLE ROW LEVEL SECURITY;
ALTER TABLE checklist_item   ENABLE ROW LEVEL SECURITY;
ALTER TABLE pengingat        ENABLE ROW LEVEL SECURITY;
ALTER TABLE template_catatan ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens   ENABLE ROW LEVEL SECURITY;