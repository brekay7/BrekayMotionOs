# Brekay MotionOS di Cloudflare

## Render Cloud tanpa komputer produksi

Buka [Render Cloud](https://brekaymotion.web.id/cloud) dan masuk dengan kata sandi studio. Tulis topik, pilih gaya dan durasi sampai dua menit, lalu pilih **Buat video**. Setelah tugas muncul di **Hasil render**, tab boleh ditutup. Buka halaman yang sama untuk memutar, mengunduh, mengedit, atau menghapus hasil. Periksa akurasi naskah AI sebelum publikasi. Untuk mengatur sendiri setiap adegan, tulis satu baris per adegan di **Naskah dan arahan adegan**. Pilih nomor adegan untuk meninjau gerak. Tentukan latar dari 33 pilihan atau biarkan otomatis. Mode **Otomatis** mendukung 2–5 orang per adegan dalam dialog dan 0–5 orang dengan narator tunggal atau tanpa narasi. **Satu pemeran** dan **Tanpa karakter** berlaku untuk seluruh video dan mengalihkan dialog ke narator tunggal.

Domain utama `brekaymotion.web.id` terhubung ke Worker `brekay-motionos` lewat Custom Domains. Gunakan [akses cadangan](https://brekay-motionos.gmbrekay.workers.dev/cloud) selama aktivasi DNS atau penerbitan sertifikat. Kedua alamat menggunakan penyimpanan yang sama dan memerlukan login terpisah. Pertahankan alamat workers.dev untuk koneksi mesin produksi.

Worker menerima satu tugas aktif. Alarm Durable Object SQLite `Studio` dengan nama `cloud` menjalankan tugas meskipun pengguna menutup tab. Workers AI menulis naskah bila diperlukan. Browser Run menjalankan sintesis suara, animasi Canvas, dan WebCodecs di halaman terisolasi. Keluaran berupa MP4 vertikal H.264 720 × 1280, 24 fps, dengan teks Indonesia dan audio AAC 48 kHz berisi SFX dan narasi opsional. Tersedia 64 gaya dalam tujuh koleksi dan lima profil pemeran ilustrasi. Profil kustom, Three.js, Blender, dan produksi 1080p tetap di studio utama.

### Riset dan Stickman

1. Coba topik *Apa perbedaan lubang stupa pada tiga teras melingkar di puncak Borobudur?* Pilih satu narator, 15 detik, tanpa karakter. Saat **Buat video** ditekan, Workers AI memilih dua subjek dari topik dan naskah. Hanya kata kunci yang dicari melalui API Wikipedia Indonesia, lalu Inggris jika diperlukan. Hindari memasukkan data sensitif. Untuk cerita privat pilih **Tanpa riset web + latar AI**. Mode tersebut masih memproses cerita di Cloudflare.
2. AI menerima kutipan untuk menyusun naskah otomatis dan merencanakan visual. Untuk fiksi, fakta dipakai sebagai detail lingkungan dan tindakan. Arahan latar manual diutamakan. Naskah sendiri tetap dipakai dan mode durasi penuh masih bisa menyisipkan dialog. **Riset** menunjukkan sumber, kutipan dan bagian yang dirujuk. Periksa kesesuaian sumber serta ketepatan fakta secara mandiri. Jika pencarian tidak cukup, sistem juga mencari dalam [176 kutipan dengan revisi tetap](../docs/licenses/wikipedia.md). Jika semua pencarian kosong, proses berhenti sebelum penulisan. **Latar bawaan tanpa riset web** juga melewati perencanaan visual AI.
3. Pratinjau awal adalah perkiraan dari kata dalam cerita. Saat render, AI memilih lokasi, cahaya, fokus, sisi kiri dan kanan, sudut dan perubahan visual. Canvas menggambar lapisan dari 11 lingkungan dan 59 elemen vektor. Objek dan lokasi yang relevan bisa muncul lagi. Bila kombinasi lapisan berulang, program merotasi sudut pandang. Adegan dapat berbagi latar untuk menjaga kesinambungan. **Edit** memuat rencana hasil sebelumnya untuk ditinjau. Render ulang dapat menghasilkan susunan baru.
4. **Stickman** menyediakan empat adaptasi Canvas Brekay. Coba *Nara menendang bola ke sawah dan Arga membantu mengambilnya* dengan **Cerita warna**. **Noir amber** memakai cahaya terarah, **TV retro** memakai pendar dan garis layar, **Papan tulis** menelusuri goresan berurutan berdasarkan panjang garis. Studio lokal juga menyediakan empat gaya ini dengan penentuan latar lokal berbasis kata kunci.
5. **Paket sutradara** menawarkan 20 tujuan storyboard A1–A10 dan B1–B10. JSON memuat waktu, ucapan, keadaan awal dan akhir, sumber, rencana kamera, tindakan, kontak dengan benda dan catatan sesuai profil. SRT memakai waktu per ucapan, atau waktu adegan untuk teks tanpa audio. Peringatan komposisi adalah saran tinjauan, khususnya bila cerita tetap di satu tempat. Mesin tujuan belum dijalankan. Tidak ada pengiriman data ke model video atau penyedia gambar berbayar.

#### Pemeriksaan lokal opsional

Integrasi mengacu pada [Stickman Video Director](https://github.com/doorlessai/stickman-video-director/tree/a51dfdf12ddbdf48eae3a9bed0aaaccbf0b2bb88) dan memakai pemeriksaan `depth` dari `b-staging.cjs` dengan [lisensi MIT](../docs/licenses/stickman-video-director.txt). Contoh video, audio, referensi dan dependensi dari repositori asal tetap di instalasi lokal terpisah. Cloudflare hanya memerlukan modul hasil build.

Untuk menyiapkan instalasi baru, ambil revisi di atas dan salin direktori `skills/directing-stickman-videos` beserta LICENSE ke `.agents/skills/directing-stickman-videos` di akar proyek. Di direktori skill jalankan `npm ci --ignore-scripts` dan `npm run doctor`. Dari akar proyek jalankan `node animation/verify-director.mjs storyboard.json video.mp4` dengan berkas unduhan. Pemeriksa memakai FFprobe dan modul staging asli untuk membandingkan panjang video, giliran suara, batas adegan dan metrik storyboard. Untuk profil B, pemeriksa juga memuat panduan `style-check` 9:16. Pemeriksaan struktur ini tetap perlu dilengkapi dengan melihat gerak dan mendengar audio aktual sebelum publikasi.

### Realism Cartoon

Di **Gaya visual → Realism Cartoon**, pilih salah satu dari empat gaya.

- **Kota sinematik** menampilkan jalan, kedai, kereta dan pantulan saat hujan. **Jelajah Medan** menambahkan unsur kota seperti angkot. Keduanya memakai lima karakter karton Brekay. Kamera mengikuti langkah dan beralih perlahan ke pembicara. Lampu, latar jauh dan bunga di depan memakai tingkat ketajaman berbeda. Saat hujan, pantulan mengikuti kaki dan riak di jalan. Coba naskah `Nara: Sore gini enaknya jalan. | Arga: Eh, mulai gerimis!` lalu `Arga: Sini, aku buka payung.` pada baris berikutnya.
- **Suasana → Otomatis · Ikuti cerita** mempertahankan cuaca hingga ada petunjuk baru. Untuk mengunci suasana sepanjang video, pilih pagi, siang, sore, malam, mendung, gerimis, hujan, badai atau kabut. **Edit** memuat pilihan terakhir.
- **Bedah laptop** dan **Bedah PC** memisahkan tujuh lapisan lalu merakitnya kembali. Garis penunjuk mengikuti komponen yang disebut dalam dialog. Satu pembawa acara atau dua pembicara tampil di sudut. Pilih **Tanpa karakter** untuk melihat perangkat saja. Pilihan ini mengalihkan dialog ke narator tunggal. Diagram ini menyederhanakan susunan perangkat dan tidak menunjukkan prosedur servis. Saat ada suara, pengolah audio menambahkan efek sesuai adegan seperti hujan, guntur atau bunyi klik.

Agar hemat waktu Browser Run, mesin menyimpan lapisan latar yang sudah diburamkan selama palet dan lokasi tetap sama. Setelah setiap gambar storyboard selesai, mesin melepas lapisan sementara. Takarir dan label produk memakai [Lilita One](../docs/licenses/lilita-one.txt) dari Fontsource, disajikan bersama aplikasi. Perubahan ini berlaku pada pratinjau dan render baru. Pilih **Edit** untuk merender ulang proyek lama.

#### Pratinjau Three.js lokal

Cloud menjalankan adaptasi Canvas Brekay dalam batas paket gratis. [Realism Cartoon karya Jhonsescobar](https://github.com/Jhonsescobar/realism-cartoon-by-jhonsescobar/tree/6221b2a7042e0ef79b10a6ab05cfce71598d02e5) tidak mencantumkan lisensi untuk mendistribusikan ulang kode dan asetnya pada revisi yang diuji. Templat asli tetap terpisah dari repositori Brekay dan Worker.

Pada instalasi baru, gunakan Node.js 22 atau lebih baru, Chrome atau Chromium dan FFmpeg. Atur variabel `CHROME` bila peramban tidak terdeteksi. Dari akar proyek, pasang salinan lokal sekali saja.

```sh
mkdir -p .qa .agents/skills
git clone https://github.com/Jhonsescobar/realism-cartoon-by-jhonsescobar.git .qa/realism-origin
git -C .qa/realism-origin checkout 6221b2a7042e0ef79b10a6ab05cfce71598d02e5
cp -R .qa/realism-origin/skills/realism-cartoon .agents/skills/
npm install --ignore-scripts --prefix .agents/skills/realism-cartoon/template
npm install --ignore-scripts --prefix .agents/skills/realism-cartoon/template-bedah-dan-kota
```

Di **Hasil render → Paket sutradara → Unduh arahan Three.js**, simpan `Brekay-Realism.json`. Unduh juga MP4 dari tugas yang sama sebagai `hasil.mp4` untuk memakai audionya. WAV dapat menggantikan MP4. Hilangkan argumen audio untuk memeriksa visual saja.

```sh
node animation/realism.mjs Brekay-Realism.json hasil.mp4
node animation/realism.mjs Brekay-Realism.json hasil.mp4 --pratinjau
```

Setiap perintah mencetak direktori kerja baru di `.qa/realism/studio-*/`. Perintah pertama menghasilkan gambar di `cek/brekay/`. Periksa gambar sebelum menjalankan perintah kedua untuk membuat draf 15 fps setengah resolusi di `hasil/brekay-pratinjau.mp4`. Sesuai panduan skill, tunggu persetujuan draf sebelum menjalankan `node render.mjs brekay` dari direktori draf untuk hasil penuh.

Kota sinematik memakai waktu adegan, pemeran, gerak dasar, cuaca dan intensitas audio untuk gerak mulut. Tiga pilihan lain menyesuaikan durasi adegan bawaan dengan takarir dan audio Brekay. Komposisi dan rupa karakter dapat berbeda dari Cloud. Periksa tulisan, merek dan izin aset Medan sebelum publikasi.

### Kisalora 2.5D

`toon.js` merencanakan aksi, benda dan pelaku dari naskah dan arahan editor. `orbit.js` memproyeksikan set Brekay dari posisi kamera 3D. Mode **Ikuti cerita · Set 3D** mempertahankan nilai `orbit` agar proyek lama tetap bisa dibuka. Kamera menahan sudut terakhir selama dialog dan berputar paling jauh 14° per gerakan mengikuti aksi. Pratinjau, storyboard, sampul dan ekspor menggunakan rencana kamera yang sama.

Mode ini melewati pengiriman gambar WebP dan memakai satu Canvas bersama pemeran dan takarir. Pratinjau, storyboard dan sampul berjalan di perangkat pengguna. Ekspor memakai sesi Browser Run yang sama dengan sintesis suara. Mode bersuara menyertakan efek langkah dan benda pada waktu interaksi. Mode tanpa suara narator mempertahankan SFX standar.

Aksi otomatis mengandalkan kosakata Indonesia dan satu benda utama per aksi. Gunakan arahan manual untuk kalimat ambigu. Adegan edukasi yang memakai ilustrasi khusus tetap menggunakan gambar sesuai materi. Pose dan latar yang berasal dari studio utama dapat berbeda dari Render Cloud.

Topik, naskah, dan video mode cloud disimpan di Cloudflare hingga dihapus. Maksimal delapan hasil termasuk tugas gagal. Unduh salinan sebelum menghapus. Kunci provider, berkas lokal dan model studio utama tidak diperlukan. Mode ini tidak mengaktifkan Containers, R2 atau langganan baru.

Pada Workers Free, [Browser Run](https://developers.cloudflare.com/browser-run/limits/) menyediakan 10 menit waktu browser per akun per hari dan [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) 10.000 neuron per hari. Durasi penggunaan browser berbeda dari durasi video. Batas Workers dan Durable Objects juga berlaku. Jika kuota habis, tunggu hingga diatur ulang. Mesin berjalan sesuai permintaan.

## Dialog dan narasi bahasa Indonesia

Video baru di panel memakai **Mode suara → Dialog karakter**. Tulis topik dan biarkan naskah kosong agar AI membuat percakapan. Pilih **Suara tiap karakter** untuk mencoba sepuluh suara lewat tombol **Dengar**. Arga, Nara, Damar, Alya dan Wira selalu memakai suara yang berbeda. Memilih suara yang sudah digunakan akan menukar suara dua karakter. Pilihan disimpan bersama video dan dipulihkan saat memilih **Edit**. Memutar sampel tidak memakai kuota Browser Run.

### Gaya bicara

**Santai** aktif untuk video baru dengan dialog atau narator tunggal. AI memakai bahasa percakapan dan mengatur intonasi sesuai tanda baca, emosi, serta ucapan sebelumnya. **Formal** memakai bahasa baku dan intonasi lebih terukur. Naskah yang ditulis sendiri tetap utuh. Perubahan gaya juga berlaku untuk tombol **Dengar**. Sepuluh sampel Santai tersedia di `cloudflare/samples` dan diputar tanpa sintesis ulang.

Untuk video baru di panel, Arga memakai suara Bima dan Nara memakai Laras. Atur sesuai kebutuhan melalui **Suara tiap karakter**. Saat memilih **Edit**, video yang sudah memiliki pengaturan suara tetap memakai pilihan tersimpan. Render ulang untuk mendapatkan MP4 tanpa label nama.

### Durasi dan jeda

**Durasi penuh · Dialog otomatis** adalah ritme bawaan untuk dialog karakter. Untuk video dua menit, pilih **2 menit**, isi topik dan kosongkan naskah. AI merancang alur, mengukur waktu bicara setiap tokoh dan melanjutkan cerita sampai pas 2.880 frame pada 24 fps. Jumlah adegan dan giliran bicara mengikuti hasil sintesis suara. Jeda yang dijadwalkan berkisar 85–245 milidetik dalam satu adegan dan 185–360 milidetik saat berganti adegan. Jeda alami di dalam ucapan bisa berbeda.

Naskah manual bisa menjadi dasar cerita. Gunakan satu baris per adegan, hingga 64 baris untuk dua menit. AI menjaga urutan baris asli dan bisa menyisipkan percakapan sebelum penutup. Jika ucapan melebihi durasi, ringkas naskah lewat **Edit**. Bila waktu yang tersisa terlalu sempit untuk sebuah percakapan, AI bisa menambahkan satu reaksi singkat. Periksa hasilnya sebelum menerbitkan.

Dua ritme lain memakai jumlah baris tetap seperti pada tabel. **Ikuti panjang naskah** mengakhiri video setelah dialog selesai sehingga hasil bisa lebih pendek. **5 detik per adegan** mempertahankan durasi pilihan dengan lima detik untuk setiap baris. Kalimat singkat bisa menyisakan jeda panjang. Kedua pilihan mempertahankan naskah manual tanpa menambah dialog.

| Durasi pilihan | Baris naskah | Maksimal giliran bicara |
| --- | ---: | ---: |
| 15 detik | 3 | 6 |
| 30 detik | 6 | 12 |
| 1 menit | 12 | 24 |
| 1½ menit | 18 | 36 |
| 2 menit | 24 | 48 |

Untuk naskah manual, buka **Naskah dan arahan adegan → Isi contoh dialog**. Tulis satu atau dua ucapan per baris. Usahakan 3–5 kata pendek per giliran dan maksimal 95 karakter per baris termasuk nama. Tanpa nama, pemeran utama dan satu teman bergantian. Contoh berikut melibatkan tiga tokoh.

```text
Nara: Itu pohon yang tadi, kan? | Arga: Lho, kita muter lagi?
Damar: Hei, kalian! Lewat sini! | Nara: Eh, itu suara Damar!
Damar: Kok lama banget? | Arga: Kita tadi keliling dulu.
```

AI menulis hingga enam adegan sekaligus dan memakai hingga empat adegan sebelumnya sebagai konteks. Saat mengekspor, Cloudflare memproses video tiap sepuluh detik dalam satu sesi. Persentase kemajuan muncul di hasil render. Video panjang dengan banyak dialog bisa menghabiskan sebagian besar kuota gratis harian.

Nama pembicara tetap tersedia di editor untuk mengatur suara dan emosi. Pratinjau dan video menampilkan teks ucapan tanpa label nama. Atur emosi pembicara dan penjawab lewat menu bernama masing-masing. Gerak alis, mata, kepala dan tangan mengikuti emosi dan tekanan suara. Pendengar melirik pembicara, mengangguk atau menunjukkan reaksi terkejut. Pratinjau memperkirakan waktu bicara. Di MP4, pergantian pembicara dan takarir mengikuti waktu audio setiap ucapan, sementara bukaan mulut mengikuti amplitudo suara. Pratinjau dan video baru tidak menampilkan nomor adegan di bagian atas.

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
2. Unggah enam modul ES dari `.qa/cloudflare/` melalui Cloudflare Workers API. Gunakan `worker.mjs` sebagai modul utama bersama `ui.mjs`, `cloud.mjs`, `research.mjs`, `browser.mjs` dan `program.mjs`. Gunakan tanggal kompatibilitas `2025-11-01`, binding `STUDIO` ke Durable Object kelas `Studio`, `BROWSER` bertipe `browser`, dan `AI` bertipe `ai`. Untuk pemasangan awal gunakan migrasi `new_sqlite_classes` dengan tag `v1`. Saat memperbarui, pertahankan namespace dan kedua secret yang ada.
3. Untuk pemasangan baru, buat dua nilai acak berbeda dengan sedikitnya 30 byte entropi. Simpan kata sandi pemilik di pengelola kata sandi dan kunci penghubung sebagai satu baris di `.env.renderer` dengan izin 0600. Masukkan SHA-256 heksadesimal masing-masing nilai tanpa baris baru sebagai secret Worker `OWNER_DIGEST` dan `RENDER_DIGEST`. Rahasiakan juga kedua digest. Mengganti secret pemilik sekaligus membatalkan sesi lama.
4. Sesuaikan nama host HTTPS di `renderer.py` bila memakai nama Worker lain. Aktifkan workers.dev tanpa URL pratinjau. Pastikan `GET /api/state` tanpa sesi ditolak dengan 401, lalu uji login, proyek dan pemutaran video.

Sesi pemilik berlaku 12 jam. Gunakan **Keluar dari studio** setelah selesai. Jangan menyimpan kunci atau berkas akses dalam Git.
