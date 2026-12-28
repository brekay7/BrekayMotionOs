# Brekay MotionOS di Cloudflare

## Render Cloud tanpa komputer produksi

Buka [Render Cloud](https://brekaymotion.web.id/cloud) dan masuk dengan kata sandi studio. Tulis topik, pilih gaya dan durasi 15 atau 30 detik, lalu pilih **Buat video**. Setelah tugas muncul di **Hasil render**, tab boleh ditutup. Buka halaman yang sama untuk memutar, mengunduh, mengedit, atau menghapus hasil. Periksa akurasi naskah AI sebelum publikasi. Untuk mengatur sendiri setiap adegan, tulis satu baris per lima detik di **Naskah dan arahan adegan**. Pilih nomor adegan untuk meninjau gerak. Tentukan latar dari 33 pilihan atau biarkan otomatis. Mode **Otomatis** mendukung 2–5 orang per adegan dalam dialog dan 0–5 orang dengan narator tunggal atau tanpa narasi. **Satu pemeran** dan **Tanpa karakter** berlaku untuk seluruh video dan mengalihkan dialog ke narator tunggal.

Domain utama `brekaymotion.web.id` terhubung ke Worker `brekay-motionos` lewat Custom Domains. Gunakan [akses cadangan](https://brekay-motionos.gmbrekay.workers.dev/cloud) selama aktivasi DNS atau penerbitan sertifikat. Kedua alamat menggunakan penyimpanan yang sama dan memerlukan login terpisah. Pertahankan alamat workers.dev untuk koneksi mesin produksi.

Worker menerima satu tugas aktif. Alarm Durable Object SQLite `Studio` dengan nama `cloud` menjalankan tugas meskipun pengguna menutup tab. Workers AI menulis naskah bila diperlukan. Browser Run menjalankan sintesis suara, animasi Canvas, dan WebCodecs di halaman terisolasi. Keluaran berupa MP4 vertikal H.264 720 × 1280, 24 fps, dengan teks Indonesia dan audio AAC 48 kHz berisi SFX dan narasi opsional. Tersedia 53 gaya dalam empat koleksi dan lima profil pemeran ilustrasi. Profil kustom, Three.js, Blender, dan produksi 1080p tetap di studio utama.

Topik, naskah, dan video mode cloud disimpan di Cloudflare hingga dihapus. Maksimal lima hasil termasuk tugas gagal. Unduh salinan sebelum menghapus. Kunci provider, berkas lokal dan model studio utama tidak diperlukan. Mode ini tidak mengaktifkan Containers, R2 atau langganan baru.

Pada Workers Free, [Browser Run](https://developers.cloudflare.com/browser-run/limits/) menyediakan 10 menit waktu browser per akun per hari dan [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) 10.000 neuron per hari. Durasi penggunaan browser berbeda dari durasi video. Batas Workers dan Durable Objects juga berlaku. Jika kuota habis, tunggu hingga diatur ulang. Mesin berjalan sesuai permintaan.

## Dialog dan narasi bahasa Indonesia

Video baru di panel memakai **Mode suara → Dialog karakter**. Tulis topik dan biarkan naskah kosong agar AI membuat percakapan. Pilih **Suara tiap karakter** untuk mencoba sepuluh suara lewat tombol **Dengar**. Arga, Nara, Damar, Alya dan Wira selalu memakai suara yang berbeda. Memilih suara yang sudah digunakan akan menukar suara dua karakter. Pilihan disimpan bersama video dan dipulihkan saat memilih **Edit**. Memutar sampel tidak memakai kuota Browser Run.

Untuk mengarahkan dialog sendiri, buka **Naskah dan arahan adegan → Isi contoh dialog**. Tulis tiga baris untuk 15 detik atau enam baris untuk 30 detik. Tiap baris berdurasi lima detik dengan satu atau dua giliran bicara. Gunakan 3–5 kata pendek per giliran dan maksimal 95 karakter per baris termasuk nama. Tanpa nama, pemeran utama dan satu teman bergantian. Contoh video 15 detik berikut melibatkan tiga tokoh.

```text
Nara: Hujan lagi? | Arga: Tenang, sebentar lagi reda.
Arga: Lihat ke langit! | Nara: Wah, ada pelangi!
Nara: Kita ke sana, yuk! | Damar: Ayo, ikuti aku!
```

Nama pembicara tampil bersama takarir. Hanya ucapannya yang dibacakan. Atur emosi pembicara dan penjawab lewat menu bernama masing-masing. Gerak alis, mata, kepala dan tangan mengikuti emosi, termasuk reaksi pendengar. Pratinjau memperkirakan waktu bicara. Di MP4, pergantian pembicara dan takarir mengikuti waktu audio setiap ucapan, sementara bukaan mulut mengikuti amplitudo suara. Pratinjau dan video baru tidak menampilkan nomor adegan di bagian atas.

Untuk narasi tunggal, pilih nama narator pada **Mode suara** dan tekan **Dengar contoh**. **Tanpa narasi** mempertahankan SFX dan melewati sintesis suara. Video lama tetap sama sampai dirender ulang.

Dalam mode otomatis, Workers AI menyarankan emosi untuk tiap kalimat naskah yang dibuatnya. Tanda baca dan kata kunci Indonesia memberi petunjuk tambahan, termasuk untuk naskah manual. Arahkan sendiri lewat **Naskah dan arahan adegan**. Pilihan per ucapan diutamakan, kemudian pilihan seluruh video, lalu penafsiran otomatis. Pilih salah satu dari netral, penasaran, ceria, antusias, takjub, tenang, serius dan sedih. Sistem menyesuaikan kecepatan pembacaan, tinggi nada, tekanan dan jeda. Hasilnya bisa berbeda antarprofil. Tinjau pengucapan nama dan singkatan sebelum publikasi.

Untuk narator tunggal, gunakan sekitar 8–11 kata pendek per baris. Jika kalimat terlalu panjang untuk dibacakan dengan jelas, pilih **Edit** dan ringkas baris yang ditandai. Render dengan VO tidak akan diam-diam disimpan tanpa narasi. Volume SFX mengecil saat ada ucapan.

### Mesin suara dan privasi

Halaman Browser Run mengunduh aset publik dari Hugging Face dan jsDelivr saat merender dengan VO. Hanya berkas pada versi tetap di `speech-assets.json` yang dimuat. Setiap unduhan diperiksa terhadap SHA-256 sebelum dipakai. Naskah dan audio tidak dikirim ke penyedia aset. Tidak ada kunci API suara, langganan, atau pengalihan ke penyedia berbayar. Unduhan, sintesis dan enkode menggunakan waktu Browser Run. Durasi dapat bertambah jika jaringan lambat. Saat kuota habis, tunggu kuota berikutnya.

Suara memakai [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) dari Supertone dengan [denoiser yang dikuantisasi](https://huggingface.co/open-world-group/Supertonic-3-ONNX), [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) dan [encoder AAC Mediabunny](https://mediabunny.dev/guide/extensions/aac-encoder). Ikuti [lisensi OpenRAIL-M](../docs/licenses/supertonic-3.txt) dan nyatakan bahwa suara dibuat AI saat berbagi video.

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
