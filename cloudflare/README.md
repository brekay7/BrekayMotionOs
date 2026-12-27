# Brekay MotionOS di Cloudflare

## Render Cloud tanpa komputer produksi

Buka [Render Cloud](https://brekaymotion.web.id/cloud) dan masuk dengan kata sandi studio. Tulis topik, pilih gaya dan durasi 15 atau 30 detik, lalu pilih **Buat video**. Setelah tugas muncul di **Hasil render**, tab boleh ditutup. Buka halaman yang sama untuk memutar, mengunduh, mengedit, atau menghapus hasil. Periksa akurasi naskah AI sebelum publikasi. Untuk mengatur sendiri setiap adegan, tulis satu baris per lima detik di **Naskah dan arahan adegan**. Pilih nomor adegan untuk meninjau gerak. Tentukan latar dari 33 pilihan atau biarkan otomatis. Dalam mode **Otomatis**, pilih 0–5 orang per baris jika hasil tafsiran naskah kurang tepat. Mode **Satu pemeran** dan **Tanpa karakter** berlaku untuk seluruh video.

Domain utama `brekaymotion.web.id` terhubung ke Worker `brekay-motionos` lewat Custom Domains. Gunakan [akses cadangan](https://brekay-motionos.gmbrekay.workers.dev/cloud) selama aktivasi DNS atau penerbitan sertifikat. Kedua alamat menggunakan penyimpanan yang sama dan memerlukan login terpisah. Pertahankan alamat workers.dev untuk koneksi mesin produksi.

Worker menerima satu tugas aktif. Alarm Durable Object SQLite `Studio` dengan nama `cloud` menjalankan tugas meskipun pengguna menutup tab. Workers AI menulis naskah bila diperlukan. Browser Run menjalankan animasi Canvas dan WebCodecs pada halaman terisolasi tanpa memuat situs eksternal. Keluaran berupa MP4 vertikal H.264 720 × 1280, 24 fps, dengan SFX AAC dan teks Indonesia. Tersedia 53 gaya dalam empat koleksi dan lima profil pemeran ilustrasi. Voice-over, profil kustom, Three.js, Blender, dan produksi 1080p tetap di studio utama.

Topik, naskah, dan video mode cloud disimpan di Cloudflare hingga dihapus. Maksimal lima hasil termasuk tugas gagal. Unduh salinan sebelum menghapus. Kunci provider, berkas lokal dan model studio utama tidak diperlukan. Mode ini tidak mengaktifkan Containers, R2 atau langganan baru.

Pada Workers Free, [Browser Run](https://developers.cloudflare.com/browser-run/limits/) menyediakan 10 menit waktu browser per akun per hari dan [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) 10.000 neuron per hari. Durasi penggunaan browser berbeda dari durasi video. Batas Workers dan Durable Objects juga berlaku. Jika kuota habis, tunggu hingga diatur ulang. Mesin berjalan sesuai permintaan.

## Studio utama dengan mesin produksi

Worker memakai instans `Studio` bernama `main` untuk meneruskan permintaan pemilik melalui HTTPS keluar dari mesin produksi. Hanya rute Brekay yang diizinkan. Instans ini tidak menyimpan teks, kunci API, atau media. Hasil produksi penuh dan profil tetap di mesin tersebut.

Jalankan `python -m motionos.studio` dari direktori proyek. Pada mesin yang sudah dipasangkan, berkas lokal `.env.renderer` membuat server 127.0.0.1 port 3000 otomatis menjalankan satu penghubung. Saat menggunakan pintasan desktop, server yang sama akan dijalankan. Putuskan koneksi dengan menghentikan server. Jangan menjalankan dua penghubung sekaligus.

Saat komputer produksi tidur atau berhenti, halaman awal mengarahkan pemilik ke Render Cloud jika mesin tidak terhubung. Pratinjau dan riwayat studio utama memerlukan mesin aktif. Permintaan yang mengubah data tidak diulang otomatis. Periksa antrean sebelum mengulang render berbayar setelah gangguan koneksi.

## Memperbarui Worker

1. Jalankan `npm ci --ignore-scripts`, pasang `requirements-film.txt` dan FFmpeg, lalu jalankan `python cloudflare/build.py` dan `node --test tests/cloud.test.mjs`. Jangan unggah isi proyek, berkas akses atau direktori `.qa` secara keseluruhan.
2. Unggah lima modul ES dari `.qa/cloudflare/` melalui Cloudflare Workers API. Gunakan `worker.mjs` sebagai modul utama bersama `ui.mjs`, `cloud.mjs`, `browser.mjs` dan `program.mjs`. Gunakan tanggal kompatibilitas `2025-11-01`, binding `STUDIO` ke Durable Object kelas `Studio`, `BROWSER` bertipe `browser`, dan `AI` bertipe `ai`. Untuk pemasangan awal gunakan migrasi `new_sqlite_classes` dengan tag `v1`. Saat memperbarui, pertahankan namespace dan kedua secret yang ada.
3. Untuk pemasangan baru, buat dua nilai acak berbeda dengan sedikitnya 30 byte entropi. Simpan kata sandi pemilik di pengelola kata sandi dan kunci penghubung sebagai satu baris di `.env.renderer` dengan izin 0600. Masukkan SHA-256 heksadesimal masing-masing nilai tanpa baris baru sebagai secret Worker `OWNER_DIGEST` dan `RENDER_DIGEST`. Rahasiakan juga kedua digest. Mengganti secret pemilik sekaligus membatalkan sesi lama.
4. Sesuaikan nama host HTTPS di `renderer.py` bila memakai nama Worker lain. Aktifkan workers.dev tanpa URL pratinjau. Pastikan `GET /api/state` tanpa sesi ditolak dengan 401, lalu uji login, proyek dan pemutaran video.

Sesi pemilik berlaku 12 jam. Gunakan **Keluar dari studio** setelah selesai. Jangan menyimpan kunci atau berkas akses dalam Git.
