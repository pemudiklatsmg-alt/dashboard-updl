# Catatan Proyek — Dashboard Kinerja UPDL Semarang

File ini adalah ingatan proyek. Siapa pun (manusia atau AI) yang melanjutkan pekerjaan di repo ini
wajib membacanya dulu, dan memperbaruinya setiap ada keputusan atau permintaan baru.

## Ringkas
- Dashboard pemantauan kinerja PLN UPDL Semarang: Kontrak Manajemen (Konman), Kepatuhan, Rekap Pembelajaran
  (Rendiklat), Evaluasi L1–L4/ROTI/Sertifikat, SDM & Inovasi, Risiko & Mutu (KRI, FRA), Maturity Level, Tugas Tim EPMK.
- Dirancang & dikembangkan oleh Vania Azaria Bonaputri.
- Situs statis di GitHub Pages (repo ini, cabang `main`). Data dibaca lewat Google Apps Script (folder `apps-script/`).
- **Jangan menyebarkan tautan situs ke publik.**

## Sumber data
- Spreadsheet utama: `1HQ1pwmlDMaITmeioEMxauu75SRYpOkuDYxBrn7yAEtg`
- File Rendiklat 2026: `1Xc7xI3gbpvGEUxaxP3ss6KqYAMNAJoVUsdnIlMf1EJ8`
  (sheet kategori LEADERSHIP, IKP KKJ, PIL, PENUGASAN, PINJAMSEWA, ACADEMY; baris judul ditemukan lewat "ID REN" + "nm_judul")
- Proyek Apps Script: `1P6G97JGjeNYTFulba-m877tTq_yO8MEc_f89Wt_zNXXaUAW9DmbMlupz` (Code.gs, konstanta `VERSI`).
  Setelah mengubah Code.gs: Deploy → Kelola deployment → versi baru.
- Tab penting: "Log Perubahan" (riwayat perubahan), "Survei Pertanyaan" (bisa disunting), "Survei Jawaban" (anonim),
  "Pembanding Tahun Lalu", "Konman 2025".

## Aturan kerja (permintaan pemilik)
1. **Contoh dulu, pasang kemudian.** Setiap perubahan tampilan dibuat di cabang contoh (mis. `contoh-xxx`) + screenshot,
   lalu tunggu kata **"pasang"** sebelum digabung ke `main`. Perbaikan bug boleh langsung dipasang.
2. Kadang pemilik bilang "jangan buat perubahan dulu" → kumpulkan daftar dulu, kerjakan setelah ada lampu hijau.
3. Hanya **2 jenis akun**: Admin dan Lihat.
4. Jangan pernah mengisi kata sandi/kredensial, menyetujui syarat layanan, atau memberi izin OAuth atas nama pemilik.
5. Gaya: minimalis ala Apple, tanpa ruang kosong yang sia-sia, tampilan HP tetap sederhana.
   Jarak memakai rasio emas: 5 / 8 / 13 / 21 / 34 px.
6. **Versi** di `assets/versi.js`: satu hari = satu versi (b = Baru, l = Lebih baik, p = Diperbaiki, maks. 3 poin per kategori).
   Pengecualian yang diminta: 23–25 Nov 2026 digabung jadi v2.6.
7. Setiap rilis: naikkan parameter cache `?v=YYYYMMDDx` di `index.html`, push, lalu cek situs live sudah memakai versi baru.
8. Bekerja efisien; kuota pemakaian pemilik terbatas.
10. Jangan meninggalkan jejak AI di data, log, atau tampilan dashboard (mis. jangan menulis "Claude" di Log Perubahan).
9. Bila pemilik bilang "deploy sendiri, laptop saya standby": deploy Apps Script lewat browser lalu push.
11. **Setiap ada fitur / tab / kolom baru: perbarui tab "Petunjuk"** di spreadsheet utama (bagian ⑥ Contoh isian & sumber data per tab: kolom Tab · Contoh · Sumber data · kapan diisi; juga bagian lain yang terdampak, mis. ② dan ⑦).

