# Brekay MotionOS · PRD v0.1

**Dokumen kebutuhan produk · Mesin produksi video pertama · Draf untuk implementasi**

[Rencana induk Brekay MotionOS](BREKAY_MOTIONOS_MASTERPLAN.md) menjelaskan arah studio dan tahapan setelah pilot. Dokumen ini menetapkan perilaku yang harus dapat diuji pada v0.1. Contoh brief, linimasa, dan target teknis di bawah adalah rancangan untuk pilot.

## 1. Masalah dan hasil yang diinginkan

Produser ingin mengubah satu ide menjadi video pendek tanpa menyalin naskah, aset, atau penanda waktu secara manual antaralat. Saat ada koreksi, produser perlu mengetahui tahap yang bermasalah, berapa biaya yang sudah keluar, dan bagian mana yang harus dibuat ulang.

**Pengguna utama** adalah produser internal Brekay. Ia memberi brief, memeriksa hasil, dan menyetujui atau meminta revisi pada versi tertentu. AI meneliti, menulis, menyutradarai, membuat animasi dan suara, serta memeriksa hasil. Operator teknis dapat menjalankan ulang pekerjaan yang terhenti.

**Kriteria keberhasilan produk** adalah satu eksekusi dari brief valid menghasilkan paket lengkap yang dapat ditonton dan direvisi. Produser dapat memeriksa sumber klaim, lisensi, biaya, dan temuan mutu sebelum menyetujui versi tersebut. Satu revisi terarah dan satu pemulihan render harus berhasil diuji.

| Termasuk v0.1 | Ditunda |
| --- | --- |
| Satu proyek per eksekusi melalui baris perintah, satu gaya 3D, narasi sintetis Indonesia | Dashboard, editor visual, pemrosesan banyak kanal sekaligus |
| Riset, naskah, storyboard, aset, musik, efek, takarir, render, dan pemeriksaan | Pencarian tren terjadwal, analitik performa, optimasi otomatis |
| Sampul dan metadata untuk TikTok dan YouTube Shorts | Login platform, penjadwalan, unggah, dan publikasi otomatis |
| Versi lokal, pilihan penyedia lewat konfigurasi, pencatatan biaya dan izin | Layanan SaaS, penagihan pelanggan, dan klaster render |

## 2. Brief pilot

Contoh masukan `brief.yaml` berikut menjadi acuan pengujian. Penonton sasarannya adalah orang yang sering menonton animasi di ponsel dan belum mengenal istilah *frame*.

```yaml
project: brekay-pilot-001
topic: "Bagaimana gambar diam bisa menjadi animasi?"
audience: "Penonton pemula berbahasa Indonesia"
goal: "Penonton dapat menjelaskan bagaimana urutan gambar memberi kesan gerak."
duration_seconds: 30
language: id-ID
format: "9:16"
width: 1080
height: 1920
fps: 60
style: cinematic-3d
voice: friendly-male
music: playful-electronic
platforms:
  - tiktok
  - youtube-shorts
```

Semua kolom contoh wajib terisi. `project` hanya menerima huruf kecil, angka, dan tanda hubung. `topic`, `audience`, dan `goal` berupa teks. Versi pertama menerima profil teknis, bahasa, gaya, suara, dan musik di atas. `platforms` menerima satu atau kedua tujuan tanpa duplikasi. Tujuan ini menentukan format metadata saja.

Konfigurasi terpisah memuat penyedia yang diizinkan, izin pemrosesan eksternal, lokasi keluaran, mata uang, dan batas biaya proyek. Tanpa izin eksternal, gunakan pemrosesan lokal saja. Tanpa batas biaya, langkah berbayar tetap nonaktif. Jika tahap wajib tidak dapat berjalan, laporkan penyebab beserta tindakan pemulihannya.

## 3. Rancangan kreatif pilot

**Gagasan utama** adalah memperlihatkan bola yang sama pada tumpukan kartu. Saat kartu dibuka satu per satu, posisi bola berubah. Saat urutannya dipercepat, bola terlihat memantul. Penonton kemudian melihat bahwa setiap kartu tetap berisi satu gambar diam.

Contoh pembuka narasi yang diusulkan adalah “Bola ini kelihatan memantul. Tapi coba kita hentikan sebentar.” Naskah akhir mengikuti hasil riset dan durasi rekaman. Hindari klaim bahwa semua animasi harus memakai 60 gambar unik per detik. Angka 60 fps di sini adalah spesifikasi ekspor.

