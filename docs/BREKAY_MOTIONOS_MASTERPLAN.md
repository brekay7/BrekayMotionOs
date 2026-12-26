# Brekay MotionOS

**Rencana induk studio motion graphic berbasis AI · Versi 0.1 · Draf perencanaan**

> Satu arahan kreatif dari produser menghasilkan video orisinal yang bisa ditonton, diperiksa, direvisi, dan didistribusikan. Setiap produksi meninggalkan bahan kerja yang bisa dipakai untuk memperbaiki produksi berikutnya.

Dokumen ini memandu keputusan produk dan urutan investasi. [PRD v0.1](PRD.md) merinci kebutuhan, contoh produksi, dan uji penerimaan untuk rilis pertama. Seluruh kemampuan di bawah ini masih dalam tahap perencanaan.

## 1. Keputusan awal

| Keputusan | Implikasi bagi studio |
| --- | --- |
| Mulai sebagai studio internal, dengan opsi menjadi SaaS | Uji alur kerja produser Brekay dahulu. Pisahkan data per ruang kerja sejak awal. Akun pelanggan dan penagihan menyusul jika ada permintaan. |
| Gunakan infrastruktur hibrida | Satu proyek bisa berjalan lokal. Pekerjaan berat dapat dialihkan ke cloud setelah biaya, kapasitas, dan izin pemrosesan data diperiksa. |
| Gabungkan model terbuka dan layanan berbayar | Pilih penyedia per tugas berdasarkan mutu bahasa Indonesia, hak penggunaan, biaya, dan waktu proses. Simpan versi serta hasil setiap pemanggilan. |
| Jadikan kode sebagai dasar animasi | Simpan komposisi, kamera, materi, dan waktu gerak agar satu koreksi tidak memaksa studio mengulang seluruh produksi. |
| Bangun otomatisasi bertahap | AI mengerjakan produksi. Produser mengendalikan identitas kanal, anggaran, dan keputusan tayang. Publikasi otomatis menjadi kemampuan tahap lanjut. |

**Sasaran pertama** adalah satu video edukasi vertikal berbahasa Indonesia, berdurasi 30 detik, yang menjelaskan bagaimana gambar diam menjadi animasi. Bukti keberhasilannya berupa video yang dapat diputar, sumber yang dapat diedit, dan hasil pemeriksaan yang dapat ditelusuri.

## 2. Cara kerja studio

Produser menetapkan penonton, tujuan komunikasi, gaya, batas biaya, dan tujuan distribusi. AI Director menerjemahkannya menjadi rangkaian tugas. Satu model boleh menjalankan beberapa peran. Setiap tugas memiliki masukan, keluaran, dan cara pemeriksaan yang jelas.

```mermaid
flowchart TD
    B[Brief produser] --> D[AI Director]
    D --> S[Riset, naskah, dan storyboard]
    S --> A[Narasi, musik, dan efek suara]
    S --> V[Aset, gaya, dan rancangan gerak]
    A --> T[Linimasa bersama]
    V --> T
    T --> R[Animasi, komposisi, dan render]
    R --> Q{Pemeriksaan mutu}
    Q -->|Perlu koreksi| D
    Q -->|Lolos| P[Paket untuk ditinjau produser]
    P -->|Versi disetujui dan akses tersedia| U[Distribusi]
    U --> M[Analisis performa]
    M -->|Usulan eksperimen| B
```

| Bidang | Tanggung jawab AI | Bukti yang dapat diperiksa produser |
| --- | --- | --- |
| Cerita | Meneliti topik, memeriksa klaim, menulis pembuka dan narasi, merancang adegan | Sumber, naskah, alasan pemilihan visual |
| Visual | Memilih gaya, membuat aset, mengatur cahaya, kamera, dan gerak | Pratinjau adegan tersulit dan kode animasi |
| Audio | Mengarahkan suara, menata musik, menyelaraskan efek dengan kontak | Rekaman narasi, musik, efek terpisah, penanda waktu |
| Produksi | Menyatukan gambar dan suara, membuat takarir, memeriksa ekspor | Video, laporan mutu, riwayat revisi dan biaya |
| Distribusi | Menyiapkan judul, sampul, deskripsi, lalu mengelola antrean tayang saat diaktifkan | Metadata per platform, versi yang disetujui, bukti tayang |
| Evaluasi | Menilai performa per kanal dan mengusulkan eksperimen | Perbandingan video sejenis dan hipotesis yang dapat diuji |