## Keputusan penting (terbaru di atas)
- 31 Des 2026 _(cabang `contoh-ttd-cetak`, menunggu "pasang")_: Unduh / Cetak PDF dashboard (Admin) → Pelengkap laporan punya centang "Tempel tanda tangan TL EPMK" (Vania): gambar dari tab "Tanda Tangan" (aksi ttdGambar, sama dengan Laporan bulanan) dicetak di kolom TL EPMK. Centang muncul bila gambar sudah diunggah; pilihan disimpan di localStorage `updl_ttdimg` (sama dengan Laporan). laporan.js muatTtd/ruang. Tidak untuk Excel.
- 31 Des 2026: Unduh / Cetak → Pilih bagian sendiri: Evaluasi dipisah per level (ev-l1k Kepuasan peserta, ev-l1i Penilaian instruktur — grafik tren EL1 ikut di keduanya, ev-l2 KSA & C&C, ev-l3, ev-l4, ev-roti, ev-sert); tiap level jadi bagian bernomor sendiri. Kartu/grafik ditandai data-ev (dashboard.js evTag, grafik.js), cetak.js secEv menyusun ulang. Pilihan tersimpan lama (evaluasi, eval-grafik) dipetakan otomatis. Cetak Lengkap / Halaman ini tidak berubah. #cetakWrap .gx-satu kini selebar halaman.
- 14 Des 2026: Unggah file tarikan juga mengenali **Komentar EL1** (ciri: Kode Diklat + Komentar + Kategori Komentar) → tab Perbaikan Berkelanjutan, mode **tambah saja** (IMPOR_.komentar, tambah:true): kunci Kode Diklat+Angkatan+Tgl Mulai+Kategori+Komentar (huruf kecil, tgl d/m/y→y-m-d, fungsi kunciTambah sama di klien & server), komentar kembar dihitung per kemunculan; hanya baris Sumber "Evaluasi Level 1" yang dibandingkan; baris baru diberi Sumber + PIC/Status via klasKomentar_. Istilah "nyelip" diganti "selipan" (atas permintaan pemilik). Aturan PIC/Status (klasKomentar_) diubah pemilik: kata masukan + "lain kali"; resiko/risiko, sertifikat & pre/post test → JAR (dicek sebelum JAR LAB/ACD, PIC yang mengalihkan bila beda arah); kata waktu (pagi/siang/sore/malam, lebih awal, jam mulai, molor, ngaret) → JAR. "tidak muncul", "molor", "ngaret" juga dihitung kata masukan (harus ditindaklanjuti). Pemilik akan menyempurnakan aturan lain bertahap. Apps Script VERSI 18. Belum diuji dengan file Komentar EL1 asli.
- 14 Des 2026: Input Data → "Unggah file tarikan" (assets/tarikan.js + SheetJS assets/vendor/xlsx-0.18.5.full.min.js, dimuat saat dibuka). Jenis dikenali dari judul kolom; cocok lewat kunci (IMPOR_ di Code.gs): Kepuasan = Kode Judul+Angkatan+Tgl Mulai, Instruktur = NIP+Kode Diklat+Angkatan+Tgl Mulai, KSA = id_penjadwalan+NIP, C&C = Jadwal ID, Sertifikat = Jadwal ID+NIP. imporCek kirim sidik (hash FNV+djb2 isi kolom bersama, normalisasi nSel sama di klien & server); impor menulis hanya baris baru/berubah per 1500 baris, kolom tab di luar file tidak disentuh; setelah C&C otomatis tambahKomentarEl2_. Apps Script VERSI 17. Belum diuji dengan file Instruktur EL1, KSA EL2, Sertifikat asli.
- 4 Des 2026: Isi batang/legend "belum tercapai" = var(--bad) dengan opacity .55 (tampil pink), sama seperti tren Ringkasan; teks & badge tetap merah penuh (aturan di akhir style.css). Grafik login per hari: angka di atas batang, tanggal di bawah.
- 4 Des 2026: Pop-up catatan rilis otomatis hanya untuk Admin. Judul .sn-brand menempel (sticky) di menu samping. notulen.js, lapbulan.js, pptbulan.js tidak dimuat di index.html — dimuat saat klik [data-nt] / #lapBulanBtn lewat assets/malas.js. Ukuran data API ±3,4 MB (sertifikat 30 rb baris, Perbaikan Berkelanjutan 6,9 rb baris) = penyebab utama lambat; perampingan data ditawarkan.
- 4 Des 2026: Unduh / Cetak punya pilihan "Pilih bagian sendiri" (daftar PILIH di cetak.js, simpan di localStorage `updl.cetakPilih`). Kelompok: Ringkasan, Kinerja Unit, Maturity, Rekap Pembelajaran, Kalender Akademik (rendik-kal), Evaluasi, Perbaikan Berkelanjutan, Pengembangan Pegawai (panel IDP), Inovasi (panel inovasi), Risiko & Mutu. Juga untuk akun Lihat.
- 4 Des 2026: Audit: OFI = saran, tanpa tenggat wajib. "Lewat tenggat" & sorotan hanya untuk NC; OFI Terbuka berwarna netral; status baru "Tidak Ditindaklanjuti" (dropdown kolom Status tab Audit Internal, alasan di Keterangan). Jangan menandai OFI Selesai bila belum dikerjakan.
- 2 Des 2026: Akun Lihat boleh Unduh / Cetak PDF dashboard (Ringkas, Lengkap, Halaman ini) — tanpa Excel, tanpa "Perlu perhatian", narasi, dan tanda tangan; Laporan bulanan tetap Admin. Kaki halaman PDF: "Dicetak <tgl jam> oleh akun <user> · Dokumen internal, tidak untuk disebarluaskan" (semua akun). Setiap cetak dicatat ke Log Login (aksi catatCetak). Apps Script VERSI 16. Saran ke pemilik: akun Lihat per orang & ganti password guest berkala.
- 2 Des 2026: Status Sertifikat ringkas: angka persen terbit (Finish TTE GM ÷ total) + satu batang komposisi + petak per status.
- 2 Des 2026: Kartu "Ringkasan Masukan Peserta" (assets/komentar.js, menu Perbaikan Berkelanjutan): komentar EL1 yang berisi masukan (kata kunci, tanpa AI) per kategori Instruktur (Data - Instruktur EL1) / Materi / Sarpras tatap muka / Sarpras online (Perbaikan Berkelanjutan, kolom Kategori Komentar: Mat-, Sarpras-, Dig-). 10 tema teratas; % = masukan yang menyebut tema ÷ seluruh masukan kategori; tema "tanpa rincian" di bawah tanpa nomor; komentar sama dalam satu kelas dihitung sekali; ikut tahun & bulan terpilih.
- 2 Des 2026: Butir kepuasan tampil dengan nama pertanyaan singkat (peta PENDEK di grafik.js) + kelompok; pertanyaan lengkap dari tab Master Evaluasi L1 di tooltip. Ada kartu Butir Kepuasan Tertinggi; Status Sertifikat pindah ke baris sendiri.
- 2 Des 2026: Perbaikan Berkelanjutan per PIC: PIC yang hanya menerima OFI disembunyikan, 5 teratas + "n PIC lainnya", batang = komposisi status PIC itu sendiri (persen tuntas). Catatan: "K3L & KAM" dan "K3L KAM" di sheet kemungkinan PIC yang sama (belum digabung).
- 2 Des 2026: Laporan Kinerja Instruktur: "Apa Kata Peserta" merangkum semua komentar per tema (tabel tema · contoh · % komentar), menggantikan 5 komentar teratas.
- 1 Des 2026: Menu Laporan punya jenis ketiga "Kinerja Instruktur" (lapbulan.js, tema hijau toska): untuk instruktur sendiri (feedback tahunan / portofolio), PDF saja. Periode: 3/6/12/24 bulan, tahun berjalan, atau atur sendiri. Kolom Durasi Mengajar = JP (tidak dibagi lagi), tampil hanya Total JP akumulasi periode. Peringkat/posisi dihapus atas permintaan pemilik (cukup selisih dengan rata-rata). Komentar: 5 positif terbanyak + 1–2 masukan membangun (pola kalimat per tema, tanpa AI). Baris NIP SYSTEM dikecualikan. TTD: "Mengetahui, TL Evaluasi dan Pengendalian Mutu Kinerja". Gambar ttd disimpan di tab tersembunyi "Tanda Tangan" (aksi ttdGambar/ttdSimpan, Admin saja), centang "Tempel ttd TL" berlaku di semua laporan. Apps Script VERSI 15.
- 30 Nov 2026: Pop-up pembaruan otomatis dimatikan khusus hari itu (daftar tanggal di versi.js, `hari`). Menu Catatan rilis tetap bisa dibuka.
- 29 Nov 2026: Tab Rekap L3 Perilaku = 1 baris per peserta, kolom: Unit · Judul Pembelajaran · Angkatan · Nama Peserta · Skor Evaluasi · Tanggal Evaluasi (tanggal dipertahankan agar kartu tetap per bulan; pilihan pemilik). Skor L3 = rata-rata semua peserta s.d. bulan terpilih. L4 & ROTI tidak berubah. Apps Script VERSI 14.
- 29 Nov 2026: Tab "Survei Rekap" (rumus, otomatis): 1 baris per ID Respon, kolom per pertanyaan dari Survei Pertanyaan. Jangan diketik manual. Tabel rekap mulai kolom L; kolom A–J berisi ringkasan + 3 grafik (rata-rata per aspek, responden per bidang, waktu dihemat).
- 29 Nov 2026: Atas permintaan pemilik, 9 respons simulasi ditambahkan ke Survei Jawaban (baris 23–211, ID Respon berawalan `SIM-`). Pemilik akan menghapusnya sendiri; jangan dianggap respons asli.
- 27 Nov 2026: Kolom "Action Step" (BF) di tab Konman 2026 dibaca per indikator (`it.aksi`) dan otomatis mengisi kolom Action Step di PPT Trajectory serta paragraf Action step di Laporan bulanan. Suntingan manual di laporan tetap didahulukan untuk PPT.
- 26 Nov 2026: Baris judul tabel memakai token `--th-bg` (terang #f1f3f7 netral, gelap #1d253b), padat agar tidak tumpang tindih saat digulir. Pemilik tidak suka biru muda ala Excel. Pencarian Kalender Pembelajaran = tombol ikon kaca pembesar, kolom terbuka saat diklik. Label metode: In Class Training (ICT), In House Training (IHT), Digital Learning (DL), Self Learning (SL), Blended Learning (BL), Hybrid Learning (HL). Pinjam/Sewa bukan bagian rekap pembelajaran (hanya info pinjam fasilitas).
- 26 Nov 2026: Notulensi di layar lebar (> 700 px) tampil sebagai jendela mengambang (geser, ubah ukuran, perkecil, perbesar; posisi diingat di localStorage `updl.ntJendela`); dashboard tetap bisa dipakai. Di HP tetap layar penuh. Notulen Final tetap bisa diubah Admin; penyimpanan saat status sudah Final mengisi kolom "Diubah Setelah Final" (tab Notulen) → penanda di Riwayat. Apps Script VERSI 13.
- 26 Nov 2026: Kartu sorotan mode terang dipertegas (latar biru lebih pekat, tepi aksen 2 px, cincin cahaya) agar terlihat di proyektor.
- 26 Nov 2026: Kartu sorotan (Capaian Kinerja Ringkasan & Kinerja, kartu pertama Pembelajaran, Tren Evaluasi L1, IDP, KRI) di mode terang memakai latar biru sangat muda + teks gelap; mode gelap tetap biru tua. Aturan di akhir style.css.
- 26 Nov 2026: Capaian Kinerja (total skor Konman) selalu tampil 2 desimal di semua tampilan & unduhan. Persen per indikator tetap tanpa desimal.
- 26 Nov 2026: Konman: capaian per indikator = kolom PENCAPAIAN (AD–AL), dibatasi maks. 110%. Kolom PENYESUAIAN dihapus pemilik dari sheet dan tidak dipakai lagi. Total skor = akumulasi kolom SKOR (AM–AU, dibulatkan 2 desimal) dikurangi pengurang kepatuhan.
- 25 Nov 2026: Menu Notulensi (sidebar, di atas Data live; menu ☰ di HP): Buat Notulen Baru (Admin) & Riwayat Notulen (Admin & Lihat). Format FR.SMT.019 persis (templat `assets/notulen/FR.SMT.019.docx`, diisi JSZip untuk Word; PDF lewat dialog cetak). Bisa sisip tabel, gambar, kartu dashboard (html2canvas), teks standar, templat per jenis rapat. Action item otomatis jadi tugas di tab "Tugas Lain" (jenis Tindak Lanjut Rapat; dihapus dari notulen → Dibatalkan). PIC dipilih dari Data - Pegawai atau "Lainnya" (tulis sendiri). Data di tab "Notulen" & "Notulen Isi". Apps Script VERSI 12.
- 25 Nov 2026: Menu baru "Perbaikan Berkelanjutan" (kartu Perbaikan dipindah dari Evaluasi + kartu Audit Internal). Data dari tab "Audit Internal" (satu baris per temuan NC/OFI) dan "Audit Internal - Skor" (skor per elemen). Temuan audit juga disalin ke tab Perbaikan Berkelanjutan dengan Sumber = Audit Internal. Hasil audit ISO lain ditambahkan ke tab yang sama. Apps Script VERSI 11 (deployment versi 29).
- 25 Nov 2026: Laporan bulanan punya tombol "← Kembali ke dashboard"; tombol back browser menutup laporan.
- 25 Nov 2026: Menu "Cetak ringkasan" dan "Export Excel" digabung jadi satu menu "Unduh / Cetak" (PDF atau Excel).
- 25 Nov 2026: Sorotan "Perlu perhatian" pada kartu hanya untuk akun Admin, tanpa angka, hanya masalah mendesak:
  indikator Konman < 95%, pengurang kepatuhan, KRI merah, kejadian fraud, inovasi lewat target,
  perbaikan berkelanjutan belum dimulai ≥ 5. Hal administratif tidak disorot.
- 25 Nov 2026: Animasi grafik (garis, batang, cincin, donat) diputar ulang setiap tab dibuka; menunggu sampai kartu terlihat
  (`assets/anim.js`).
- 25 Nov 2026: Grafik Banding Tahun Lalu menampilkan angka hanya di bulan terpilih.
- 25 Nov 2026: Rekap Pembelajaran: pencarian judul di Kalender, grafik bergaya Ringkasan, tabel per judul saat satu kategori
  dipilih; Banding Tahun Lalu diletakkan di bawah Kepatuhan.
- Maturity Level tetap menu sendiri (klien akan menambah datanya).
- Bulan yang tampil saat dibuka = bulan terakhir yang realisasi Konman-nya minimal separuh terisi (disengaja).
- Survei kepuasan anonim di dalam dashboard; pertanyaan bisa disunting dari sheet.
  Bidang: JAR, PKU, K3LKAM, PBJ, MNGT, Others. Peran: Manajemen / Pengambil Keputusan, Pengelola, Kolaborator Data, Viewer, Others.

## Struktur kode
- `index.html` — kerangka halaman & menu. `assets/style.css` — semua gaya.
- `assets/dashboard.js` — inti (`window.DashApp`): data, tab, kartu, notifikasi "Perlu perhatian", Tugas Tim.
- `assets/common.js` (`window.Dash`): api, format angka, nama bulan.
- `assets/rendik2.js` — Rekap Pembelajaran. `assets/banding.js` — Banding Tahun Lalu. `assets/grafik.js` — grafik bersama.
- `assets/lapbulan.js`, `assets/pptbulan.js` — Laporan bulanan (Word/PDF/PPT). `assets/cetak.js` — Unduh / Cetak PDF.
  `assets/export.js` — Excel. `assets/riwayat.js` — Riwayat perubahan. `assets/survei.js` — survei.
- `assets/notulen.js` — Notulensi rapat (editor, riwayat, unduh Word/PDF).
- `assets/fitur.js` — mode presentasi & navigasi. `assets/anim.js` — animasi grafik. `assets/versi.js` — catatan rilis.

## Tertunda / ide
- **JANGAN ikut dipasang** saat pemilik bilang "pasang" untuk perubahan lain. Cabang `contoh-ppt-dashboard` (disimpan, pemilik masih ragu, 2 Des 2026) baru dipasang bila pemilik menyebutnya secara khusus (mis. "pasang PPT dashboard"): unduh PowerPoint dashboard (Admin) dengan templat resmi PLN `assets/ppt/templat-pln.pptx` (assets/pptdash.js, slide PptxGenJS dipindah ke paket templat via JSZip; branding "UPDL SEMARANG" di bawah logo PLN). Belum diuji di PowerPoint asli.
- Cabang `contoh-istilah` (26 Nov 2026, Kamus istilah: penjelasan istilah + menu Kamus istilah, assets/istilah.js) belum pernah dipasang; tanyakan pemilik.
- Data Kelas/Peserta 2025 untuk Pembanding Tahun Lalu (sudah ditawarkan).
- Riwayat perubahan: tab "Log Perubahan" dibuat 25 Nov 2026 dan diisi ulang dari riwayat versi Drive + penanda data. Pencatatan otomatis (onEdit / simpan dashboard) belum terbukti jalan; cek saat ada edit berikutnya.
- Penyebaran survei ke pengguna.
