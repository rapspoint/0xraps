# Web3 Daily

Blog modern bertema Web3 dengan harga kripto live, editor markdown, dan penyimpanan lokal. Dibangun dengan HTML, CSS, dan Vanilla JavaScript — siap deploy ke GitHub Pages.

![Web3 Daily](https://img.shields.io/badge/Web3-Daily-cyan)
![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Ready-success)
![Vanilla JS](https://img.shields.io/badge/Vanilla%20JS-100%25-yellow)

## ✨ Fitur

- **Harga Kripto Live** — Data real-time dari CoinGecko API dengan sparkline chart
- **Editor Markdown** — Tulis artikel dengan format lengkap dan preview real-time
- **Penyimpanan Lokal** — Semua artikel tersimpan di browser (LocalStorage)
- **Pencarian Cepat** — Temukan artikel berdasarkan judul, konten, atau tag
- **Tag System** — Kategorisasi artikel dengan warna-warna neon
- **Dark/Light Mode** — Tema gelap terinspirasi estetika Web3 + tema terang
- **Responsive Design** — Tampilan optimal di desktop, tablet, dan mobile
- **Export/Import JSON** — Backup dan restore artikel Anda kapan saja
- **SPA Routing** — Navigasi tanpa reload halaman
- **Syntax Highlighting** — Kode ter-highlight otomatis
- **Toast Notifications** — Notifikasi interaktif
- **Glassmorphism UI** — Desain modern dengan efek blur dan transparansi
- **Animated Background** — Orbs bergerak dan grid gradient

## 🚀 Deploy ke GitHub Pages

### 1. Fork/Upload Repository

```bash
# Buat repository baru di GitHub, lalu:
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/USERNAME/web3-daily.git
git push -u origin main
```

Atau upload file-file ini langsung ke repository GitHub Anda.

### 2. Aktifkan GitHub Pages

1. Buka repository di GitHub
2. Klik **Settings** → **Pages**
3. Pada **Source**, pilih **Deploy from a branch**
4. Pilih branch **main** dan folder **/(root)**
5. Klik **Save**
6. Tunggu 1-2 menit, lalu akses `https://USERNAME.github.io/web3-daily`

## 📝 Cara Menulis Artikel

1. Buka halaman **Tulis**
2. Isi judul, tag (pisahkan dengan koma), ringkasan, dan konten
3. Gunakan toolbar markdown untuk memformat teks
4. Klik **Preview** untuk melihat hasil
5. Klik **Publikasikan Artikel**

Artikel akan tersimpan secara lokal di browser Anda.

## 💾 Backup Artikel

Karena data tersimpan di LocalStorage, artikel akan hilang jika cache browser dihapus. Untuk backup:

1. Buka halaman **Tulis**
2. Klik **Export JSON** — file akan terdownload otomatis
3. Untuk restore, klik **Import JSON** dan pilih file backup

## 🎨 Kustomisasi

### Warna Tema
Edit file `css/style.css` dan ubah variabel CSS:

```css
:root {
    --accent-cyan: #00f0ff;
    --accent-purple: #b829dd;
    --accent-green: #00ff88;
    /* ... */
}
```

### Font
Ganti font di `<head>` pada `index.html`:

```html
<link href="https://fonts.googleapis.com/css2?family=Your+Font&display=swap" rel="stylesheet">
```

## 🛠️ Tech Stack

- **HTML5** — Semantic markup
- **CSS3** — Custom properties, Grid, Flexbox, Animations
- **Vanilla JavaScript** — ES6+, SPA Router, LocalStorage API
- **Marked.js** — Markdown parser
- **Highlight.js** — Syntax highlighting
- **CoinGecko API** — Data kripto real-time

## 📁 Struktur File

```
web3-blog/
├── index.html          # Entry point
├── css/
│   └── style.css       # Styling lengkap
├── js/
│   └── app.js          # Logika aplikasi
└── README.md           # Dokumentasi
```

## ⌨️ Keyboard Shortcuts

| Shortcut | Aksi |
|----------|------|
| `Ctrl/Cmd + K` | Buka pencarian |
| `Escape` | Tutup pencarian |
| `Tab` | Indent di editor |

## ⚠️ Catatan Penting

- **Data tersimpan lokal** — Artikel tidak tersimpan di server/cloud
- **CoinGecko API** — Memiliki rate limit, jika terlalu banyak request data pasar mungkin tidak muncul sementara
- **Browser Support** — Chrome, Firefox, Safari, Edge (versi terbaru)

## 📄 Lisensi

MIT License — bebas digunakan, dimodifikasi, dan didistribusikan.

---

Dibangun dengan semangat terdesentralisasi.
