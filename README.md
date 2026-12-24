# Papan Informasi Digital Masjid Al-Iman

| File | Fungsi |
|---|---|
| `index.html` | Layar TV (baca data tiap 60 detik) |
| `login.html` | Pintu masuk, pilih role + PIN |
| `bendahara.html` | Input infaq (PIN bendahara/admin) |
| `admin.html` | Pengaturan (PIN admin) |
| `assets/infaq.js` | Menu infaq bersama (admin & bendahara) |
| `assets/config.js` | URL Web App Apps Script |
| `apps-script/Code.gs` | Backend di Google Spreadsheet |

## 1. Spreadsheet
1. Buat Google Sheet **baru**, buka Extensions > Apps Script.
2. Project Settings: time zone Jakarta. Tambahkan Script Properties `ADMIN_PIN` dan `BENDAHARA_PIN` (minimal 6 karakter, berbeda).
3. Paste `Code.gs`. Buat file skrip baru, paste `DataAwal.gs` (dikirim terpisah).
4. Jalankan `setupSheets`, izinkan akses.
5. Deploy > New deployment > Web app. Execute as **Me**, access **Anyone**.
6. Salin URL `/exec`.

## 2. GitHub Pages
1. Isi `assets/config.js` dengan URL tadi.
2. Buat repo baru, lalu "uploading an existing file": seret semua isi folder ini.
3. Settings > Pages > Deploy from a branch > `main` / `(root)`.

## 3. Setelah online
- Buka `admin.html`, isi **saldo awal** infaq yang sebenarnya.
- Jadwal, agenda, dan panitia diedit langsung di Sheet.
- Tanggal Sheet `JADWAL` ditulis `YYYY-MM-DD`; pemberi takjil dipisah `;`.
- Mengubah `Code.gs`: Deploy > Manage deployments > Edit > New version (URL tetap).

## Catatan
- Data yang tampil di TV (termasuk nama) bisa dibaca siapa pun yang tahu URL Web App.
- Riwayat infaq hanya terkirim setelah PIN benar.
- Setelah 10 PIN salah, semua penulisan terkunci sekitar 10 menit.
