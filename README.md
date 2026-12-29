# Brekay MotionOS · Dashboard produksi web

Studio web untuk membuat video vertikal 30 detik dengan narasi AI bahasa Indonesia. Enam adegan menghasilkan MP4 1080 × 1920 pada 60 fps, takarir SRT dan trek WAV terpisah untuk suara, musik, dan efek.

![Studio produksi Brekay](docs/studio.jpg)

[Persiapan produksi](#persiapan-produksi) · [Masterplan](docs/BREKAY_MOTIONOS_MASTERPLAN.md) · [PRD](docs/PRD.md)

[Render Cloud](https://brekaymotion.web.id/cloud) membuat MP4 vertikal 720p hingga dua menit dengan suara Indonesia, teks dan SFX tanpa komputer produksi. Mode awal **Dialog karakter** memasangkan suara berbeda untuk Arga, Nara, Damar, Alya dan Wira. Dengan **Durasi penuh · Dialog otomatis**, AI mengukur panjang suara dan menambah percakapan sampai durasi pilihan terpenuhi. Isi topik untuk membuat percakapan otomatis atau tulis satu baris per adegan seperti `Nara: Itu suara apa? | Arga: Sepertinya petir.` Pilih **Suara tiap karakter** untuk mendengar dan menukar suara. **Emosi → Otomatis** mengikuti cerita dan bisa diubah per ucapan. Mode narator tunggal dan **Tanpa narasi** juga tersedia. Profil khusus dan penyedia suara eksternal ada di studio utama.

[Akses cadangan](https://brekay-motionos.gmbrekay.workers.dev/cloud) · [Panduan deployment Cloudflare](cloudflare/README.md)

## Riset dan Stickman

Di Render Cloud, **Riset web + latar AI per adegan** mencari bahan sebelum AI menulis cerita. Cek kutipan di **Hasil render → Riset**. Untuk materi privat pilih **Tanpa riset web + latar AI**. Pada **Gaya visual → Stickman** tersedia Cerita warna, Noir amber, TV retro dan Papan tulis. Di **Paket sutradara**, unduh storyboard JSON untuk salah satu dari 20 profil pengarahan atau takarir SRT sesuai waktu suara. Lihat [alur riset dan panduan Stickman](cloudflare/README.md#riset-dan-stickman) untuk contoh dan batasannya.

## Realism Cartoon

Pilih **Gaya visual → Realism Cartoon** di [Render Cloud](https://brekaymotion.web.id/cloud). **Kota sinematik** dan **Jelajah Medan** mengikuti perubahan cuaca dalam cerita. **Bedah laptop** dan **Bedah PC** memisahkan tujuh lapisan komponen lalu menyatukannya kembali. Untuk memakai templat Three.js asli di komputer produksi, unduh arahan dari **Paket sutradara** dan ikuti [panduan Realism Cartoon](cloudflare/README.md#realism-cartoon).

## Kisalora 2.5D

Di [Render Cloud](https://brekaymotion.web.id/cloud), pilih **Gaya visual → Kisalora 2.5D**. Gunakan **Ikuti cerita** untuk menyesuaikan latar secara otomatis. **Gang kampung** dan **Jalan kota** mempertahankan suasana lokasi saat cuaca berubah. Untuk menentukan latar sendiri, buka naskah, lalu pilih salah satu dari 11 latar Kisalora di baris adegan. Pilihan per adegan didahulukan.

Untuk mencoba, pilih **15 detik**, **Dialog karakter**, dan mode durasi penuh. Buka naskah dan tekan **Isi contoh dialog**. Dua teman berjalan ke warung, mengambil minuman, lalu menyerahkannya. Pilihan **Aksi**, **Benda**, dan **Pelaku** di setiap baris bisa mengganti interpretasi otomatis. Tokoh yang menyerahkan benda dan penerimanya harus hadir. Arah adegan tidak ikut dibacakan.

| Kamera Render Cloud | Penggunaan |
| --- | --- |
| Ikuti aksi | Kamera mendekat dan bergeser mengikuti pelaku dengan latar hasil render Kisalora. |
| Ikuti cerita · Set 3D | Kamera menjaga sudut saat dialog. Saat tokoh berjalan, berlari, menunjuk ke kiri atau kanan, mengoper benda, atau menendang bola, kamera bisa berputar sedikit mengikuti aksi. Gerakan dibatasi hingga 14° dan menjadi lebih kecil pada adegan pendek. |
| Gerak halus | Kamera bergeser perlahan di atas latar hasil render Kisalora. |

Buka **Storyboard dan sampul** untuk meninjau potongan naskah, memilih adegan, dan mengunduh gambar PNG vertikal. Jeda pratinjau untuk memilih bingkai lain. Klik **Edit** pada hasil render untuk meninjau naskah buatan AI. **Unduh naskah & judul** menyimpan JSON berisi waktu, aksi, dialog, profil pemeran, usulan judul dan caption.

Render Cloud menggabungkan hasil render latar 3D dengan karakter Brekay, gerak kamera, bayangan, cuaca, dan teks pendek. Sorotan kata mengikuti perkiraan waktu baca dalam durasi setiap ucapan. Adegan khusus seperti dasar laut dan tata surya tetap memakai ilustrasi Brekay dalam mode otomatis. Studio utama memakai latar yang sama dengan tata letak dan takarir studio.

Sebelas gambar latar dibuat menggunakan [Kisalora Animation](https://github.com/fxrnands/kisalora-animation/tree/31058025e978e15cd9c5fcf877bc8aa0b2926669). Hanya gambar hasil render yang disertakan sesuai [lisensi Kisalora](https://github.com/fxrnands/kisalora-animation/blob/31058025e978e15cd9c5fcf877bc8aa0b2926669/LICENSE). Pembuatan set baru memerlukan instalasi privat skill `animation-2-5d` dari repositori pembuatnya. Dashboard dapat dijalankan tanpa instalasi tersebut.

## Mengarahkan adegan

1. Pilih koleksi dan gaya. Studio utama memiliki 64 gaya berlatar dinamis dan delapan gaya klasik. Tekan **SFX** di pemutar untuk mendengar contoh efek suara. Tombol itu hanya mengatur pratinjau.
2. Pilih karakter dan narator. Di **Voice Studio → Emosi dan ekspresi**, pilih **Otomatis** untuk menyesuaikan intonasi, tempo, mimik, dan gerak dari kata kunci, tanda baca, serta posisi adegan. Pilihan manual mencakup Netral, Penasaran, Ceria, Antusias, Takjub, Tenang, Serius, dan Sedih.
3. Aktifkan **Tinjau naskah dulu** untuk mendengar setiap kalimat, mengatur emosi per adegan atau memadukan gaya. Pilih **Ikuti video** agar adegan ikut berubah saat gaya utama diganti. Saat disimpan, pilihan emosi otomatis dicatat sebagai arahan spesifik agar bisa dipakai lagi. Pilih **Otomatis** kembali untuk menghitung ulang setelah menyunting teks.
4. Render versi baru dan tinjau pelafalan, takarir, serta fakta. Unduh MP4 atau masing-masing trek dari **Proyek saya**.

Brekay mengatur percepatan dan perlambatan, jeda antarbaris judul, paralaks, cahaya, bayangan, jejak gerak dan transisi sesuai gaya. SFX stereo berupa gesekan kertas, ketukan kayu, bunyi kaca, klik, pop atau sapuan udara disintesis lokal mengikuti waktu gerak. Volume musik dan efek turun selama narasi. Lihat `storyboard.json` untuk waktu dan jenis efek pada setiap adegan.

Three.js dan Blender memakai animasi 3D berulang yang dirender sebelumnya. Frame transparan sudah disertakan sehingga pengguna tidak memerlukan Blender untuk membuat episode. Untuk membuat ulang aset, jalankan `python animation/build_loops.py threejs` dengan Chromium dan dependensi npm, atau `python animation/build_loops.py blender` dengan Blender 4.3 dan FFmpeg. Bersihkan hanya cache aset terkait di `.qa/blender/` jika mengubah adegan Blender. Jalankan `python -m motionos.webassets --only blender` atau ganti nama gaya untuk memperbarui contoh.

## Gaya, latar, dan gerak

Katalog dinamis memuat 3 gaya Brekay serta 17 interpretasi [Bang Motion](https://github.com/bangtutorial/bang-motion), 16 interpretasi [templat visual Remotion](https://www.remotion.dev/templates), dan 17 interpretasi [HyperFrames](https://github.com/heygen-com/hyperframes). Semua menggunakan Canvas milik Brekay. Katalog ini tidak memuat seluruh ekosistem templat atau menjalankan proyek pihak ketiga. Setiap gaya mengatur komposisi, warna dan gerak. Render Cloud juga memakai tipografi dan transisi dari katalog. Studio utama mempertahankan judul, takarir dan transisi khususnya.

Di studio utama pilih profil **Seluruh tubuh**, gerak aktif dan tampilan otomatis. Tokoh utama mempertahankan profilnya, sedangkan pemeran pendukung berasal dari koleksi ilustrasi. Arahan seperti “Nara berjalan sendiri”, “dua sahabat berbincang”, “mereka bertiga menunjuk pelangi” atau “lima anak melambai” mengatur jumlah dan gerak. Kata ganti seperti “mereka” dapat meneruskan kelompok terakhir. Pratinjau memakai ilustrasi sederhana. Saat render, profil utama memakai wajah dan kostum yang tersimpan. Mode potret dan gerak diam mempertahankan satu profil.

Untuk memilih pemeran dan latar per adegan, buka **Render Cloud → Naskah dan arahan adegan**. Untuk video dua menit penuh, pilih **2 menit** dan pertahankan ritme bawaan **Durasi penuh · Dialog otomatis**. Kosongkan naskah untuk membuat cerita dari topik. Jika ada naskah manual, AI bisa menambah dialog sebelum penutup dengan menjaga urutan baris asli. Pilih **Ikuti panjang naskah** untuk menghindari tambahan atau **5 detik per adegan** untuk tempo tetap. [Panduan durasi dan kuota gratis](cloudflare/README.md#durasi-dan-jeda) menjelaskan batas setiap mode. Pilih nomor untuk melihat adegan, lalu tentukan latar dan jumlah pemeran. Pilihan jumlah per adegan aktif dalam mode otomatis. Video lama perlu dirender ulang untuk memakai perubahan ini.

## Studio Karakter dan Voice Studio

Gunakan **2D · Ilustrasi** atau **3D · Clay** untuk karakter yang sama. Pilih **Seluruh tubuh** atau **Potret**. Profil lama mempertahankan tampilan potret. Mode 3D menghitung bentuk, cahaya, bayangan, dan rotasi kepala secara lokal. Versi lama yang belum memiliki pilihan dimensi menggunakan 2D.

Untuk menghubungkan ElevenLabs, buka **Pengaturan → ElevenLabs · Kelola API key** atau [formulir lokal](http://127.0.0.1:3000/#voices/eleven). Tempel kunci dan tekan **Hubungkan**. Studio memeriksa akses daftar suara. Pilih **Putuskan** untuk menghapus kunci dari memori server.

Pilih **Studio Karakter → Karakter baru**, atau duplikat salah satu dari empat profil awal. Atur rambut atau hijab, busana, ekspresi, kacamata, warna, posisi, ukuran, gerakan, serta adegan kemunculan. Pilih **Hanya suara** untuk menyembunyikan avatar. Saat render, gerakan mulut mengikuti tingkat suara per frame. Mode diam menonaktifkan animasi karakter.

Di **Pilih suara**, putar kalimat yang sama untuk beberapa narator. Bandingkan tiga hasil terakhir, ubah tempo dan nada, lalu pilih **Pakai di karakter → Simpan & pakai**. Nara memakai CosyVoice2 Indonesia dan referensi sintetis F2. Pilihan di **Voice Studio → Pakai di video** mengganti narasi tanpa mengubah profil di koleksi. Video baru mengikuti pilihan terakhir di peramban ini.

Server menyimpan koleksi di `outputs/.studio/characters.json` setelah ada perubahan. Setiap produksi menyimpan salinan pengaturan di `profile.json` dan manifest. Saat revisi, pilih **Versi ini** untuk mempertahankan tampilan dan suara lama. Salin folder `outputs` jika memindahkan riwayat dan koleksi. Paket sumber tidak memuat proyek atau kunci pribadi.

### Pilihan mesin

- **Google AI Studio** memakai [Gemini 3.8 Flash TTS](https://ai.google.dev/gemini-api/docs/speech-generation) dan 30 suara. Buka [Voice Studio → Google AI Studio](http://127.0.0.1:3000/#voices/google), tempel [API key](https://aistudio.google.com/apikey), lalu tekan **Hubungkan**. Alternatifnya, atur `GEMINI_API_KEY` di lingkungan server. Pemeriksaan awal membaca informasi model tanpa membuat audio. Narasi dan arahan emosi dikirim ke Google ketika mencoba suara atau merender. Perubahan emosi bisa memakai kuota baru. Perubahan tempo atau nada memakai ulang audio dasar yang tersimpan. Pilih **Putuskan** untuk menghapus kunci dari proses server. Kunci tidak ikut tersimpan di proyek.
- Supertonic 3 menyediakan lima suara pria dan lima wanita. Model berjalan lokal.
- [CosyVoice2 Indonesia](https://huggingface.co/Nugrozz/CosyVoice2-0.5B-id) memakai bobot Nugrozz berlisensi Apache 2.0 dan sepuluh sampel sintetis Supertonic 3 sebagai referensi tetap. Penyesuaian tempo dan nada memakai ulang rekaman mentah. Kalimat baru di CPU dapat memerlukan beberapa menit. Untuk instalasi baru di Linux x64, gunakan Python 3.12, GCC, G++, uv, dan FFmpeg. Setelah persiapan dasar, jalankan `python -m motionos.setup_cosy`. Pemasang memeriksa checksum sekitar 4,6 GB bobot, mengunduh [CosyVoice](https://github.com/QwenAudio/CosyVoice) dan [Matcha](https://github.com/shivammehta25/Matcha-TTS), serta memasang dependensi CPU di `.models/cosy-runtime`. Siapkan sekitar 10 GB ruang kosong.
- **Voice Studio → Eleven v4** menggunakan [Text to Dialogue](https://elevenlabs.io/docs/api-reference/text-to-dialogue/convert) dengan `eleven_v4` dan `id`. Hubungkan kunci di halaman lokal dengan izin daftar suara dan sintesis, atau siapkan `ELEVENLABS_API_KEY` di lingkungan server. Kunci yang dimasukkan lewat halaman lokal berlaku selama proses server aktif. Pilih suara dari 100 entri pertama atau masukkan Voice ID. Pengujian suara dan render mengirim teks ke ElevenLabs dan bisa memakai kredit. Draf tidak menjalankan sintesis. Periksa penggunaan di akun ElevenLabs.

## Phase 03 · Studio

Di panel Codex, pilih **+ → Desktop**. Buka Chrome di komputer Cloud dan ketik `http://127.0.0.1:3000/`. Alamat ini hanya dapat dijangkau dari komputer Cloud tersebut. Jika server sudah berhenti, buka pengelola berkas Cloud, masuk ke `/workspace`, lalu klik dua kali **Brekay MotionOS.desktop**. Pintasan menjalankan server lokal sesuai kebutuhan tanpa mengaktifkan akses jaringan luar. Selama mesin Cloud aktif, penulisan naskah, sintesis lokal dan render berlangsung di mesin yang sama. Produksi sehari-hari cukup melalui peramban.

1. **Studio** — ganti topik contoh atau gunakan **Acak ide**. Tambahkan hingga enam baris fakta di **Tambah catatan**. Setiap baris dapat memuat sampai 500 karakter.
2. **Gaya visual** — pilih koleksi, lalu pilih kartu gaya. Klik putar untuk melihat perkiraan gerak dari topik. Pada 64 gaya dinamis, latar mengikuti setiap kalimat naskah saat dirender. Delapan gaya klasik tetap menggunakan ilustrasi tematik.
3. **Generate video** — menghasilkan satu video vertikal 30 detik. Aktifkan **Tinjau naskah dulu** untuk membuat enam adegan yang bisa disunting sebelum render. Draf dapat disimpan sebagai versi tersendiri. Topik Bulan dan langit biru bawaan memakai naskah yang telah disunting jika kolom catatan kosong. Topik lain memakai Qwen3 lokal.
4. **Antrean** — periksa tahap produksi, batalkan pekerjaan atau ulangi pekerjaan yang gagal. Proses berjalan satu per satu selama server dan mesin aktif. Menutup tab tidak membatalkan pekerjaan. Setelah mulai ulang, server melanjutkan antrean tunggu dan menandai produksi yang terputus agar dapat dicoba lagi.
5. **Proyek saya** — cari versi, putar video per adegan dan unduh MP4, WAV, SRT atau JSON. Ubah judul dan narasi, lalu pilih **Render versi baru**. Judul terdiri dari 2–35 karakter. Tiap kalimat narasi berisi 3–15 kata, panjangnya 8–100 karakter dan diakhiri tanda baca. Pilih **Simpan draf baru** sebelum meninggalkan halaman jika ingin menyimpan edit tanpa merender.
6. **Pengaturan** — simpan gaya, suara, dan mode tinjauan awal untuk peramban tersebut. Nama Arga, Bima, Damar, Raka, dan Surya adalah nama tampilan untuk suara sintetis M4, M1, M2, M3, dan M5.

Periksa fakta dan dengarkan pengucapan sebelum membagikan hasil. AI tidak menelusuri sumber baru secara otomatis. Pemeriksaan teknis menilai berkas dan sinkronisasi audio. Studio tidak mengunggah video ke media sosial.

### Menjalankan salinan sendiri

Paket kode sumber berisi kode dan aset pratinjau. Instalasi mesin baru memerlukan dependensi dan model terpisah. Langkah ini hanya diperlukan saat memindahkan proyek. Siapkan dependensi sesuai bagian **Persiapan produksi** di bawah. Dari folder proyek, jalankan satu proses server dengan lingkungan Python aktif.

```sh
python -m motionos.studio
```

Buka `http://127.0.0.1:3000/` pada mesin yang menjalankan server. Untuk menyiapkan pintasan di mesin lain, atur direktori kerja ke folder proyek dan perintahnya ke `.venv/bin/python -m motionos.launcher` dengan jalur Python absolut. Server lokal ini dirancang untuk satu pemilik. Untuk akses dari jaringan lain gunakan gerbang dengan autentikasi, seperti pratinjau pribadi Cloud. Jangan mengekspos port aplikasi langsung ke internet. Hindari dua server dan render manual bersamaan pada folder yang sama. Riwayat antrean disimpan di `outputs/.studio/`. Hasil tersedia di `outputs/episode-*/film/vNNN/`.

Pratinjau ringan 450 × 800 pada 24 fps dan sepuluh sampel suara disertakan di `motionos/web/assets`. Untuk memperbaruinya setelah mengubah gaya, jalankan `python -m motionos.webassets`. Berkas `outputs/index.html` adalah galeri luring terpisah untuk meninjau hasil lama. Pembuatan video memerlukan server.

## Galeri luring · Produksi berulang

**Untuk menonton paket Brekay-MotionOS-Studio.zip sebelumnya**, ekstrak seluruh ZIP lalu buka [outputs/index.html](outputs/index.html) di peramban yang mendukung MP4 H.264 dan AAC. Pilih **Bandingkan gaya** untuk memutar dua versi dengan satu jalur suara. Tombol **Tinjau** membuka pemutar, navigasi enam adegan, kontrol per frame, dan unduhan. Semua berkas media harus tetap berada di direktori versi masing-masing. Tidak diperlukan akun atau pemasangan model untuk menonton.

| Proyek | Versi di paket Studio | Asal naskah dan visual |
| --- | --- | --- |
| [Kenapa bentuk Bulan berubah?](outputs/episode-kenapa-bentuk-bulan-berubah-9a3f73d/film/v003/review.html) | v003 · Orbital | Enam kalimat dikunci setelah pengecekan terhadap [NASA Science](https://science.nasa.gov/moon/moon-phases/) dan [Space Place](https://spaceplace.nasa.gov/moon-phases/en/). Ilustrasi berupa skema, ukuran dan jaraknya tidak berskala. |
| [Bulan dalam tipografi kinetik](outputs/episode-kenapa-bentuk-bulan-berubah-9a3f73d/film/v004/review.html) | v004 · Tipografi kinetik | Naskah, audio, dan takarir dari v003 dipertahankan. |
| [Kenapa langit berwarna biru?](outputs/episode-kenapa-langit-berwarna-biru-50cbdfa/film/v002/review.html) | v002 · Tipografi kinetik | Draf Qwen3 disunting berdasarkan [NASA Space Place](https://spaceplace.nasa.gov/blue-sky/en/). Contoh yang digunakan ada di [examples/langit/story.json](examples/langit/story.json). |

Setiap video berdurasi 30 detik dengan 1.800 frame, ukuran 1080 × 1920, narasi sintetis Indonesia Supertonic 3 M4, takarir tercetak, musik, dan efek suara. Halaman proyek mengindeks draf dan versi episode yang lolos pemeriksaan teknis. Pilot lama tetap memakai jalur produksi tersendiri. ZIP Studio hanya memuat keluaran ketiga video di atas beserta kode sumber, contoh, dan aset dasar.

### Persiapan produksi

Contoh ini memakai Linux x86-64, Python 3.12, Node.js 24, FFmpeg dengan libx264 serta AAC, dan FFprobe. Di dalam folder proyek, pasang dependensi satu kali.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-voice.txt
npm ci --ignore-scripts
python -m motionos.models
python -m unittest discover -s tests -v
```

Perintah `motionos.models` mengunduh model penulis Qwen3 4B Instruct 2507 Q4_K_M dan suara Supertonic 3 dari Hugging Face, sekitar 2,9 GB. Setiap berkas diperiksa terhadap [daftar SHA-256](library/weights.json). Gunakan `--only writer` atau `--only voice` jika diperlukan. Bobot dan dependensi tidak ikut dalam ZIP. Setelah pemasangan, proses produksi memakai CPU lokal. Baca [lisensi suara](docs/licenses/supertonic-3.txt). Pertahankan label penggunaan AI ketika membagikan hasil.

Untuk memakai ulang naskah dan audio yang sesuai, gunakan `--from-story` pada versi lengkap yang masih memiliki `voice/` dan `cues.json`. Jika mesin, emosi, atau teks berubah, sintesis ulang mungkin diperlukan. Rintisan proyek yang belum memiliki `outputs/` membuat direktori tersebut pada produksi pertama.

### Membuat episode

```sh
python -m motionos create "Kenapa bentuk Bulan berubah?"
python -m motionos create --from-story examples/langit/story.json
python -m motionos create "Bagaimana pelangi terbentuk?" --draft-only
```

- **Topik baru** memakai model lokal untuk menyusun enam adegan. Tambahkan `--notes fakta.txt` untuk menyediakan satu sampai enam baris catatan, masing-masing maksimal 500 karakter. Tambahkan `--seed 42` untuk mencoba variasi lain. Sistem tidak mencari sumber sendiri. Periksalah teks dan kecocokan judul dengan narasi. Pemeriksaan digit yang tidak ada dalam masukan hanya menangkap sebagian kesalahan.
- **Draf** berisi `story.json`, `script.md`, `storyboard.json`, bahan riset, dan sampul. Hapus opsi `--draft-only` untuk meneruskan produksi dalam satu perintah. Gunakan `--from-story` dengan berkas hasil revisi untuk menghindari penulisan ulang oleh model.
- **Gaya** otomatis memilih `orbital` hanya untuk topik dan catatan Bulan bawaan. Ilustrasinya khusus untuk urutan tersebut. `kinetic-typography` menggunakan animasi bentuk geometris dengan judul dan takarir dari naskah. Penyuntingan narasi pada gaya Orbital perlu mempertahankan urutan fakta yang digambarkan.
- **Suara** lokal tersedia dari M1 hingga M5 dan F1 hingga F5. Tambahkan `--voice M2` untuk mengganti pembicara. Sistem menyesuaikan tempo dalam batas tertentu. Jika rekaman tetap terlalu panjang, ringkas kalimat yang bersangkutan lalu gunakan kembali `story.json` yang telah diperbaiki.

### Merevisi satu adegan dan mengganti gaya

Pilih **Edit** pada sebuah adegan, ubah judul atau narasi, lalu pilih **Simpan revisi**. Tekan **Ekspor naskah** sebelum menutup tab. Pindahkan `story-revisi.json` ke direktori versi sumber agar pengaturan suara dan gaya diwarisi. Media dalam pemutar merupakan hasil render sebelumnya. Jalankan perintah berikut dari folder proyek untuk menghasilkan versi berikutnya.

```sh
asal=outputs/episode-kenapa-bentuk-bulan-berubah-9a3f73d/film/v003
python -m motionos create --from-story "$asal/story-revisi.json"
```

Untuk mengganti gaya dengan naskah asli, jalankan perintah ini.

```sh
python -m motionos create --from-story outputs/episode-kenapa-bentuk-bulan-berubah-9a3f73d/film/v003/story.json --style kinetic-typography
```

Versi baru masuk ke `outputs/episode-…/film/vNNN/`. Indeks diperbarui setelah produksi. Jalankan `python -m motionos.viewer` untuk membangunnya kembali. Perbandingan gaya tersedia saat berkas naskah dan campuran audio dua gaya sama persis. `outputs/.film-cache` menyimpan segmen yang sudah lolos pemeriksaan dan `outputs/.voices` menyimpan tiap rekaman. ZIP mengecualikan cache sehingga render pertama sesudah ekstraksi membuat ulang segmen visual. Hindari dua render bersamaan untuk segmen yang sama.

### Pemeriksaan sebelum tayang

`quality-report.json` memeriksa format, waktu, dekode frame, puncak audio, jalur audio terpisah, dan keselarasan audio hasil ekspor dengan sumber. Pergantian takarir dalam satu kalimat diperkirakan dari panjang teks dan durasi ucapan. Periksa pengucapan, ketepatan isi, perpindahan takarir, dan keterbacaan pada ponsel. Lulus uji teknis belum mencakup persetujuan editorial. Studio ini tidak mengunggah video atau mengakses akun kanal.

---

## Phase 02 · Pilot 30 detik

**Kok, gambar diam bisa bergerak?** Film edukasi vertikal pertama Brekay menjelaskan hubungan gambar diam, urutan, dan tempo melalui satu bola dan tumpukan kartu. Narasi sintetis berbahasa Indonesia menggunakan Supertonic 3, suara pria M4. Naskah dan arahan dibuat untuk pilot ini. Proyek tidak menghubungi akun media sosial.

## Render versi lengkap

Gunakan Python 3.12, Node.js 24, FFmpeg dengan libx264 dan FFprobe. Contoh ini memakai Linux x86-64. Dari folder proyek, jalankan perintah berikut.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-film.txt
npm ci --ignore-scripts
python -m motionos.master
python -m unittest discover -s tests -v
```

Hasil muncul di `outputs/brekay-pilot-001/film/vNNN/`. Paket ZIP Pilot menyertakan satu hasil jadi. Eksekusi berikutnya memilih direktori versi baru. Durasi setiap bagian diambil dari storyboard. Render yang terputus dapat dijalankan ulang dengan perintah yang sama. Bagian lengkap disimpan menurut identitas kode, parameter dan takarir di `outputs/.film-cache/`. Jalankan satu produksi pada satu waktu.

**Sumber utama** mencakup [dialog](pilot/dialogue.json), [gambar](motionos/stage.py), [render](motionos/film.py), [musik dan efek](motionos/score.py), dan [perakitan](motionos/master.py). Teks naskah terakhir ada di paket keluaran. Berkas `examples/pilot/storyboard.json` adalah rancangan Foundation yang memasok batas waktu keenam adegan. Film menggabungkan lima adegan grafis prosedural dan cuplikan Three.js dari `pilot/flip-reference.mp4`. Untuk merevisi cuplikan 3D, buat pratinjau Foundation baru lalu ganti berkas referensi dengan hasil yang disetujui. Render lengkap tidak memerlukan browser saat cuplikan sudah ada.

## Narasi lokal

Dua belas rekaman AI tersimpan di `pilot/voice/`. Model tidak diperlukan untuk memakai suara tersebut. Untuk merekam ulang, pasang `requirements-voice.txt` dan sediakan [Supertonic 3](https://huggingface.co/Supertone/supertonic-3/tree/3cadd1ee6394adea1bd021217a0e650ede09a323) di penyimpanan lokal dengan folder `onnx/` dan `voice_styles/` asli. Baca [lisensi](docs/licenses/supertonic-3.txt) dan pertahankan pengungkapan narasi AI saat membagikan hasil. Bobot model tidak disertakan.

```sh
python -m motionos.narrate /lokasi/supertonic-3 pilot/take-baru --preset M4
```

Dengarkan setiap kalimat dan cek durasinya sebelum mengganti WAV di `pilot/voice/`. Pertahankan nomor 00 sampai 11. Sinkronkan `text`, pelafalan opsional `say`, dan waktu dalam [dialog](pilot/dialogue.json). Mengedit tulisan saja tidak merekam ulang bunyi. Sistem menolak rekaman terlalu panjang. Untuk produksi ini, pengenalan ucapan otomatis digunakan sebagai pemeriksaan tambahan di luar proses render. Tinjauan produser tetap terpisah.

## Memeriksa hasil

Lihat MP4 dengan dan tanpa suara, serta `overview.jpg`, `joins.jpg`, dan `impacts.jpg` untuk menilai komposisi dan kontak. `quality-report.json` merekam hasil dekode dan perbandingan bunyi ekspor dengan sumber. Takarir sudah tercetak pada gambar. Berkas SRT tersedia untuk penyuntingan. Hindari menampilkan takarir dua kali. Unggahan dan persetujuan tidak dilakukan otomatis.

---

## Foundation · Pratinjau empat detik

Alat produksi lokal untuk menguji adegan **Gambar diam jadi gerak**. Kamera mendekati mesin kartu, lembaran berganti semakin cepat, lalu bola pada kartu memantul dalam ruang 3D. Pratinjau mencakup detik 8–12 dari storyboard 30 detik.

Buka [rencana induk](docs/BREKAY_MOTIONOS_MASTERPLAN.md), [PRD](docs/PRD.md), [brief pilot](examples/pilot/brief.yaml), atau [storyboard enam adegan](examples/pilot/storyboard.json).

## Menjalankan proyek

Diuji di Linux dengan Python 3.12, Node.js 24, Chromium, FFmpeg 7 dan FFprobe. Pastikan perintah `chromium`, `ffmpeg`, dan `ffprobe` tersedia. FFmpeg perlu encoder libx264 dan AAC. Sediakan setidaknya 512 MiB ruang kosong. Dari direktori yang berisi README ini, jalankan langkah berikut.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm ci --ignore-scripts
python -m motionos doctor
python -m motionos skills
python -m motionos validate examples/pilot
python -m motionos plan examples/pilot
python -m motionos preview examples/pilot
```

Instalasi memerlukan koneksi internet. Produksi berjalan lokal setelah dependensi tersedia. Playwright membuka Chromium tanpa antarmuka dengan SwiftShader dan hanya melayani modul serta font terdaftar dari disk. Gunakan kode proyek tepercaya. Jalankan satu render dalam satu waktu pada direktori keluaran yang sama.

Perintah `preview` mencetak lokasi berkas. Pada eksekusi pertama hasil berada di `outputs/brekay-pilot-001/flip/v001/`. Angka versi bertambah setiap percobaan. Untuk memeriksa ulang hasil pertama dan menjalankan pengujian, gunakan perintah berikut.

```sh
python -m motionos check outputs/brekay-pilot-001/flip/v001/preview.mp4
python -m unittest discover -s tests -v
```

Perintah mengembalikan kode keluar yang berbeda dari nol jika validasi atau pemeriksaan teknis gagal. Tanpa argumen direktori, `validate`, `plan`, dan `preview` otomatis memakai `examples/pilot`.

## Membaca hasil

| Keluaran | Penggunaan |
| --- | --- |
| `preview.mp4` | Video H.264 vertikal 1080 × 1920, 60 fps, 240 frame, audio AAC stereo 48 kHz |
| `production-plan.md` | Naskah sementara, arahan enam adegan, dan panduan skill untuk produser |
| `music.wav`, `effects.wav`, `soundtrack.wav` | Musik, efek sintetis, dan campuran empat detik, masing-masing 192.000 sampel per kanal |
| `frames.jpg` | Lembar 18 gambar hasil dekode dalam urutan waktu, termasuk lima gambar di sekitar tiap kontak |
| `quality-report.json` | Format, ketepatan waktu, puncak audio, frame berulang, dan status tinjauan manusia |
| `manifest.json` | Versi proyek, status, masukan visual, jumlah frame yang digunakan kembali, durasi, versi skill, dan biaya penyedia |
| `animation/`, `skills/`, YAML dan JSON proyek | Salinan sumber kreatif saat produksi. Pertahankan repositori beserta dependensi untuk menjalankan ulang. |

Nilai `last_draw` menjelaskan pengukuran render terakhir yang mengisi cache. Angka memori merupakan jumlah RSS proses pada saat pengambilan sampel dan bisa menghitung memori bersama lebih dari sekali. Angka `seconds` mengukur tahap pada eksekusi sekarang. Infrastruktur belum dihitung. Biaya layanan model adalah nol karena tidak ada panggilan penyedia.

## Mengubah produksi

1. Salin direktori `examples/pilot` untuk mencoba variasi. Samakan ID proyek di brief dan storyboard. File `config.yaml` hanya menerima penyedia lokal dan tidak mengizinkan permintaan ke layanan AI. Anggaran positif sekalipun tidak mengaktifkan layanan berbayar.
2. Edit naskah dan arahan di storyboard. Waktu memakai rentang setengah terbuka. Frame 480 muncul pada detik 0 di MP4 pendek dan detik 8 di film penuh. `plan` menyusun arahan dari berkas yang tersedia. Perubahan topik atau naskah tidak otomatis mengubah animasi.
3. Edit judul dan warna di [profil visual](skills/cinematic-3d/skill.json). Geometri, material, lintasan kamera, dan gerak kartu ada di [flip.mjs](animation/flip.mjs). Penanda bunyi dan gambar memakai nomor frame global yang sama. Bagian setelah frame 630 memakai satu pantulan per 60 frame. Periksa kembali komposisi judul jika panjang teks berubah.
4. Jalankan `preview` lagi. Cache lokal di `outputs/.cache` memisahkan hasil berdasarkan masukan visual, sumber renderer, modul Three.js, font dan versi Chromium. Frame yang hilang atau rusak dirender ulang. Perubahan musik saja menggunakan kembali gambar yang valid. Interupsi paksa bisa meninggalkan manifest lama berstatus `running`. Percobaan berikutnya membuat versi terpisah.
5. Periksa hasil di ponsel dengan suara dan dalam mode senyap. Bandingkan gambar di sekitar frame 570, 630, dan 690. Penanda audio pada 1,5, 2,5, dan 3,5 detik dihitung relatif terhadap awal cuplikan. Pemeriksaan membandingkan gelombang audio hasil dekode dengan soundtrack.wav di sekitar tiap kontak. Dengarkan juga hasil campuran untuk menilai kesesuaian bunyi dan gambar.

## Sistem skill

Setiap direktori di `skills/` memerlukan `SKILL.md` dan `skill.json` dengan ID, peran, dan versi. Direktori harus bernama sama dengan ID. Kontrak data ada di [schemas](schemas). Panduan produksi dan mutu disertakan dalam rencana kerja. Profil visual memasok parameter yang dipakai mesin. Gaya baru memerlukan renderer, skema, dan contoh pengujian yang sesuai.

## Batas Foundation

Rilis ini menguji satu adegan. Naskah masih berupa draf. Belum ada riset otomatis, model penulis atau suara, takarir, render lima adegan lain, persetujuan produser, maupun unggahan. Status `preview_rendered` menyatakan ekspor teknis cuplikan berhasil. Syarat pilot lengkap dalam PRD masih berlaku.

Kode animasi, musik, dan efek dibuat untuk pilot. Metode gerak merujuk [Astra Animation](https://github.com/systoai-design/astra-animation). Aset, rekaman, serta karakter dari film referensi tidak disertakan. Paket menggunakan Three.js dengan lisensi MIT dan Plus Jakarta Sans dengan SIL Open Font License 1.1. Lisensi dependensi ini tersedia di [docs/licenses](docs/licenses).
