/* Nomor versi website & catatan rilis.
   Aturan: X.Y — Y naik satu kali untuk setiap hari yang ada pembaruannya (2.0 = tampilan baru 13 Nov 2026).
   SATU HARI = SATU VERSI: semua penambahan, perubahan, dan perbaikan bug di hari yang sama digabung ke satu entri
   (entri hari itu diperbarui, bukan entri baru). Versi baru hanya untuk hari baru yang ada perubahannya.
   X naik hanya bila tampilan berubah total. Maksimal 3 poin per kategori. */
(function () {
  // b = Baru, l = Lebih baik, p = Diperbaiki (masing-masing maksimal 2–3 poin)
  var RILIS = [
    { v: '2.14', t: '31 Des 2026', b: ['Unduh / Cetak PDF: pilihan tempel tanda tangan TL EPMK langsung di kolom tanda tangan'], l: ['Unduh / Cetak → Pilih bagian sendiri: Evaluasi bisa dipilih per level (Level 1 kepuasan peserta, Level 1 penilaian instruktur, Level 2, Level 3, Level 4, ROTI, Sertifikat); tiap level tercetak sebagai bagian sendiri'], p: ['Grafik tunggal di PDF (mis. Status Sertifikat) kini tercetak selebar halaman'] },
    { v: '2.13', t: '14 Des 2026', b: ['Input Data → Unggah file tarikan: seret file tarikan HXMS (EL1 per jadwal, Instruktur EL1, KSA EL2, EL2 resume, Sertifikat) dan dashboard memasukkan baris baru & memperbarui yang berubah tanpa dobel, termasuk data selipan (tanggalnya di tengah data lama)', 'File tarikan Komentar EL1 langsung masuk ke Perbaikan Berkelanjutan tanpa dobel; PIC & Status baris baru terisi otomatis'],
      l: ['Komentar hambatan/dukungan EL2 otomatis masuk ke Perbaikan Berkelanjutan setelah file EL2 resume diunggah'], p: [] },
    { v: '2.12', t: '4 Des 2026', b: ['Unduh / Cetak: pilihan "Pilih bagian sendiri" — centang bagian yang mau dicetak (mis. hanya Audit internal, Kalender Akademik, atau Inovasi); pilihan terakhir diingat', 'Status temuan audit "Tidak Ditindaklanjuti" untuk OFI yang diputuskan tidak dikerjakan'],
      l: ['Batang grafik yang belum mencapai target memakai satu warna (pink) di semua grafik; grafik Ringkasan Login menampilkan angka & tanggal', 'Pemberitahuan versi baru hanya muncul otomatis untuk Admin; judul menu samping tetap terlihat saat menu digulir; Notulensi & Laporan bulanan dimuat saat dibuka agar dashboard lebih ringan', 'OFI audit tidak punya tenggat wajib: hanya NC yang dihitung "lewat tenggat" dan disorot', 'Halaman yang sedang dibuka (Rekap Pembelajaran) kini ikut mencetak realisasi per kategori, kalender, biaya, dan kualitas delivery'], p: ['Warna keterangan NC di grafik Audit Internal kembali sesuai batangnya', 'Ringkasan Masukan Peserta kini benar-benar mengikuti tahun & bulan yang dipilih'] },
    { v: '2.11', t: '2 Des 2026', b: ['Ringkasan Masukan Peserta (Perbaikan Berkelanjutan): masukan per kategori Instruktur, Materi, Sarpras tatap muka, dan Sarpras online, 10 tema teratas dengan persentase; klik tema untuk membaca komentarnya', 'Kartu Butir Kepuasan Tertinggi di samping Butir Kepuasan Terendah', 'Akun Lihat bisa mengunduh/mencetak dashboard (PDF); tiap halaman diberi keterangan akun & waktu cetak dan unduhan tercatat di riwayat login'],
      l: ['Nama butir kepuasan memakai pertanyaan singkat (bukan kode seperti Dig-Sas 3 of 5); Status Sertifikat lebih ringkas: persen terbit + satu batang komposisi status', 'Perbaikan Berkelanjutan per PIC: hanya PIC yang punya masukan, 5 teratas + gabungan sisanya, batang menunjukkan persen tuntas tiap PIC', 'Laporan Kinerja Instruktur: semua komentar peserta dirangkum per tema dengan persentase'], p: ['Ringkasan Masukan Peserta kini ikut tercetak di Unduh / Cetak PDF, keempat kategori sekaligus'] },
    { v: '2.10', t: '1 Des 2026', b: ['Laporan Kinerja Instruktur (PDF) per instruktur: nilai per aspek, tren, total JP, rangkuman komentar peserta, daftar kelas; periode bisa dipilih', 'Tanda tangan TL EPMK bisa disimpan di dashboard dan langsung ditempel di laporan'], l: [], p: [] },
    { v: '2.9', t: '29 Nov 2026', b: [], l: ['Rekap Evaluasi Level 3 kini per peserta (Unit, Judul Pembelajaran, Angkatan, Nama Peserta, Skor Evaluasi, Tanggal Evaluasi); skor = rata-rata semua peserta'], p: [] },
    { v: '2.8', t: '27 Nov 2026', b: ['Action Step tiap indikator Konman diambil otomatis dari kolom Action Step sheet Konman (PPT Trajectory & Laporan bulanan)'], l: ['Grafik PPT Trajectory hanya menampilkan bulan sampai periode laporan (bulan sesudahnya dikosongkan)'], p: [] },
    { v: '2.7', t: '26 Nov 2026', b: ['Notulen terbuka sebagai jendela terpisah di atas dashboard: bisa digeser, diubah ukuran, diperkecil, atau diperbesar', 'Notulen Final yang diubah lagi diberi penanda "Diubah setelah Final" di Riwayat', 'Pencarian Kalender Pembelajaran jadi tombol kaca pembesar; kolom melebar ke kanan di tempat saat diklik'], l: ['Capaian Kinerja tampil dengan 2 angka di belakang koma (kartu, grafik, rincian, unduhan)', 'Baris judul semua tabel berwarna padat sehingga tidak tumpang tindih saat digulir', 'Mode terang: kartu sorotan ikut terang dengan tepi biru yang tegas, tetap jelas di proyektor (mode gelap tetap biru tua)'],
      p: ['Grafik Metode Pembelajaran memakai nama resmi: In Class Training, In House Training, Digital Learning, Self Learning, Blended Learning, Hybrid Learning', 'Capaian per indikator Kontrak Manajemen kini dari kolom Pencapaian dengan batas maksimal 110%; total skor = jumlah kolom Skor (2 desimal)'] },
    { v: '2.6', t: '23–25 Nov 2026', b: ['Rekap Pembelajaran per kategori (LDP, IKP KKJ, PIL, dll.): realisasi vs rencana dengan rincian per judul, kalender yang bisa dicari, realisasi biaya, dan ketepatan jadwal', 'Laporan bulanan Konman & Pemantauan Risiko (Word, PDF, PPT), Banding Tahun Lalu, survei kepuasan anonim, Struktur Organisasi berfoto, dan Notulensi rapat (format FR.SMT.019) dengan action item otomatis masuk Tugas Tim', 'Menu Perbaikan Berkelanjutan dengan kartu Audit Internal (temuan NC/OFI 2025–2026, tindak lanjut, temuan berulang, skor PP 50); sorotan "Perlu perhatian" pada kartu mendesak (Admin)'],
      l: ['Semua grafik beranimasi (garis, batang, cincin, donat) setiap kali tab dibuka; grafik Rekap Pembelajaran bergaya Ringkasan', 'Kinerja Unit: Indikator, Kepatuhan, dan Banding Tahun Lalu dalam satu tampilan rapi; Perbaikan Berkelanjutan pindah ke Evaluasi', 'Satu menu Unduh / Cetak (PDF atau Excel) dan satu tombol Unduh di Laporan bulanan (Word, PDF, PPT dengan pratinjau slide); baris yang bisa diklik diberi tanda panah; grafik Banding menampilkan angka (bulan lain saat kursor di atasnya; samar di HP)'],
      p: ['Laporan bulanan punya tombol Kembali ke dashboard, dan tombol back browser tidak lagi keluar dari dashboard; layar tidak bergeser saat ganti kategori pembelajaran', 'Foto pegawai cocok lewat NIP atau sebagian nama; kartu Evaluasi tidak bertumpuk saat jendela dipersempit', 'Donat dan batang di Perbaikan Berkelanjutan kembali tampil dan bergerak saat tab dibuka lagi'] },
    { v: '2.5', t: '18 Nov 2026', b: ['Pencarian cepat: ikon kaca pembesar atau ⌘K / Ctrl+K', 'Rincian Capaian Kinerja per bidang (PIC), proyeksi kelas akhir tahun, riwayat perubahan data di Status Data (Admin)', 'Kepuasan per Aspek: perubahan dari bulan lalu & ringkasan aspek'],
      l: ['Angka menghitung naik & batang grafik tumbuh saat muncul; angka utama lebih tegas', 'HP: kartu angka bertumpuk, termasuk 6 kartu Evaluasi (kartu di belakang mengintip di kanan, kartu "Belum diisi" di urutan terakhir, geser kiri/kanan, kartu sorotan biru tampil duluan); mode presentasi lebih kontras untuk proyektor, slide Isu dipecah dua', 'Panah teks, tombol jeda/putar, serta simbol ☰ ✓ ✕ diganti ikon garis seragam'],
      p: ['Keterangan kembali tampil di bawah judul di semua kartu (tombol ⓘ dihapus)', 'Saat dibuka selalu mulai dari tab Ringkasan, dan pindah tab selalu tampil dari data paling atas; tinggi grafik Capaian Kinerja pas dengan kartu di sebelahnya; di HP tombol ☰ kembali di kanan atas (Cari pindah ke menu ☰); tampilan tidak lagi mengecil sesaat saat kartu digeser; tumpukan kartu Rekap Pembelajaran tidak lagi muncul di tab lain; angka di dalam lingkaran tidak lagi mepet tepi; tumpukan HP: kartu dobel dipecah jadi kartu sendiri, sudut bayangan melengkung, ukuran tumpukan & titik penanda mengikuti rasio emas'] },
    { v: '2.4', t: '17 Nov 2026', b: ['Grafik mini 12 bulan di kartu angka (layar lebar) & Kepatuhan sebagai matriks aspek × bulan', 'Rincian Capaian Kinerja: dari mana angka total terbentuk', 'Jendela pop-up: ✕ untuk menutup, tombol ← Kembali di jendela lapis kedua (juga tombol kembali HP); daftar panjang digulir sendiri, grafik tetap diam'],
      l: ['Proporsi rasio emas: lebar kolom, tangga huruf, jarak & lengkungan sudut seragam; teks keterangan lebih besar dan kontras, huruf terkecil kini 12px, satu jenis huruf di semua perangkat; Ringkasan lebih padat (ikon sebaris judul, grafik lebih lebar)', 'Kartu sorotan selalu paling atas di tabnya; tombol pilihan tepat di bawah judul kartu; tulisan grafik di HP kini terbaca (min. 12px)', 'Halaman login baru dan sapaan saat memuat data; menu ☰ di HP bisa digeser ke bawah untuk menutup; mode presentasi dengan ukuran huruf seragam & tombol kontrol yang tidak bergeser'], p: ['Skala sumbu grafik lebih rapat, angka peta risiko tanpa lingkaran putih', 'Teks di kartu sorotan biru (peringatan, baris tabel, garis grafik) kini terbaca di mode terang', 'Jendela pop-up tidak lagi melewati layar (isinya digulir); kartu sorotan tanpa tepi gelap di Safari; bilah navigasi bawah tidak muncul di halaman login; teks daftar dan matriks Kepatuhan tidak lagi keluar dari kartu di HP; catatan sumber di bawah halaman lebih ringkas; akun Lihat tidak lagi melihat nama file sumber & menu Status data; Panduan dengan ikon menu & ilustrasi kecil, akun Lihat ditulis ulang & jendela Pembaruan Data yang ringkas; menu Cetak khusus Admin; Struktur Organisasi: kotak nama jelas di mode terang, alih daya dibuka per sub bidang; kartu Evaluasi lebih ringkas, pilihan tab sejajar judul di desktop; jarak atas & bawah kartu seragam (8·13·21) di semua tab; tampilan lebih tenang ala Apple: keterangan judul di tombol ⓘ, batang daftar satu warna, Capaian Kinerja lebih ringkas; emoji diganti ikon garis seragam; keterangan kartu angka juga di tombol ⓘ; keterangan yang muncul saat disorot tidak lagi mengubah ukuran kartu; angka kartu tidak lagi tertimpa lingkaran persen'] },
    { v: '2.3', t: '16 Nov 2026', b: [],
      l: [], p: ['Bilah tab bawah di HP bisa digeser ke kiri/kanan lagi'] },
    { v: '2.2', t: '15 Nov 2026', b: ['Kartu sorotan biru tua: satu informasi terpenting di setiap tab', 'Bilah tab bawah di HP kini berikon'],
      l: ['Mode terang lebih bersih: latar polos, kartu putih solid, bayangan lembut', 'Ikon kartu dalam kotak warna pastel sesuai status; label tanpa huruf kapital', 'Huruf judul & angka Plus Jakarta Sans'], p: [] },
    { v: '2.1', t: '14 Nov 2026', b: ['Tema warna PLN; pink khusus lingkaran panah pembuka rincian', 'Dashboard langsung tampil dari data terakhir, dan server mengirim paket data jadi sehingga jauh lebih cepat', 'Navigasi bawah di HP ala Safari; waktu perubahan data sumber & pemeriksaan kualitas data; nomor versi & catatan rilis'],
      l: ['Penanda klik seragam dan angka di semua grafik tren; Pengaturan pindah ke menu ☰', 'Selalu dibuka di tab Ringkasan; tidak perlu login ulang setelah menutup tab (selama sesi 6 jam)', 'Akun Lihat lebih ringkas; isi halaman tidak lagi terlihat di atas kepala halaman'], p: ['Safari iPhone: garis bayangan di bawah bilah tab dan halaman terpotong di tema gelap', 'Di HP, halaman di belakang menu ☰ dan jendela pop-up tidak lagi ikut bergulir', 'Tinggi batang Capaian Kinerja sebanding nilainya; Panduan dirapikan'] },
    { v: '2.0', t: '13 Nov 2026', b: ['Tampilan baru: halaman Ringkasan, menu samping, tema terang/gelap', 'Mode presentasi, cetak / simpan PDF, dan rincian berlapis dari grafik & daftar', 'Pengaturan lewat website, pengingat tugas Admin, logo PLN'],
      l: ['Grafik tren di Ringkasan, Rekap Pembelajaran, dan Evaluasi', 'Kepala halaman mengambang saat digulir; lengkung sudut seragam', 'Satu tugas boleh punya lebih dari satu PIC'], p: ['Slide presentasi terpotong dan kartu yang diperbesar buram', 'Laporan PDF: ukuran huruf seragam, tidak ada tulisan keluar kotak', 'Panel Risiko Fraud berantakan; data Rendiklat sempat gagal terbaca'] },
    { v: '1.2', t: '12 Nov 2026', b: ['Akun Admin & Lihat: data hanya tampil setelah login', 'Input data langsung dari dashboard; pengingat email bulanan'],
      l: ['Data dimuat lebih cepat; evaluasi per jadwal'], p: ['Pembacaan kolom data evaluasi yang tidak sesuai'] },
    { v: '1.1', t: '10 Nov 2026', b: ['Struktur organisasi, IDP pegawai, dan inovasi'],
      l: [], p: ['Tata letak bagan struktur organisasi'] },
    { v: '1.0', t: '5 Nov 2026', b: ['Rilis awal: kinerja Konman, Rendiklat, evaluasi pembelajaran, dan risiko'],
      l: [], p: [] }
  ];
  var KINI = RILIS[0];
  var A = function () { return window.DashApp; }, $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // nomor versi kecil di baris kredit bawah
  var cr = document.querySelector('.sheet > .credit');
  if (cr) cr.insertAdjacentHTML('beforeend', '<span class="dot" aria-hidden="true">·</span><button type="button" class="ver-btn" data-rilis title="Lihat catatan rilis">v' + KINI.v + '</button>');
  // menu ☰ › Catatan rilis
  var g = $('guideBtn');
  if (g) g.insertAdjacentHTML('afterend', '<button class="mi" role="menuitem" type="button" data-rilis><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4l-5.2 2.7 1-5.8L3.5 9.2l5.9-.9z"/></svg>Catatan rilis <small class="mi-ver">v' + KINI.v + '</small></button>');

  function buka(baru) {
    if (!A() || !A().openModal) return;
    var daftar = baru ? RILIS.slice(0, 1) : RILIS;
    A().openModal('<div class="modal-h"><div><div class="desc">' + (baru ? 'Pembaruan dashboard' : 'Riwayat pembaruan dashboard') + '</div><h3>' + (baru ? 'Ada yang baru di v' + KINI.v : 'Catatan rilis') + '</h3></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="rl">' + daftar.map(function (r, i) {
        var kat = [['b', '<svg class="ik-s" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z"/></svg> Baru'], ['l', '<svg class="ik-s" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11l5-5 5 5M12 6v13"/></svg> Lebih baik'], ['p', '<svg class="ik-s" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-3-3 8-8M4 20l6-6"/></svg> Diperbaiki']].filter(function (k) { return r[k[0]] && r[k[0]].length; });
        return '<section class="rl-i' + (i === 0 ? ' kini' : '') + '"><div class="rl-h"><b>v' + esc(r.v) + '</b><small>' + esc(r.t) + '</small></div>' +
          kat.map(function (k) { return '<div class="rl-k"><span>' + k[1] + '</span><ul>' + r[k[0]].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>'; }).join('') + '</section>';
      }).join('') + '</div>' +
      (baru ? '<div class="ig-aksi"><button type="button" class="btn" data-rilis>Lihat semua catatan rilis</button><button type="button" class="btn primary" data-close>Mengerti</button></div>' :
        '<p class="note">Satu versi untuk setiap hari pembaruan. X naik bila tampilan berubah total.</p>'), 'rilis');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-rilis]'); if (!b) return;
    var mm = $('mainMenu'); if (mm && !mm.hidden && $('menuScrim')) $('menuScrim').click();
    setTimeout(function () { buka(false); }, 60);
  });
  // pemberitahuan sekali setiap versi naik (setelah dashboard termuat & tidak ada jendela lain)
  var tunggu = setInterval(function () {
    var a = A(); if (!a || !a.S || !a.S.data || $('app').hidden) return;
    clearInterval(tunggu);
    // permintaan pemilik: 30 Nov 2026 pemberitahuan pembaruan tidak muncul otomatis (tetap bisa dibuka dari menu)
    var hari = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // tanggal WIB
    if (['2026-11-30'].indexOf(hari) >= 0) return;
    if (!a.admin()) return;   // catatan rilis otomatis hanya untuk Admin (akun Lihat tetap bisa membuka dari menu)
    var lihat = null; try { lihat = localStorage.getItem('updl_versi'); } catch (x) { /* abaikan */ }
    var bandingV = function (a, b) { a = String(a || '0').split('.'); b = String(b || '0').split('.'); return (+a[0] - +b[0]) || ((+a[1] || 0) - (+b[1] || 0)); };
    if (lihat === KINI.v || parseFloat(lihat) >= 3 || bandingV(lihat, KINI.v) > 0) { try { localStorage.setItem('updl_versi', KINI.v); } catch (x) { /* abaikan */ } return; }
    var coba = setInterval(function () {
      if (!$('modal').hidden) return;   // tunggu pengingat Admin ditutup
      clearInterval(coba);
      try { localStorage.setItem('updl_versi', KINI.v); } catch (x) { /* abaikan */ }
      buka(true);
    }, 1500);
  }, 1000);
  window.DashVersi = KINI.v;
})();
