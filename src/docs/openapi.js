// Dokumen OpenAPI 3.0.3 untuk seluruh endpoint Memo API.
// Disusun sebagai objek JS agar skema respons seragam ({ success, message, data }) tidak ditulis berulang.

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const arrayOf = (schema) => ({ type: 'array', items: schema });

// Respons sukses: amplop seragam dengan isi data tertentu
function success(description, data, example) {
  const schema = {
    allOf: [ref('Envelope'), { type: 'object', properties: { data: data || { nullable: true, example: null } } }],
  };
  return { description, content: { 'application/json': example ? { schema, example } : { schema } } };
}

const errors = {
  400: { description: 'Validasi gagal atau aksi tidak diizinkan', content: { 'application/json': { schema: ref('ValidationError') } } },
  401: { description: 'Belum login atau token tidak valid', content: { 'application/json': { schema: ref('ErrorResponse'), example: { success: false, message: 'Silakan login terlebih dahulu', data: null } } } },
  403: { description: 'Role tidak memiliki akses', content: { 'application/json': { schema: ref('ErrorResponse'), example: { success: false, message: 'Anda tidak memiliki akses ke fitur ini', data: null } } } },
  404: { description: 'Data tidak ada atau milik pengguna lain', content: { 'application/json': { schema: ref('ErrorResponse') } } },
  409: { description: 'Data sudah ada', content: { 'application/json': { schema: ref('ValidationError') } } },
  429: { description: 'Terlalu banyak percobaan', content: { 'application/json': { schema: ref('ErrorResponse') } } },
  500: { description: 'Kesalahan server', content: { 'application/json': { schema: ref('ErrorResponse'), example: { success: false, message: 'Terjadi kesalahan pada server', data: null } } } },
};
const err = (...codes) => Object.fromEntries(codes.map((c) => [String(c), errors[c]]));

const body = (schema, example) => ({
  required: true,
  content: { 'application/json': example ? { schema, example } : { schema } },
});

const idParam = (name, description) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'integer', minimum: 1 },
});
const searchParam = (description) => ({ name: 'search', in: 'query', required: false, description, schema: { type: 'string' } });

const BEARER = [{ bearerAuth: [] }];
// Endpoint yang bisa membuka catatan terkunci menerima X-Unlock-Token (opsional)
const BEARER_UNLOCK = [{ bearerAuth: [], unlockToken: [] }, { bearerAuth: [] }];
const USER_ERRORS = [401, 403, 500];

const ts = { type: 'string', format: 'date-time' };
const hex = (example) => ({ type: 'string', pattern: '^#[0-9A-Fa-f]{6}$', example });