Jika pemeriksaan gagal, AI Director mengembalikan masalah ke tahap penyebabnya. Misalnya, narasi yang terlalu panjang kembali ke penulis. Memotong akhir kalimat secara otomatis akan merusak penjelasan.

## 3. Identitas kreatif dan pustaka gaya

**Setiap video harus menunjukkan satu perubahan yang mudah dipahami.** Pada pilot, penonton melihat deretan kartu berisi posisi bola yang berbeda. Kartu diputar berurutan hingga bola terlihat memantul. Penonton tetap bisa mengikuti perubahan itu ketika suara dimatikan.

| Urutan | Gaya | Kegunaan | Mesin yang diusulkan |
| --- | --- | --- | --- |
| 1 | `cinematic-3d` | Demonstrasi fisik, karakter, dan pergerakan kamera | Three.js |
| 2 | `kinetic-typography` | Penekanan kata dan ritme narasi | Remotion dan GSAP |
| 3 | `infographic-motion` | Perbandingan angka, proses, dan diagram | SVG, D3.js, dan Remotion |
| 4 | `editorial-motion` | Cerita dokumenter berbasis foto, ilustrasi, dan tipografi | Canvas dan Remotion |
| 5 | `isometric-3d` | Penjelasan ruang, sistem, dan dunia miniatur | Blender atau Three.js |

Urutan setelah pilot dapat berubah berdasarkan hasil produksi. Setiap gaya baru perlu panduan `SKILL.md`, contoh orisinal, aturan warna dan tipografi, parameter gerak, daftar lisensi, serta adegan uji. Uji dengan brief yang sama agar produser bisa membandingkan keterbacaan, biaya, dan waktu render.

