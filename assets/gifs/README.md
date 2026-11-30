# GIF Latihan (lokal)

Semua GIF disimpan lokal di folder ini (tidak pernah hotlink ke situs luar)
dan di-precache oleh service worker agar bisa dipakai offline.

Path GIF diambil dari field `gif` di `data/workouts.json`. Jika field itu
kosong, nama berkas diturunkan otomatis dari nama gerakan, misalnya
`Leg Press` menjadi `leg-press.gif`.

Jika berkas belum ada, kartu gerakan tetap tampil tanpa GIF.

## Daftar GIF yang dipakai

- ✅ `cable-crunch.gif` (Cable Crunch)
- ✅ `cambered-bar-curl.gif` (Cambered Bar Curl)
- ✅ `chest-press-machine.gif` (Chest Press Machine)
- ✅ `incline-chest-press.gif` (Incline Chest Press Machine)
- ✅ `lat-pulldown.gif` (Lat Pulldown)
- ✅ `lateral-raise-machine.gif` (Lateral Raise Machine)
- ✅ `leg-curl.gif` (Leg Curl)
- ✅ `leg-extension.gif` (Leg Extension)
- ✅ `leg-press.gif` (Leg Press)
- ✅ `low-row-machine.gif` (Low Row Machine)
- ✅ `pec-fly-machine.gif` (Pec Fly Machine)
- ✅ `plank.gif` (Plank)
- ✅ `rear-delt-machine.gif` (Rear Delt Machine)
- ✅ `romanian-deadlift.gif` (Romanian Deadlift)
- ✅ `seated-row-machine.gif` (Seated Row Machine)
- ✅ `shoulder-press-machine.gif` (Shoulder Press Machine)
- ✅ `smith-machine-squat.gif` (Smith Machine Squat)
- ✅ `standing-calf-raise.gif` (Standing Calf Raise)
- ✅ `triceps-pushdown.gif` (Triceps Pushdown (Cable))

## Sumber gambar

`cable-crunch.gif`, `lat-pulldown.gif`, dan `shoulder-press-machine.gif`
dibuat dari foto 2 posisi di [free-exercise-db](https://github.com/yuhonas/free-exercise-db)
(dirilis sebagai public domain / Unlicense), dirangkai menjadi animasi.
