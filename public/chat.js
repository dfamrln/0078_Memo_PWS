// Halaman Asisten Memo: login, daftar catatan, dan chat streaming ke POST /api/chat.
const KUNCI = { akses: 'memo_access', refresh: 'memo_refresh', nama: 'memo_nama' };

const el = (id) => document.getElementById(id);
const layarMasuk = el('layar-masuk');
const layarChat = el('layar-chat');
const kotakPesan = el('kotak-pesan');
const inputPesan = el('input-pesan');
const tombolKirim = el('tombol-kirim');

const riwayat = []; // { role, content } yang dikirim ke server

// ---------- Penyimpanan token (dibungkus try/catch karena storage bisa ditolak browser) ----------
function simpan(k, v) {
  try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* abaikan */ }
}
function ambil(k) {
  try { return localStorage.getItem(k); } catch (e) { return null; }
}

// ---------- Panggilan API dengan refresh token otomatis ----------
async function perbaruiToken() {
  const refreshToken = ambil(KUNCI.refresh);
  if (!refreshToken) return false;
  const r = await fetch('/api/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!r.ok) return false;
  const j = await r.json();
  simpan(KUNCI.akses, j.data.accessToken);
  return true;
}

async function api(path, options = {}, ulang = true) {
  const headers = { ...(options.headers || {}), Authorization: `Bearer ${ambil(KUNCI.akses)}` };
  if (options.body) headers['Content-Type'] = 'application/json';
  const r = await fetch(path, { ...options, headers });
  if (r.status === 401 && ulang && (await perbaruiToken())) return api(path, options, false);
  if (r.status === 401) {
    keluarLokal();
    throw new Error('Sesi berakhir, silakan masuk lagi');
  }
  return r;
}

// ---------- Masuk dan keluar ----------
el('form-masuk').addEventListener('submit', async (e) => {
  e.preventDefault();
  const galat = el('galat-masuk');
  galat.hidden = true;
  const tombol = e.target.querySelector('button');
  tombol.disabled = true;
  tombol.textContent = 'Memeriksa...';
  try {
    const r = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: el('email').value.trim(), password: el('password').value }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.message || 'Gagal masuk');
    simpan(KUNCI.akses, j.data.accessToken);
    simpan(KUNCI.refresh, j.data.refreshToken);
    simpan(KUNCI.nama, j.data.user.nama);
    el('password').value = '';
    tampilkanChat();
  } catch (err) {
    galat.textContent = err.message;
    galat.hidden = false;
  } finally {
    tombol.disabled = false;
    tombol.textContent = 'Masuk';
  }
});

function keluarLokal() {
  Object.values(KUNCI).forEach((k) => simpan(k, null));
  riwayat.length = 0;
  layarChat.hidden = true;
  layarMasuk.hidden = false;
}