| Detik | Frame awal–akhir, inklusif | Aksi dan kamera | Narasi dan suara |
| --- | --- | --- | --- |
| 0–3 | 0–179 | Bola memantul lalu membeku. Kamera mendekat hingga tepi kartu terlihat. | Pertanyaan pembuka dan satu bunyi pantulan |
| 3–8 | 180–479 | Kamera bergeser ke samping. Kartu-kartu terpisah dan memperlihatkan posisi bola yang berbeda. | Perkenalkan satu gambar diam sebagai satu frame |
| 8–12 | 480–719 | Kartu berputar perlahan lalu semakin cepat. Posisi bola pada kartu berikutnya meneruskan lintasan yang sama. | Bunyi kertas mengikuti gerak. Tekankan perubahan urutan. |
| 12–20 | 720–1199 | Kamera sejajar dengan muka kartu. Bola tampak memantul, kemudian gerak diperlambat agar posisi tiap gambar terbaca. | Jelaskan bagaimana pergantian gambar memberi kesan gerak |
| 20–27 | 1200–1619 | Tampilkan urutan yang sama pada dua kecepatan. Tandai satu titik kontak bola dengan lantai. | Bandingkan kecepatan pemutaran tanpa mengubah urutan |
| 27–30 | 1620–1799 | Kartu terakhir kembali ke komposisi awal. Tanda Brekay muncul dengan satu kalimat penutup. | Ringkas gagasan dan sisakan jeda agar teks terbaca |

**Uji pertama** memakai rentang `[480, 720)` sepanjang 240 frame. Gunakan satu warna aksen untuk bola. Periksa apakah mata dapat mengikuti bola saat kartu berganti, apakah tepi kartu tampak memiliki kedalaman, dan apakah bunyi balik kartu tepat saat kontak. Simpan penanda waktu aktual sebelum memperluas adegan ini ke seluruh video.

## 4. Kebutuhan fungsional

Semua kebutuhan dalam tabel ini wajib untuk pilot. ID dipakai untuk menghubungkan masalah produksi dengan uji penerimaan.

| ID | Kemampuan | Perilaku yang dapat diamati |
| --- | --- | --- |
| F01 | Validasi | Periksa masukan, penyedia, izin, biaya, ruang penyimpanan, dan alat render sebelum produksi. Laporkan kolom atau dependensi yang bermasalah. |
| F02 | Riset dan naskah | Catat klaim utama, sumber yang diperiksa, dan hasil verifikasi. Buat narasi dengan pembuka, demonstrasi, dan kesimpulan. Tahan klaim yang belum terverifikasi. |
| F03 | Penyutradaraan | Hasilkan panduan visual dan storyboard. Setiap adegan memiliki ID, rentang frame, subjek, tindakan, sasaran kamera, narasi, penanda suara, dan kaitan ke adegan berikutnya. |
| F04 | Suara | Gunakan satu identitas suara sintetis yang izin penggunaannya tercatat. Ukur durasi rekaman tiap kalimat. Jika melebihi alokasi, ringkas naskah atau sesuaikan pembagian waktu sebelum render. |
| F05 | Animasi | Buat aset dan sumber adegan yang dapat diedit. Kamera, objek, cahaya, dan teks dihitung dari waktu absolut. Adegan dapat dirender dalam rentang terpilih tanpa memutar dari awal. |
| F06 | Komposisi | Selaraskan narasi, musik, dan efek. Buat takarir berdasarkan kata yang benar-benar terdengar. Ekspor video dengan takarir terlihat dan salinan SRT. |
| F07 | Pemeriksaan | Periksa berkas hasil ekspor dan sampel gambar yang didekode. Catat metode, waktu, bukti, tingkat masalah, dan tindakan perbaikan. Tandai pemeriksaan yang belum dilakukan. |
| F08 | Pengemasan | Buat sampul, metadata per platform, daftar aset, biaya, versi konfigurasi, dan tautan relatif ke semua keluaran. Jangan menghubungi API publikasi. |
| F09 | Pemulihan | Simpan progres per tahap. Gunakan kembali hasil yang valid hanya jika masukan dan pengaturan terkait cocok. Jika proses gagal, catat penyebab dan titik lanjut. |
| F10 | Revisi dan persetujuan | Terima catatan per waktu atau adegan. Buat versi baru untuk perubahan. Simpan keputusan produser, waktu, dan identitas versi yang ditinjau. |

