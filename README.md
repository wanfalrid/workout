# Gym Companion

Web app pribadi (PWA) untuk jadwal latihan gym, catatan beban, dan jadwal makan harian. Dibuat dengan HTML, CSS, dan JavaScript murni tanpa framework, bisa di-install di HP dan dipakai offline.

## Fitur

- **Hari Ini**: ringkasan latihan sesuai hari, checklist harian (latihan, protein, creatine), dan jadwal makan.
- **Latihan**: jadwal mingguan dengan GIF gerakan, set × repetisi, waktu istirahat, tempo, dan cue teknik.
- **Log beban & repetisi**: catat kg dan reps tiap set. Catatan sesi sebelumnya untuk gerakan yang sama ditampilkan agar progressive overload mudah dipantau.
- **Tombol Selesai** per gerakan. Checklist "Latihan selesai" tercentang otomatis jika semua gerakan hari ini selesai.
- **Makan**: timeline makan dengan total protein dibanding target harian.
- **Offline & installable**: app shell dan semua GIF di-cache oleh service worker.

Semua data progres disimpan di `localStorage` browser (per perangkat).

## Program Latihan

Split 5 hari (PPL + Upper/Lower). Otot utama dilatih 2x per minggu.

| Hari | Fokus |
|---|---|
| Senin | Push (dada, bahu, trisep) |
| Selasa | Pull (punggung, rear delt, bisep) |
| Rabu | Legs + perut |
| Kamis | Istirahat |
| Jumat | Upper (dada, punggung, bahu, lengan) |
| Sabtu | Lower + core |
| Minggu | Istirahat |

## Struktur

```
index.html            Halaman utama (3 tab)
css/styles.css        Tampilan dark, mobile-first
js/script.js          Logika aplikasi
data/workouts.json    Jadwal latihan mingguan (edit di sini)
data/meals.json       Jadwal makan & target protein (edit di sini)
assets/gifs/          GIF gerakan (lihat README di folder tersebut)
service-worker.js     Cache offline
manifest.json         Konfigurasi PWA
```

## Menjalankan

Service worker butuh server, jadi jangan buka `index.html` langsung dari file.

```bash
python3 -m http.server 8000
# buka http://localhost:8000
```

Untuk dipakai di HP, deploy ke GitHub Pages lalu pilih "Add to Home Screen".

## Mengubah Jadwal

Edit `data/workouts.json` atau `data/meals.json`. Saat online, perubahan langsung terlihat setelah refresh, tanpa perlu menaikkan versi cache.