const schemas = {
  Envelope: {
    type: 'object',
    required: ['success', 'message', 'data'],
    properties: {
      success: { type: 'boolean', example: true },
      message: { type: 'string', example: 'Berhasil' },
      data: { nullable: true },
    },
  },
  ErrorResponse: {
    type: 'object',
    properties: {
      success: { type: 'boolean', example: false },
      message: { type: 'string', example: 'Catatan tidak ditemukan' },
      data: { nullable: true, example: null },
    },
  },
  ValidationError: {
    type: 'object',
    properties: {
      success: { type: 'boolean', example: false },
      message: { type: 'string', example: 'Data tidak valid' },
      data: {
        type: 'object',
        nullable: true,
        description: 'Pesan per isian; null jika kesalahan tidak terkait isian tertentu',
        additionalProperties: { type: 'string' },
        example: { judul: 'Judul wajib diisi' },
      },
    },
  },
  RegisterRequest: {
    type: 'object',
    required: ['nama', 'email', 'password'],
    properties: {
      nama: { type: 'string', maxLength: 100, example: 'Daffa' },
      email: { type: 'string', format: 'email', maxLength: 150, example: 'daffa@mail.com' },
      password: { type: 'string', format: 'password', minLength: 8, example: 'rahasia123' },
    },
  },
  LoginRequest: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email', example: 'daffa@mail.com' },
      password: { type: 'string', format: 'password', example: 'rahasia123' },
    },
  },
  RefreshRequest: {
    type: 'object',
    required: ['refreshToken'],
    properties: { refreshToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' } },
  },
  LogoutRequest: {
    type: 'object',
    properties: { refreshToken: { type: 'string', description: 'Refresh token yang dicabut', example: 'eyJhbGciOiJIUzI1NiIs...' } },
  },
  User: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      nama: { type: 'string', example: 'Daffa' },
      email: { type: 'string', example: 'daffa@mail.com' },
      role: { type: 'string', enum: ['user'], example: 'user' },
      created_at: ts,
    },
  },
  Me: {
    allOf: [ref('User'), { type: 'object', properties: { hasPin: { type: 'boolean', example: false } } }],
  },
  LoginData: {
    type: 'object',
    properties: {
      accessToken: { type: 'string', description: 'JWT 15 menit, payload { sub, role }' },
      refreshToken: { type: 'string', description: 'JWT 7 hari, payload { sub, jti }' },
      user: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          nama: { type: 'string', example: 'Daffa' },
          email: { type: 'string', example: 'daffa@mail.com' },
          role: { type: 'string', example: 'user' },
          hasPin: { type: 'boolean', example: false },
        },
      },
    },
  },
  LabelRingkas: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 2 },
      nama: { type: 'string', example: 'Belanja' },
      warna: hex('#9E9E9E'),
    },
  },
  Label: {
    allOf: [ref('LabelRingkas'), { type: 'object', properties: { jumlah_catatan: { type: 'integer', example: 3 } } }],
  },
  LabelInput: {
    type: 'object',
    required: ['nama'],
    properties: { nama: { type: 'string', maxLength: 30, example: 'Kuliah' }, warna: hex('#2196F3') },
  },
  CatatanListItem: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 3 },
      judul: { type: 'string', example: 'Belanja' },
      cuplikan: { type: 'string', nullable: true, description: '200 karakter pertama isi; null jika terkunci' },
      tipe: { type: 'string', enum: ['teks', 'checklist'] },
      warna: hex('#FFFFFF'),
      is_pinned: { type: 'boolean' },
      is_archived: { type: 'boolean' },
      is_locked: { type: 'boolean' },
      ada_lampiran: { type: 'boolean' },
      ada_pengingat: { type: 'boolean' },
      jumlah_item: { type: 'integer', nullable: true, example: 5, description: 'Jumlah item checklist; null jika terkunci' },
      item_selesai: { type: 'integer', nullable: true, example: 2, description: 'Item yang sudah dicentang; null jika terkunci' },
      deleted_at: { ...ts, nullable: true },
      created_at: ts,
      updated_at: ts,
      label: arrayOf(ref('LabelRingkas')),
    },
  },
  ChecklistItemRingkas: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      teks: { type: 'string', example: 'Kopi' },
      is_checked: { type: 'boolean', example: false },
      urutan: { type: 'integer', example: 0 },
    },
  },
  ChecklistItem: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      catatan_id: { type: 'integer', example: 3 },
      teks: { type: 'string', example: 'Kopi' },
      is_checked: { type: 'boolean', example: false },
      urutan: { type: 'integer', example: 0 },
    },
  },
  PengingatRingkas: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      waktu_pengingat: ts,
      keterangan: { type: 'string', nullable: true },
      is_active: { type: 'boolean' },
    },
  },
  CatatanDetail: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 3 },
      judul: { type: 'string', example: 'Belanja' },
      tipe: { type: 'string', enum: ['teks', 'checklist'] },
      warna: hex('#FFFFFF'),
      is_pinned: { type: 'boolean' },
      is_archived: { type: 'boolean' },
      is_locked: { type: 'boolean' },
      deleted_at: { ...ts, nullable: true },
      created_at: ts,
      updated_at: ts,
      label: arrayOf(ref('LabelRingkas')),
      terkunci: { type: 'boolean', description: 'true jika catatan terkunci dan X-Unlock-Token tidak valid' },
      isi: { type: 'string', nullable: true },
      lampiran: { type: 'string', nullable: true, description: 'Nama file foto di penyimpanan HP' },
      checklist: arrayOf(ref('ChecklistItemRingkas')),
      pengingat: arrayOf(ref('PengingatRingkas')),
    },
  },
  CatatanInput: {
    type: 'object',
    required: ['judul'],
    properties: {
      judul: { type: 'string', maxLength: 100, example: 'Belanja' },
      isi: { type: 'string', maxLength: 5000, nullable: true },
      tipe: { type: 'string', enum: ['teks', 'checklist'], default: 'teks' },
      warna: hex('#FBBC04'),
      label_ids: arrayOf({ type: 'integer' }),
      checklist: arrayOf({
        type: 'object',
        required: ['teks'],
        properties: { teks: { type: 'string', maxLength: 200 }, is_checked: { type: 'boolean' } },
      }),
      is_pinned: { type: 'boolean', default: false },
      is_locked: { type: 'boolean', default: false, description: 'Butuh PIN sudah dibuat' },
      lampiran: { type: 'string', maxLength: 255, nullable: true, example: 'foto_abc.jpg' },
    },
  },
  CatatanUpdate: {
    type: 'object',
    required: ['judul'],
    properties: {
      judul: { type: 'string', maxLength: 100, example: 'Belanja Mingguan' },
      isi: { type: 'string', maxLength: 5000, nullable: true },
      tipe: { type: 'string', enum: ['teks', 'checklist'] },
      warna: hex('#FFFFFF'),
      label_ids: { ...arrayOf({ type: 'integer' }), description: 'Jika dikirim, label diganti seluruhnya' },
      lampiran: { type: 'string', maxLength: 255, nullable: true },
    },
  },
  StatusRequest: {
    type: 'object',
    required: ['aksi'],
    properties: {
      aksi: {
        type: 'string',
        enum: ['sematkan', 'lepas_sematan', 'arsipkan', 'keluarkan_arsip', 'kunci', 'buka_kunci', 'sampah', 'pulihkan'],
        example: 'sematkan',
      },
    },
  },
  ChecklistInput: {
    type: 'object',
    required: ['teks'],
    properties: { teks: { type: 'string', maxLength: 200, example: 'Gula' } },
  },
  ChecklistUpdate: {
    type: 'object',
    description: 'Kirim minimal satu isian',
    properties: {
      teks: { type: 'string', maxLength: 200 },
      is_checked: { type: 'boolean', example: true },
      urutan: { type: 'integer', minimum: 0 },
    },
  },
  Pengingat: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      catatan_id: { type: 'integer', example: 3 },
      judul_catatan: { type: 'string', example: 'Kuliah PWS' },
      waktu_pengingat: ts,
      keterangan: { type: 'string', nullable: true, example: 'Kumpul tugas' },
      is_active: { type: 'boolean', example: true },
    },
  },
  PengingatInput: {
    type: 'object',
    required: ['catatan_id', 'waktu_pengingat'],
    properties: {
      catatan_id: { type: 'integer', example: 3 },
      waktu_pengingat: { ...ts, description: 'Tidak boleh di masa lalu', example: '2027-01-20T09:00:00+07:00' },
      keterangan: { type: 'string', maxLength: 100, nullable: true, example: 'Kumpul tugas' },
    },
  },
  PengingatUpdate: {
    type: 'object',
    description: 'Kirim minimal satu isian',
    properties: {
      waktu_pengingat: { ...ts, example: '2027-01-21T09:00:00+07:00' },
      keterangan: { type: 'string', maxLength: 100, nullable: true },
      is_active: { type: 'boolean', example: false },
    },
  },
  PinRequest: {
    type: 'object',
    required: ['pin'],
    properties: {
      pin: { type: 'string', pattern: '^\\d{4,6}$', example: '1234' },
      pin_lama: { type: 'string', description: 'Wajib jika mengubah PIN yang sudah ada', example: '1234' },
    },
  },
  PinVerify: {
    type: 'object',
    required: ['pin', 'catatan_id'],
    properties: {
      pin: { type: 'string', example: '1234' },
      catatan_id: { type: 'integer', example: 5, description: 'Catatan terkunci yang akan dibuka' },
    },
  },
  PinReset: {
    type: 'object',
    required: ['password'],
    properties: { password: { type: 'string', format: 'password', example: 'rahasia123' } },
  },
  Template: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      nama_template: { type: 'string', example: 'Rapat' },
      judul_default: { type: 'string', nullable: true, example: 'Notulen Rapat' },
      isi_default: { type: 'string', nullable: true, example: 'Agenda:\n- ' },
      warna: hex('#FBBC04'),
    },
  },
  TemplateInput: {
    type: 'object',
    required: ['nama_template'],
    properties: {
      nama_template: { type: 'string', maxLength: 50, example: 'Rapat' },
      judul_default: { type: 'string', maxLength: 100, nullable: true, example: 'Notulen Rapat' },
      isi_default: { type: 'string', maxLength: 5000, nullable: true, example: 'Agenda:\n- ' },
      warna: hex('#FBBC04'),
    },
  },
  ChatRequest: {
    type: 'object',
    required: ['messages'],
    properties: {
      messages: {
        type: 'array',
        minItems: 1,
        maxItems: 20,
        description: 'Riwayat percakapan; pesan terakhir harus dari user',
        items: {
          type: 'object',
          required: ['role', 'content'],
          properties: {
            role: { type: 'string', enum: ['user', 'assistant'] },
            content: { type: 'string', maxLength: 2000 },
          },
        },
      },
    },
  },
  IdData: { type: 'object', properties: { id: { type: 'integer', example: 5 } } },
};

