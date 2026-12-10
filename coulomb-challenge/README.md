# COULOMB CHALLENGE

Aplikasi game edukasi interaktif berbasis web statis (HTML, CSS, dan Vanilla JavaScript ES Modules tanpa proses build atau npm) untuk pembelajaran Fisika Kelas XII SMA materi **Hukum Coulomb & Listrik Statis**, terintegrasi penuh dengan **Supabase** (PostgreSQL, Row Level Security, RPC, dan Auth).

## 1. Struktur Proyek

```text
coulomb-challenge/
├── index.html        # Halaman utama permainan kuis interaktif siswa (5 sesi)
├── admin.html        # Halaman login & dashboard rekapitulasi nilai khusus guru/admin
├── css/
│   └── style.css     # Styling tema elektrostatis (+q merah-oranye, -q biru-sian), mode terang/gelap, responsif
├── js/
│   ├── config.js     # Konfigurasi SUPABASE_URL, SUPABASE_ANON_KEY, dan inisialisasi klien Supabase (ESM)
│   ├── questions.js  # Data 5 soal pilihan ganda Hukum Coulomb beserta kunci jawaban & pembahasan singkat
│   ├── game.js       # Logika permainan siswa, timer 15 detik/sesi, skor, predikat, dan RPC submit_coulomb_game
│   └── admin.js      # Autentikasi admin, proteksi role profiles, statistik, filter/sort, detail modal, hapus, & ekspor CSV
├── supabase.sql      # Skrip SQL lengkap (tabel, trigger, RLS, dan fungsi RPC submit_coulomb_game)
└── README.md         # Dokumentasi instalasi, konfigurasi, dan deployment statis
```

## 2. Persiapan Database Supabase

1. Buat proyek baru di [Supabase](https://supabase.com).
2. Buka menu **SQL Editor**, salin seluruh isi berkas `supabase.sql`, lalu klik **Run**.
3. Buat akun guru pada menu **Authentication > Users > Add user > Create new user** (masukkan email dan password).
4. Kembali ke **SQL Editor**, lalu ubah peran akun guru tersebut menjadi `admin` pada tabel `profiles`:

```sql
update public.profiles
set role = 'admin'
where email = 'guru@sekolah.sch.id';
```

*(Ganti `guru@sekolah.sch.id` dengan alamat email akun guru yang baru dibuat.)*

## 3. Cara Mengisi `js/config.js`

1. Di dashboard Supabase, buka **Project Settings > API** (atau **Data API / API Keys**).
2. Salin **Project URL** dan **anon / publishable key**.
3. Buka berkas `js/config.js`, lalu ganti nilai placeholder berikut:

```javascript
export const SUPABASE_URL = "https://xxxx.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...";
```

*(Catatan: `SUPABASE_ANON_KEY` aman digunakan di sisi klien karena seluruh tabel dilindungi oleh kebijakan Row Level Security dan fungsi RPC `submit_coulomb_game`.)*

## 4. Menjalankan Secara Lokal

Karena aplikasi menggunakan JavaScript ES Modules (`type="module"`), jalankan melalui server HTTP statis lokal (jangan dibuka langsung menggunakan protokol `file://`):

- Menggunakan Python 3:
  ```bash
  python3 -m http.server 8080
  ```
- Atau menggunakan ekstensi **Live Server** di VS Code.

Buka di browser:
- Halaman Siswa: `http://localhost:8080/index.html`
- Halaman Admin / Guru: `http://localhost:8080/admin.html`

## 5. Cara Deploy Statis (Tanpa Build)

Proyek ini murni statis sehingga tidak memerlukan perintah build (`Build Command` dikosongkan dan `Publish / Output Directory` diisi `.` atau root proyek):

- **Netlify**: Tarik dan lepas (*drag & drop*) folder `coulomb-challenge` ke halaman Netlify Drop, atau hubungkan repositori Git dengan *Build command* kosong dan *Publish directory* `/`.
- **Vercel**: Impor repositori Git ke Vercel, pilih *Framework Preset* **Other**, kosongkan *Build Command*, dan klik **Deploy**.
- **GitHub Pages**: Unggah seluruh file ke repositori GitHub, buka **Settings > Pages**, pilih branch utama (`main`) dan folder `/ (root)`, lalu klik **Save**.