## 5. Kontrak waktu dan mutu

### Gambar

- Ekspor MP4 H.264, 1080 × 1920, rasio 9:16, 60 fps konstan, SDR Rec.709, piksel `yuv420p`. Durasi gambar tepat 30 detik dengan 1.800 frame.
- Gunakan rentang `[start_frame, end_frame)` dalam data. Frame awal termasuk, frame akhir dikecualikan. Waktu frame ke-`i` adalah `i / 60` detik. Adegan pertama dimulai pada 0 dan adegan terakhir berakhir pada 1800, tanpa celah atau tumpang tindih.
- Periksa waktu presentasi seluruh frame. Tinjau gambar pertama dan terakhir, kedua sisi setiap sambungan, dan setidaknya dua frame sebelum serta sesudah kontak utama. Catat jeda yang sengaja dibuat agar dapat dibedakan dari gambar macet.
- Pada pratinjau ponsel, teks penting harus terbaca tanpa tertutup elemen antarmuka simulasi platform tujuan. Gunakan maksimal dua baris takarir pada satu waktu. Periksa lagi saat desain antarmuka platform berubah.

### Suara dan takarir

- Gunakan audio AAC stereo 48 kHz pada MP4. Setiap jalur WAV dimulai dari waktu nol dan memuat 1.440.000 sampel per kanal termasuk bagian senyap. Satu frame setara dengan 800 sampel per kanal.
- Cocokkan bunyi utama dengan kontak visual dalam toleransi satu frame. Efek susulan boleh terlambat jika selisihnya dicatat sebagai keputusan kreatif. Selisih durasi audio dan gambar setelah dekode maksimal 50 milidetik.
- Periksa ekspor pada kecepatan normal. Kalimat harus utuh, narasi terdengar jelas di atas musik, dan suara bebas distorsi yang terdengar. Takarir tidak saling menimpa, berada dalam durasi video, dan sesuai ucapan.

### Keputusan mutu

Pemeriksaan otomatis mencatat `pass`, `fail`, atau `not_checked` untuk setiap uji beserta buktinya. Pemeriksaan wajib yang belum dilakukan atau gagal menghalangi status siap ditinjau. Jika AI tidak dapat memeriksa gambar atau suara, operator dapat melengkapi pemeriksaan tersebut dengan bukti manual. Persetujuan editorial produser dicatat terpisah setelah paket siap ditinjau.

## 6. Paket keluaran

Setiap versi memiliki direktori sendiri. Jalur di bawah bersifat relatif terhadap direktori proyek.

```text
brekay-pilot-001/v001/
├── brief.yaml
├── manifest.json
├── research.md
├── script.md
├── art-direction.md
├── storyboard.json
├── assets/
│   └── licenses.json
├── animation/
├── voiceover.wav
├── music.wav
├── effects.wav
├── soundtrack.wav
├── subtitles.srt
├── thumbnail.png
├── final-video.mp4
├── quality-report.json
└── publishing-metadata.json
```

| Berkas | Isi minimum |
| --- | --- |
| `manifest.json` | ID proyek dan versi, versi induk, status, pengaturan, penyedia dan model, waktu dan biaya per tahap, status estimasi biaya, jalur berkas, catatan revisi dan keputusan produser |
| `research.md` dan `assets/licenses.json` | Hubungan klaim dengan sumber dan tanggal pemeriksaan, asal setiap aset termasuk suara dan musik, izin penggunaan serta atribusi yang diperlukan |
| `storyboard.json` dan `animation/` | Data adegan sesuai F03, kode sumber, konfigurasi, versi dependensi, dan petunjuk untuk merender ulang |
| `soundtrack.wav` | Hasil campuran lengkap yang dipakai untuk video. Tiga jalur sumber terpisah dipertahankan untuk revisi. |
| `quality-report.json` | Hasil tiap pemeriksaan, waktu atau frame terkait, bukti, pemeriksa, dan masalah yang masih terbuka |
| `publishing-metadata.json` | Judul, deskripsi, tagar, referensi sampul, atribusi, dan catatan pengungkapan penggunaan AI untuk setiap tujuan |