const op = (tag, summary, extra) => ({ tags: [tag], summary, ...extra });

const paths = {
  '/health': {
    get: op('Sistem', 'Cek koneksi database', {
      security: [],
      responses: { 200: success('API dan database terhubung'), ...err(500) },
    }),
  },

  // ---------------- Autentikasi ----------------
  '/auth/register': {
    post: op('Autentikasi', 'Daftar akun baru', {
      description: 'Role selalu `user` dan tidak diterima dari klien. Email disimpan huruf kecil.',
      security: [],
      requestBody: body(ref('RegisterRequest')),
      responses: { 201: success('Registrasi berhasil', ref('User')), ...err(400, 409, 500) },
    }),
  },
  '/auth/login': {
    post: op('Autentikasi', 'Login, mendapat access token dan refresh token', {
      description: 'Dibatasi 10 percobaan per 15 menit per IP. Salin `accessToken` ke tombol **Authorize**.',
      security: [],
      requestBody: body(ref('LoginRequest')),
      responses: { 200: success('Login berhasil', ref('LoginData')), ...err(400, 401, 429, 500) },
    }),
  },
  '/auth/refresh': {
    post: op('Autentikasi', 'Tukar refresh token dengan access token baru', {
      security: [],
      requestBody: body(ref('RefreshRequest')),
      responses: {
        200: success('Token diperbarui', { type: 'object', properties: { accessToken: { type: 'string' } } }),
        ...err(400, 401, 500),
      },
    }),
  },
  '/auth/logout': {
    post: op('Autentikasi', 'Cabut refresh token', {
      security: BEARER,
      requestBody: { required: false, content: { 'application/json': { schema: ref('LogoutRequest') } } },
      responses: { 200: success('Logout berhasil'), ...err(401, 500) },
    }),
  },
  '/auth/me': {
    get: op('Autentikasi', 'Data akun yang sedang login', {
      security: BEARER,
      responses: { 200: success('Data akun', ref('Me')), ...err(401, 500) },
    }),
  },

  // ---------------- Catatan ----------------
  '/catatan': {
    get: op('Catatan', 'Daftar catatan dengan pencarian dan filter', {
      description:
        'Urut tersemat lalu `updated_at` terbaru (Sampah: `deleted_at` terbaru). Pencarian mencocokkan judul, isi, dan teks item checklist; catatan terkunci hanya dicocokkan pada judul.',
      security: BEARER,
      parameters: [
        searchParam('Kata kunci judul, isi, atau item checklist'),
        { name: 'label', in: 'query', required: false, description: 'Filter id label', schema: { type: 'integer' } },
        { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['aktif', 'arsip', 'sampah'], default: 'aktif' } },
      ],
      responses: { 200: success('Daftar catatan', arrayOf(ref('CatatanListItem'))), ...err(400, ...USER_ERRORS) },
    }),
    post: op('Catatan', 'Buat catatan', {
      description: 'Label harus milik user. Mengunci catatan butuh PIN. Disimpan dalam satu transaksi.',
      security: BEARER,
      requestBody: body(ref('CatatanInput'), {
        judul: 'Belanja',
        tipe: 'checklist',
        warna: '#FBBC04',
        label_ids: [],
        checklist: [{ teks: 'Kopi' }, { teks: 'Gula' }],
        is_pinned: false,
        is_locked: false,
      }),
      responses: { 201: success('Catatan berhasil dibuat', ref('IdData')), ...err(400, ...USER_ERRORS) },
    }),
  },
  '/catatan/{id}': {
    parameters: [idParam('id', 'Id catatan')],
    get: op('Catatan', 'Detail catatan', {
      description: 'Jika catatan terkunci dan `X-Unlock-Token` tidak valid, `terkunci: true` dan isi, lampiran, checklist, pengingat dikosongkan.',
      security: BEARER_UNLOCK,
      responses: { 200: success('Detail catatan', ref('CatatanDetail')), ...err(404, ...USER_ERRORS) },
    }),
    put: op('Catatan', 'Ubah catatan', {
      description: 'Catatan di Sampah dijawab 404. Catatan terkunci butuh `X-Unlock-Token`. `lampiran` hanya berubah jika dikirim (`null` menghapus).',
      security: BEARER_UNLOCK,
      requestBody: body(ref('CatatanUpdate')),
      responses: { 200: success('Catatan berhasil diperbarui', ref('IdData')), ...err(400, 404, ...USER_ERRORS) },
    }),
    delete: op('Catatan', 'Hapus permanen (hanya dari Sampah)', {
      description: 'Checklist, pengingat, dan relasi label ikut terhapus. `lampiran` dikembalikan agar aplikasi menghapus file fotonya.',
      security: BEARER,
      responses: {
        200: success('Catatan dihapus permanen', {
          type: 'object',
          properties: { id: { type: 'integer' }, lampiran: { type: 'string', nullable: true } },
        }),
        ...err(400, 404, ...USER_ERRORS),
      },
    }),
  },
  '/catatan/{id}/status': {
    parameters: [idParam('id', 'Id catatan')],
    patch: op('Catatan', 'Sematkan, arsip, kunci, sampah, atau pulihkan', {
      description: '`kunci` butuh PIN, `buka_kunci` butuh `X-Unlock-Token`, `pulihkan` hanya untuk catatan di Sampah.',
      security: BEARER_UNLOCK,
      requestBody: body(ref('StatusRequest')),
      responses: {
        200: success('Status catatan diperbarui', {
          type: 'object',
          properties: { id: { type: 'integer' }, aksi: { type: 'string' } },
        }),
        ...err(400, 404, ...USER_ERRORS),
      },
    }),
  },

  // ---------------- Checklist ----------------
  '/catatan/{id}/checklist': {
    parameters: [idParam('id', 'Id catatan')],
    get: op('Checklist', 'Daftar item checklist sebuah catatan', {
      security: BEARER_UNLOCK,
      parameters: [searchParam('Kata kunci teks item')],
      responses: { 200: success('Daftar item checklist', arrayOf(ref('ChecklistItem'))), ...err(400, 404, ...USER_ERRORS) },
    }),
    post: op('Checklist', 'Tambah item checklist', {
      description: 'Hanya untuk catatan bertipe `checklist` yang tidak di Sampah. Item ditambahkan di urutan terakhir. Catatan terkunci butuh `X-Unlock-Token` untuk catatan ini.',
      security: BEARER_UNLOCK,
      requestBody: body(ref('ChecklistInput')),
      responses: { 201: success('Item checklist ditambahkan', ref('ChecklistItem')), ...err(400, 404, ...USER_ERRORS) },
    }),
  },
  '/checklist/{id}': {
    parameters: [idParam('id', 'Id item checklist')],
    put: op('Checklist', 'Ubah teks, centang, atau urutan item', {
      security: BEARER_UNLOCK,
      requestBody: body(ref('ChecklistUpdate')),
      responses: { 200: success('Item checklist diperbarui', ref('ChecklistItem')), ...err(400, 404, ...USER_ERRORS) },
    }),
    delete: op('Checklist', 'Hapus item checklist', {
      security: BEARER_UNLOCK,
      responses: { 200: success('Item checklist dihapus', ref('IdData')), ...err(400, 404, ...USER_ERRORS) },
    }),
  },

  // ---------------- Label ----------------
  '/label': {
    get: op('Label', 'Daftar label beserta jumlah catatan', {
      security: BEARER,
      parameters: [searchParam('Kata kunci nama label')],
      responses: { 200: success('Daftar label', arrayOf(ref('Label'))), ...err(...USER_ERRORS) },
    }),
    post: op('Label', 'Buat label', {
      description: 'Nama unik per user tanpa membedakan huruf besar/kecil.',
      security: BEARER,
      requestBody: body(ref('LabelInput')),
      responses: { 201: success('Label berhasil dibuat', ref('LabelRingkas')), ...err(400, 409, ...USER_ERRORS) },
    }),
  },
  '/label/{id}': {
    parameters: [idParam('id', 'Id label')],
    put: op('Label', 'Ubah label', {
      security: BEARER,
      requestBody: body(ref('LabelInput')),
      responses: { 200: success('Label berhasil diperbarui', ref('LabelRingkas')), ...err(400, 404, 409, ...USER_ERRORS) },
    }),
    delete: op('Label', 'Hapus label (catatan tidak ikut terhapus)', {
      security: BEARER,
      responses: { 200: success('Label dihapus', ref('IdData')), ...err(404, ...USER_ERRORS) },
    }),
  },

  // ---------------- Pengingat ----------------
  '/pengingat': {
    get: op('Pengingat', 'Daftar pengingat milik user', {
      description: 'Urut dari waktu terdekat. Pengingat pada catatan di Sampah tidak ditampilkan.',
      security: BEARER,
      parameters: [searchParam('Kata kunci judul catatan atau keterangan')],
      responses: { 200: success('Daftar pengingat', arrayOf(ref('Pengingat'))), ...err(...USER_ERRORS) },
    }),
    post: op('Pengingat', 'Buat pengingat', {
      security: BEARER,
      requestBody: body(ref('PengingatInput')),
      responses: { 201: success('Pengingat berhasil dibuat', ref('Pengingat')), ...err(400, ...USER_ERRORS) },
    }),
  },
  '/pengingat/{id}': {
    parameters: [idParam('id', 'Id pengingat')],
    put: op('Pengingat', 'Ubah waktu, keterangan, atau status aktif', {
      security: BEARER,
      requestBody: body(ref('PengingatUpdate')),
      responses: { 200: success('Pengingat berhasil diperbarui', ref('Pengingat')), ...err(400, 404, ...USER_ERRORS) },
    }),
    delete: op('Pengingat', 'Hapus pengingat', {
      security: BEARER,
      responses: { 200: success('Pengingat dihapus', ref('IdData')), ...err(404, ...USER_ERRORS) },
    }),
  },

  // ---------------- PIN ----------------
  '/pin': {
    post: op('PIN', 'Buat atau ubah PIN', {
      description:
        'PIN 4-6 digit angka, disimpan sebagai hash bcrypt. Membuat PIN dijawab 201; mengubah PIN (kirim juga `pin_lama`) dijawab 200.',
      security: BEARER,
      requestBody: body(ref('PinRequest'), { pin: '1234' }),
      responses: {
        201: success('PIN berhasil dibuat', { type: 'object', properties: { hasPin: { type: 'boolean', example: true } } }),
        200: success('PIN berhasil diubah', { type: 'object', properties: { hasPin: { type: 'boolean', example: true } } }),
        ...err(400, ...USER_ERRORS),
      },
    }),
  },
  '/pin/verify': {
    post: op('PIN', 'Verifikasi PIN untuk satu catatan, mendapat unlock token 5 menit', {
      description:
        '`catatan_id` wajib. Token hanya membuka catatan tersebut (detail, ubah, item checklist, `buka_kunci`). ' +
        'PIN salah dijawab 400 (bukan 401). Salin `unlockToken` ke **Authorize > unlockToken**. Dibatasi 5 percobaan per 5 menit.',
      security: BEARER,
      requestBody: body(ref('PinVerify')),
      responses: {
        200: success('PIN benar', { type: 'object', properties: { unlockToken: { type: 'string' } } }),
        ...err(400, 404, 429, ...USER_ERRORS),
      },
    }),
  },
  '/pin/reset': {
    post: op('PIN', 'Reset PIN dengan password akun', {
      security: BEARER,
      requestBody: body(ref('PinReset')),
      responses: {
        200: success('PIN direset', { type: 'object', properties: { hasPin: { type: 'boolean', example: false } } }),
        ...err(400, 429, ...USER_ERRORS),
      },
    }),
  },

  // ---------------- Chatbot ----------------
  '/chat': {
    post: op('Chatbot', 'Tanya Asisten Memo tentang catatan sendiri (streaming)', {
      description:
        'Asisten menjawab berdasarkan catatan milik user yang login (aktif dan arsip, termasuk checklist dan pengingat aktif). ' +
        'Isi catatan terkunci tidak pernah dikirim ke AI. Asisten hanya membaca, tidak mengubah data.\n\n' +
        'Respons berupa **Server-Sent Events**: tiap potongan jawaban `data: "<teks>"`, diakhiri `data: [DONE]`. ' +
        'Error sebelum streaming tetap memakai format JSON biasa. Swagger UI menampilkan seluruh stream setelah selesai; ' +
        'tampilan chat ada di halaman `/chat`. Dibatasi 10 pesan per menit.',
      security: BEARER,
      requestBody: body(ref('ChatRequest'), { messages: [{ role: 'user', content: 'Pengingat apa yang paling dekat?' }] }),
      responses: {
        200: {
          description: 'Jawaban streaming',
          content: {
            'text/event-stream': {
              schema: { type: 'string' },
              example: 'data: "Pengingat terdekat "\n\ndata: "ada di catatan Kuliah PWS."\n\ndata: [DONE]\n\n',
            },
          },
        },
        ...err(400, 429, ...USER_ERRORS),
        502: { description: 'Layanan AI tidak tersedia', content: { 'application/json': { schema: ref('ErrorResponse') } } },
        503: { description: 'Chatbot belum dikonfigurasi (OPENROUTER_API_KEY kosong)', content: { 'application/json': { schema: ref('ErrorResponse') } } },
      },
    }),
  },

  // ---------------- Template ----------------
  '/template': {
    get: op('Template', 'Daftar template catatan', {
      security: BEARER,
      parameters: [searchParam('Kata kunci nama template atau isi bawaan')],
      responses: { 200: success('Daftar template', arrayOf(ref('Template'))), ...err(...USER_ERRORS) },
    }),
    post: op('Template', 'Buat template', {
      security: BEARER,
      requestBody: body(ref('TemplateInput')),
      responses: { 201: success('Template berhasil dibuat', ref('Template')), ...err(400, 409, ...USER_ERRORS) },
    }),
  },
  '/template/{id}': {
    parameters: [idParam('id', 'Id template')],
    get: op('Template', 'Detail template', {
      security: BEARER,
      responses: { 200: success('Detail template', ref('Template')), ...err(404, ...USER_ERRORS) },
    }),
    put: op('Template', 'Ubah template', {
      security: BEARER,
      requestBody: body(ref('TemplateInput')),
      responses: { 200: success('Template berhasil diperbarui', ref('Template')), ...err(400, 404, 409, ...USER_ERRORS) },
    }),
    delete: op('Template', 'Hapus template', {
      description: 'Catatan yang dibuat dari template tidak terpengaruh.',
      security: BEARER,
      responses: { 200: success('Template dihapus', ref('IdData')), ...err(404, ...USER_ERRORS) },
    }),
  },
};

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Memo API',
    version: '1.0.0',
    description:
      'REST API aplikasi catatan **Memo** (SRS Memo v1.2). Semua respons berbentuk `{ success, message, data }`.\n\n' +
      '**Cara mencoba:** daftar lewat `POST /auth/register`, login lewat `POST /auth/login`, salin `accessToken`, ' +
      'lalu klik **Authorize** dan tempel ke `bearerAuth` (tanpa awalan `Bearer`). Access token berlaku 15 menit; ' +
      'perbarui lewat `POST /auth/refresh`.\n\n' +
      'Data milik pengguna lain dijawab **404**. Catatan terkunci dibuka dengan `X-Unlock-Token` dari `POST /pin/verify`; token hanya berlaku untuk catatan yang diverifikasi.',
  },
  servers: [{ url: '/api', description: 'Server aktif (localhost atau Vercel)' }],
  tags: [
    { name: 'Sistem' },
    { name: 'Autentikasi', description: 'Register, login, refresh token, logout' },
    { name: 'Catatan', description: 'CRUDS catatan teks dan checklist' },
    { name: 'Checklist', description: 'CRUDS item checklist' },
    { name: 'Label', description: 'CRUDS label' },
    { name: 'Pengingat', description: 'CRUDS pengingat' },
    { name: 'PIN', description: 'PIN untuk mengunci catatan' },
    { name: 'Template', description: 'CRUDS template catatan' },
    { name: 'Chatbot', description: 'Asisten Memo berbasis AI (OpenRouter), tampilan di /chat' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Access token dari login' },
      unlockToken: {
        type: 'apiKey',
        in: 'header',
        name: 'X-Unlock-Token',
        description: 'Unlock token 5 menit dari POST /pin/verify, hanya untuk satu catatan terkunci',
      },
    },
    schemas,
  },
  paths,
};