el('tombol-keluar').addEventListener('click', async () => {
  const refreshToken = ambil(KUNCI.refresh);
  try {
    await api('/api/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }, false);
  } catch (e) { /* tetap keluar */ }
  keluarLokal();
});

// ---------- Daftar catatan yang dibaca asisten ----------
async function muatCatatan() {
  const daftar = el('daftar-catatan');
  daftar.innerHTML = '';
  try {
    const [aktif, arsip] = await Promise.all(
      ['aktif', 'arsip'].map((s) => api(`/api/catatan?status=${s}`).then((r) => r.json()))
    );
    const semua = [...(aktif.data || []), ...(arsip.data || [])];
    el('ringkas-laci').textContent = semua.length
      ? `${semua.length} catatan, ${semua.filter((c) => c.is_locked).length} terkunci`
      : '';
    if (!semua.length) {
      daftar.innerHTML = '<li class="kosong">Belum ada catatan. Buat catatan di aplikasi Memo, lalu tanyakan di sini.</li>';
      return;
    }
    semua.forEach((c) => {
      const li = document.createElement('li');
      li.className = 'catatan' + (c.is_locked ? ' terkunci' : '');
      li.style.setProperty('--warna', c.warna || '#ffffff');
      const judul = document.createElement('span');
      judul.className = 'catatan-judul';
      judul.textContent = c.judul;
      const info = document.createElement('span');
      info.className = 'catatan-info';
      const bagian = [];
      if (c.is_archived) bagian.push('Arsip');
      if (c.tipe === 'checklist' && c.jumlah_item !== null) bagian.push(`${c.item_selesai} dari ${c.jumlah_item} selesai`);
      if (c.is_locked) bagian.push('Isi tidak dibaca');
      if (c.label.length) bagian.push(c.label.map((l) => l.nama).join(', '));
      info.textContent = bagian.join(', ');
      li.append(judul, info);
      daftar.appendChild(li);
    });
  } catch (err) {
    daftar.innerHTML = '';
    const li = document.createElement('li');
    li.className = 'kosong';
    li.textContent = err.message;
    daftar.appendChild(li);
  }
}

function tampilkanChat() {
  layarMasuk.hidden = true;
  layarChat.hidden = false;
  el('nama-user').textContent = ambil(KUNCI.nama) || '';
  muatCatatan();
  inputPesan.focus();
}

// ---------- Chat ----------
// Markdown sederhana dari AI (**tebal**, *miring*, `kode`). Teks di-escape dulu agar aman dari HTML.
function formatJawaban(teks) {
  const aman = teks.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return aman
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>');
}

function tambahPesan(peran, teks) {
  el('sapaan').hidden = true;
  const div = document.createElement('div');
  div.className = `pesan ${peran}`;
  div.textContent = teks;
  kotakPesan.appendChild(div);
  kotakPesan.scrollTop = kotakPesan.scrollHeight;
  return div;
}

async function kirim(teks) {
  tambahPesan('user', teks);
  riwayat.push({ role: 'user', content: teks });
  inputPesan.value = '';
  aturTinggi();
  tombolKirim.disabled = true;
  inputPesan.disabled = true;

  const balasan = tambahPesan('asisten', '');
  balasan.classList.add('menunggu');
  let jawaban = '';

  try {
    const r = await api('/api/chat', { method: 'POST', body: JSON.stringify({ messages: riwayat.slice(-20) }) });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      throw new Error(j.message || 'Asisten tidak bisa menjawab saat ini');
    }
    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const baris = buffer.split('\n');
      buffer = baris.pop();
      for (const b of baris) {
        const t = b.trim();
        if (!t.startsWith('data:')) continue;
        const data = t.slice(5).trim();
        if (data === '[DONE]') continue;
        const potongan = JSON.parse(data);
        if (potongan && potongan.error) throw new Error(potongan.error);
        jawaban += potongan;
        balasan.classList.remove('menunggu');
        balasan.innerHTML = formatJawaban(jawaban);
        kotakPesan.scrollTop = kotakPesan.scrollHeight;
      }
    }
    if (!jawaban) throw new Error('Asisten tidak memberi jawaban, coba tanyakan lagi');
    riwayat.push({ role: 'assistant', content: jawaban });
  } catch (err) {
    riwayat.pop(); // pertanyaan yang gagal tidak ikut dikirim di permintaan berikutnya
    balasan.classList.remove('menunggu');
    balasan.classList.add('galat');
    balasan.textContent = err.message;
  } finally {
    tombolKirim.disabled = false;
    inputPesan.disabled = false;
    inputPesan.focus();
  }
}

el('form-chat').addEventListener('submit', (e) => {
  e.preventDefault();
  const teks = inputPesan.value.trim();
  if (teks) kirim(teks);
});

// Enter mengirim, Shift+Enter membuat baris baru
inputPesan.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    el('form-chat').requestSubmit();
  }
});

function aturTinggi() {
  inputPesan.style.height = 'auto';
  inputPesan.style.height = `${inputPesan.scrollHeight}px`;
}
inputPesan.addEventListener('input', aturTinggi);

document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => kirim(c.textContent)));

// Mulai: langsung ke chat jika token tersimpan
if (ambil(KUNCI.akses)) tampilkanChat();
else layarMasuk.hidden = false;
