# LaporPemeliharaan

Aplikasi web sederhana berbahasa Indonesia untuk mencatat pekerjaan pemeliharaan distribusi listrik.

## Menjalankan aplikasi

Tidak memerlukan instalasi atau server. Buka `index.html` di browser, atau gunakan ekstensi server lokal editor Anda.

## Fitur

- Form laporan dengan tanggal, petugas, lokasi, gardu/penyulang, uraian, dan status pekerjaan.
- Pilihan radio untuk 31 jenis pekerjaan yang disediakan, dengan pencarian jenis pekerjaan.
- Daftar laporan, pencarian, ringkasan status, dan hapus laporan.
- Data disimpan pada `localStorage` browser di perangkat yang digunakan.
- Tata letak responsif untuk ponsel dan desktop.

## Catatan

Ini adalah prototipe frontend tanpa backend atau sinkronisasi antarperangkat. Data tersimpan hanya pada browser/perangkat lokal. Hindari memasukkan data sensitif sebelum aplikasi dilengkapi autentikasi dan penyimpanan server.

## Pilihan jenis pekerjaan

Daftar jenis pekerjaan berada di array `WORK_TYPES` pada `app.js` dan dapat disesuaikan bila terdapat istilah resmi yang berbeda.