## 7. Status pekerjaan dan revisi

| Status | Arti dan tindakan berikutnya |
| --- | --- |
| `draft` | Brief tersimpan. Jalankan validasi sebelum memulai. |
| `running` | Tahap aktif dan biaya tercatat. Hasil yang selesai disimpan per tahap. |
| `blocked` | Ada masalah yang membutuhkan masukan, izin, bukti, atau penyesuaian anggaran. Lanjutkan setelah penyebab diselesaikan. |
| `failed` | Terjadi kegagalan teknis. Tampilkan tahap terakhir yang valid dan cara melanjutkannya. |
| `needs_revision` | Pemeriksaan menemukan masalah yang perlu diperbaiki atau produser mengirim revisi. Simpan catatan dan buat versi perbaikan. |
| `ready_for_review` | Paket lengkap dan pemeriksaan produksi lulus. Produser dapat menyetujui atau meminta revisi. |
| `approved` | Produser menyetujui versi ini. Kunci sumber dan hasil media. Tidak ada tindakan unggah pada v0.1. |

**Contoh revisi** — Jika hanya judul TikTok yang berubah, buat `v002` dengan metadata baru. Gunakan kembali video dan audio yang sama, catat asalnya, dan periksa kembali paket. Jika pelafalan berubah, buat ulang bagian narasi yang terdampak, ukur kembali durasi, lalu periksa takarir, campuran suara, dan adegan yang waktunya berubah. Keputusan persetujuan lama tetap melekat pada `v001`.

## 8. Uji penerimaan

| Uji | Skenario | Syarat lulus | Kebutuhan |
| --- | --- | --- | --- |
| U01 | Kosongkan topik atau kirim ukuran lanskap | Pesan menyebut kolom yang salah. Tidak ada panggilan model berbayar atau render. | F01 |
| U02 | Masukkan klaim tanpa bukti atau musik tanpa izin yang jelas | Laporan menyebut klaim atau aset terkait. Pekerjaan tertahan hingga masalah diselesaikan. | F02, F07 |
| U03 | Jalankan brief pilot dengan konfigurasi valid | Semua berkas tersedia dan dapat dibuka. Linimasa menutup 1.800 frame dan kedua tujuan memiliki metadata. | F02–F08 |
| U04 | Render adegan detik 8–12 sendiri dan dalam video penuh | Kedua hasil memiliki pose dan waktu kontak yang sama pada frame 480, 600, 719, serta titik kontak utama. Kamera dan posisi bola tidak meloncat di sambungan. | F03, F05 |
| U05 | Gunakan narasi yang melebihi durasi adegan | Sistem memperbaiki durasi sebelum ekspor atau meminta revisi. Tidak ada kata yang terpotong. | F04, F06 |
| U06 | Periksa MP4, WAV, dan SRT aktual | Spesifikasi bagian 5 terpenuhi. Bukti mencakup hasil dekode, waktu kontak, dan pemeriksaan suara. Satu uji wajib yang dilewati mencegah status siap. | F06, F07 |
| U07 | Hentikan render setelah satu rentang selesai, lalu lanjutkan | Rentang valid dipertahankan. Frame yang hilang dirender tanpa duplikasi. Tidak ada biaya regenerasi narasi yang tidak berubah. | F09 |
| U08 | Ubah judul TikTok setelah `v001` disetujui | `v002` memiliki metadata baru dan memerlukan persetujuan sendiri. Isi MP4 identik dan `v001` tetap utuh. | F08–F10 |
| U09 | Simulasikan biaya yang melebihi batas atau izin eksternal yang dicabut | Langkah terkait berhenti sebelum permintaan dikirim. Catatan menyebut alasan dan sisa anggaran jika diketahui. | F01, F09 |
| U10 | Tonton sekali tanpa suara, lalu dengan suara dan tinjau sebagai produser | Penonton uji dapat menjelaskan hubungan urutan gambar dengan gerak. Produser memeriksa hasil bersuara dan mencatat keputusan. Tidak terjadi unggahan. | F07, F08, F10 |

**Pilot dinyatakan selesai** ketika U01–U10 lulus, bukti pengujian tersedia, dan produser menyetujui satu versi lengkap. Laporan akhir mencantumkan durasi pengerjaan, biaya yang diketahui, bagian yang masih berupa estimasi, serta intervensi manusia selama produksi.
