# Brekay MotionOS di Cloudflare

Worker menyajikan dasbor, autentikasi, dan aset antarmuka. Satu Durable Object SQLite bernama kelas `Studio` meneruskan permintaan pemilik ke mesin produksi. Teks, kunci API, dan media tidak ditulis ke penyimpanan Durable Object. Mesin produksi mengambil tugas lewat HTTPS keluar, hanya untuk rute Brekay yang diizinkan. Hasil video, profil, dan model tetap pada mesin itu.

## Menyalakan studio

Jalankan `python -m motionos.studio` dari direktori proyek. Pada mesin yang sudah dipasangkan, berkas lokal `.env.renderer` membuat server 127.0.0.1 port 3000 otomatis menjalankan satu penghubung. Saat menggunakan pintasan desktop, server yang sama akan dijalankan. Putuskan koneksi dengan menghentikan server. Jangan menjalankan dua penghubung sekaligus.

Saat komputer produksi tidur atau berhenti, Worker tetap melayani halaman masuk. Pratinjau bergerak, riwayat, narasi, dan render memerlukan mesin aktif. Permintaan yang mengubah data tidak diulang otomatis. Periksa antrean sebelum mengulang render berbayar setelah gangguan koneksi.

## Memperbarui Worker

1. Jalankan `python cloudflare/build.py` dengan FFmpeg terpasang. Hasilnya adalah modul ES `.qa/cloudflare/worker.mjs` dan `.qa/cloudflare/ui.mjs`.
2. Unggah keduanya sebagai modul JavaScript melalui Cloudflare Workers API. Gunakan `worker.mjs` sebagai main module dan bind `STUDIO` ke Durable Object kelas `Studio`. Untuk pemasangan awal, gunakan migrasi `new_sqlite_classes` dengan tag `v1`. Pembaruan mempertahankan binding dan secret yang sudah ada.
3. Untuk pemasangan baru, buat dua nilai acak berbeda dengan sedikitnya 30 byte entropi. Simpan kata sandi pemilik di pengelola kata sandi dan kunci penghubung sebagai satu baris di `.env.renderer` dengan izin 0600. Masukkan SHA-256 heksadesimal masing-masing nilai tanpa baris baru sebagai secret Worker `OWNER_DIGEST` dan `RENDER_DIGEST`. Rahasiakan juga kedua digest. Mengganti secret pemilik sekaligus membatalkan sesi lama.
4. Sesuaikan nama host HTTPS di `renderer.py` bila memakai nama Worker lain. Aktifkan workers.dev tanpa URL pratinjau. Pastikan `GET /api/state` tanpa sesi ditolak dengan 401, lalu uji login, proyek dan pemutaran video.

Sesi pemilik berlaku 12 jam. Gunakan **Keluar dari studio** setelah selesai. Jangan menyimpan kunci atau berkas akses dalam Git.