Untuk gaya pertama, adaptasi prinsip [Astra Animation](https://github.com/systoai-design/astra-animation/blob/main/SKILL.md). Pertahankan satu pusat perhatian, perlihatkan kontak sebelum reaksi, dan gerakkan kamera melintasi perpindahan objek. Gunakan satu linimasa untuk kamera, objek, teks, dan suara. Uji 3–6 detik tersulit terlebih dahulu. Buat karakter, aset, dan musik Brekay sendiri atau gunakan materi berlisensi. Catat versi dan tinjau lisensi kode sebelum mengintegrasikannya.

## 4. Arsitektur dan keputusan investasi

**Untuk pilot**, jalankan satu proses produksi melalui baris perintah. Python mengatur tahapan, Three.js merender adegan pada waktu yang ditentukan per frame, dan FFmpeg menyatukan hasil. Simpan sumber, status, dan keluaran dalam satu direktori per versi. Konfigurasi penyedia AI dipisahkan dari isi proyek.

| Saat kebutuhan muncul | Komponen yang dipertimbangkan | Pemicu keputusan |
| --- | --- | --- |
| Produser perlu meninjau banyak proyek | Next.js, Tailwind CSS, FastAPI, PostgreSQL | Riwayat, komentar, dan persetujuan sulit dikelola lewat berkas |
| Beberapa render saling menunggu | Redis, Celery, pekerja dalam Docker | Pengukuran menunjukkan waktu antre lebih besar daripada waktu kerja aktif |
| Alur revisi semakin bercabang | LangGraph | Pemulihan dan keputusan lintas tahap sudah sulit dikelola oleh alur Python sederhana |
| Kapasitas lokal terbatas | Penyimpanan objek seperti Cloudflare R2 dan pekerja render cloud | Uji adegan yang sama menunjukkan keuntungan waktu dengan biaya yang disetujui |
| Akun kanal siap dihubungkan | API resmi TikTok dan YouTube | Izin unggah, ketentuan platform, mekanisme persetujuan, dan pencegahan duplikasi telah diuji |

**Aturan data dan biaya**

- Setiap versi menyimpan brief, gaya, penyedia, aset, hasil, dan jejak perubahan. Versi yang disetujui tetap utuh. Perubahan gambar, audio, atau metadata membuat versi baru untuk ditinjau.
- Simpan kredensial di luar proyek. Kirim hanya bahan yang dibutuhkan penyedia. Jika pemrosesan cloud tidak diizinkan, gunakan jalur lokal yang tersedia atau laporkan hambatannya.
- Catat biaya aktual atau estimasi beserta satuannya. Jika tarif belum diketahui, tandai sebagai belum diketahui. Hentikan langkah berbayar yang belum memiliki batas pengeluaran atau berpotensi melampauinya.
- Jika kelak dibuka sebagai SaaS, uji isolasi antarpelanggan, kontrol akses, kuota, penghapusan data, dan penagihan sebelum menerima proyek eksternal.

## 5. Peta jalan berdasarkan bukti

| Tahap | Hasil yang dibangun | Syarat untuk maju |
| --- | --- | --- |
| 01 · Fondasi | Format brief, struktur proyek, versi skill, pengukuran biaya, dan uji perangkat | Brief valid terbaca. Brief salah ditolak dengan alasan. Adegan uji bisa dirender ulang. |
| 02 · Pilot v0.1 | Satu video dari riset hingga paket tinjauan | Seluruh [uji penerimaan pilot](PRD.md#8-uji-penerimaan) lulus dan produser menyetujui hasil. |
| 03 · Produksi berulang | Gaya kedua, pengelolaan proyek, pratinjau, revisi per adegan | Dua topik berbeda dapat diproduksi. Pergantian gaya mempertahankan naskah dan waktu narasi yang dikunci. |
| 04 · Distribusi | Jadwal, koneksi kanal, persetujuan versi, dan status unggah | Satu platform lolos pengujian melalui jalur resmi yang tersedia. Percobaan ulang tidak menghasilkan unggahan ganda. |
| 05 · Operasi otomatis | Riset berkala, antrean produksi, kebijakan publikasi per kanal, dan tombol jeda | Simulasi kegagalan izin, biaya, dan mutu menghentikan pekerjaan terkait. Produser dapat menghentikan antrean sebelum tayang. |
| 06 · Evaluasi dan skala | Analitik per kanal, eksperimen, dan evaluasi peluang SaaS | Ada bukti permintaan serta biaya dan mutu yang dapat dipertahankan pada beberapa produksi. |

Pada tahap distribusi, aktifkan satu platform terlebih dahulu. Konfirmasi persyaratan terbaru untuk akun, persetujuan pengguna, pelabelan konten AI, dan akses API. Jika akses publikasi belum tersedia, pertahankan ekspor manual. Publikasi tanpa tinjauan per video hanya boleh aktif jika produser memberi mandat yang jelas untuk kanal tersebut dan platform mengizinkannya.

## 6. Cara menilai keberhasilan

| Pertanyaan | Ukuran | Keputusan yang dipandu |
| --- | --- | --- |
| Apakah ceritanya dipahami? | Penonton uji bisa menjelaskan perubahan utama setelah satu kali menonton tanpa suara | Ubah arah visual atau urutan adegan jika jawabannya keliru |
| Berapa biaya produksi yang sebenarnya? | Total biaya langsung termasuk percobaan gagal dibagi jumlah video disetujui dalam periode yang sama | Pilih penyedia atau teknik render yang lebih efisien |
| Di mana waktu habis? | Durasi dari brief hingga siap ditinjau, waktu per tahap, dan menit intervensi manusia | Otomatiskan tahap yang paling banyak menyita waktu |
| Apakah mutu stabil? | Proporsi video yang disetujui pada tinjauan pertama dan alasan revisi | Perbaiki skill atau uji yang paling sering gagal |
| Apakah penonton bertahan? | Retensi awal, persentase selesai, dan bagikan per tayangan jika tersedia | Uji satu perubahan pada pembuka, tempo, atau gaya dalam kelompok video sejenis |

Catat angka awal dari pilot sebelum menetapkan target biaya dan kapasitas harian. Jika belum ada video disetujui, laporkan total pengeluaran saja. Bandingkan performa dalam platform dan rentang waktu yang sama. Satu video yang ramai belum cukup untuk mengubah strategi kanal secara otomatis.

## 7. Urutan kerja berikutnya

1. Turunkan [brief pilot](PRD.md#2-brief-pilot) menjadi contoh masukan dan aturan validasi yang bisa dijalankan.
2. Ukur kemampuan perangkat pada adegan kartu selama empat detik. Catat waktu render, pemakaian memori, dan kualitas tulisan pada layar ponsel.
3. Uji pelafalan bahasa Indonesia dengan sampel suara yang diizinkan. Bandingkan biaya dan hak penggunaan sebelum memilih penyedia.
4. Kunci durasi narasi, bangun adegan lain, lalu jalankan pemeriksaan paket lengkap. Gunakan hasilnya untuk menentukan investasi berikutnya.
