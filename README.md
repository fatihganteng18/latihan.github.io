# Rutinku 2027

## Pasang di HP (PWA butuh HTTPS)
1. Ekstrak zip. Unggah **semua file** ke GitHub Pages (Settings > Pages), Netlify Drop, atau hosting statis lain.
2. Buka alamatnya di HP.
   - Android (Chrome): menu ⋮ > "Instal aplikasi" / "Tambahkan ke layar utama".
   - iPhone (Safari): Bagikan > "Tambah ke Layar Utama".
3. Di menu Atur, ketuk "Aktifkan Suara & Notifikasi", lalu "Uji alarm".

Coba di laptop: `python3 -m http.server 8000`, lalu buka http://localhost:8000

## Dipakai orang lain
Bagikan link aplikasinya. Tiap orang mengubah jadwal di Atur > Ubah jadwalku. Data tersimpan di HP masing-masing.
Jam pulang (15.00/17.00), jam olahraga, dan jam belajar Selasa/Kamis masih tetap.

## Batasan
- Alarm hanya andal saat aplikasi terbuka dan layar menyala. Pakai alarm HP untuk bangun.
- File .ics berisi jadwal hari sekolah normal; hari libur tidak dikecualikan. Impor sekali saja.
- Data ada di localStorage. Unduh cadangan secara berkala.

## Asumsi yang bisa diubah (schedule.js)
- Pulang 15.00: olahraga 15.30–16.40. Pulang 17.00: olahraga 15.15–16.25.
- Belajar akhir pekan mulai 08.00, 90 menit.
- Streak: minimal 80% checklist, plus minimal 2 set di hari olahraga (atau berhenti karena gejala).
