/* Ringkasan Masukan Peserta (Evaluasi Level 1): komentar yang berisi masukan dikelompokkan per kategori
   (Instruktur, Materi, Sarpras tatap muka, Sarpras online) lalu per tema. Persentase = bagian dari seluruh masukan
   pada kategori itu. Sumber: tab Perbaikan Berkelanjutan (kolom Kategori Komentar) + komentar Data - Instruktur EL1. */
(function () {
  var A = function () { return window.DashApp; }, D = window.Dash, esc = D.esc;
  var st = { kat: 'MAT', buka: {} };
  var KAT = [['INS', 'Instruktur'], ['MAT', 'Materi'], ['OFF', 'Sarpras tatap muka'], ['ON', 'Sarpras online']];
  var NEG = /\b(kurang|perlu|sebaiknya|seharusnya|harusnya|perbanyak|diperbanyak|ditambah|ditambahkan|tambahkan|penambahan|mohon|harap|saran|lebih baik (lagi|jika|kalau|apabila|bila)|bisa lebih|dapat lebih|ditingkatkan|tingkatkan|update|diupdate|diperbarui|perbarui|diperbaharui|belum|rusak|kendala|gangguan|lambat|lemot|sulit|susah|bau|kotor|panas|gerah|kepanasan|kedinginan|terlalu|bingung|bosan|membosankan|monoton|mengantuk|ngantuk|putus|error|macet|terganggu|minim|sempit|terbatas|kalau bisa|alangkah|diharapkan|tidak (jelas|terdengar|sesuai|efektif|fokus|tepat|nyaman|lancar|stabil|berfungsi|memadai|tersedia|bisa|dapat|maksimal|optimal|kondusif|menarik|interaktif|baik|relevan|ada (alat|fasilitas|wifi|air|modul|materi))|tdk (jelas|sesuai|baik|bisa))\b/i;
  var BUKAN = /^\W*(tidak ada|tdk ada|gak ada|nggak ada|belum ada|tidak)( (saran|masukan|kendala|keluhan|komentar|kekurangan|catatan))?\W*$|(tidak|tdk|tanpa|belum) (ada )?(kendala|masalah|kekurangan|keluhan|mengantuk|bosan)|tidak (membosankan|monoton|sulit|susah|kurang|kaku|terlalu)|menghilangkan (ngantuk|kantuk|bosan|jenuh)/i;
  var TEMA = {
    INS: [
      ['Penguasaan dan penyampaian materi', /materi|penyampaian|menyampaikan|menjelaskan|penjelasan|paham|dipahami|kuasai|menguasai|sistematis|runtut|metode/i],
      ['Lebih interaktif, tidak monoton', /interaktif|diskusi|tanya|ice ?breaking|games?|monoton|bosan|membosankan|ngantuk|mengantuk|semangat|melibatkan|aktif/i],
      ['Metode mengajar kelas online', /zoom|online|daring|virtual|teams|meet/i],
      ['Tambah praktik dan contoh', /praktik|praktek|contoh|kasus|studi|simulasi|demo|pengalaman/i],
      ['Kejelasan suara dan tempo', /suara|volume|keras|pelan|cepat|tempo|terdengar|mic|jelas/i],
      ['Manajemen waktu', /waktu|durasi|on ?time|molor|terlambat|jadwal|istirahat/i],
      ['Bahan presentasi', /slide|ppt|presentasi|modul|bahan|tampilan/i]
    ],
    MAT: [
      ['Relevansi dengan pekerjaan/unit', /relevan|pekerjaan|unit|lapangan|kebutuhan|implementasi|penerapan/i],
      ['Materi perlu diperbarui', /update|terbaru|terkini|diperbarui|perbarui|perbaharui|kekinian|up to date|uptodate|revisi|versi baru/i],
      ['Tambah contoh/studi kasus nyata', /contoh|kasus|studi|case|real|nyata|ilustrasi|pengalaman/i],
      ['Tambah praktik/simulasi', /praktik|praktek|simulasi|hands.?on|demo/i],
      ['Waktu/durasi kurang', /waktu|durasi|singkat|hari|jam\b|terburu|kurang lama|diperpanjang/i],
      ['Pelatihan diadakan lagi/rutin', /diadakan|rutin|berkala|lagi|refresh|penyegaran|kelanjutan/i],
      ['Modul/bahan dibagikan', /modul|bahan|soft ?copy|ppt|file|handout|slide|dibagikan|e-?book/i],
      ['Materi lanjutan/lebih mendalam', /lanjutan|mendalam|lebih dalam|advance|tingkat lanjut|level|detail|spesifik|rinci/i],
      ['Materi terlalu padat atau sulit', /padat|terlalu banyak|sulit|berat|kompleks|rumit|cepat|bingung/i],
      ['Penyajian lebih menarik (video, multimedia)', /membosankan|datar|ngantuk|video|menarik|multimedia|animasi|ditingkatkan|tingkatkan/i],
      ['Soal dan tes evaluasi', /soal|test\b|tes\b|ujian|pilihan jawaban|post ?test|pre ?test|nilai/i],
      ['Pelaksanaan online dan aplikasi', /online|daring|offline|aplikasi|record|lms|zoom/i],
      ['Kurang sesuai (tanpa rincian)', /tidak sesuai|kurang sesuai|tidak baik|tdk baik|tidak cocok|kurang baik|tidak komprehensif|kurang komprehensif|kurang lengkap/i]
    ],
    OFF: [
      ['Alat praktik/alat uji kurang atau rusak', /alat|peralatan|uji|lab\b|laborat|praktik|praktek|workshop|material|sparepart|trainer|kit\b/i],
      ['Meja, kursi dan ruang kelas', /meja|kursi|ruang|kelas|sempit|penerangan|lampu|pencahayaan/i],
      ['Suhu ruang dan AC', /\bac\b|a\.c|panas|dingin|gerah|suhu|kipas|pendingin|sejuk|pengap/i],
      ['Asrama dan kamar', /asrama|kamar|kasur|bantal|selimut|wisma|penginapan|tempat tidur|guest ?house|mess/i],
      ['Kebersihan toilet dan kamar mandi', /toilet|wc|kamar mandi|urinoir|wastafel|kebersihan|kotor|bau|pesing/i],
      ['Sarana umum (ibadah, parkir, air)', /mushola|musholla|masjid|ibadah|parkir|olahraga|gym|kantin|laundry|air\b/i],
      ['Konsumsi', /makan|konsumsi|snack|menu|kopi|minum|catering|katering|prasmanan|coffee/i],
      ['Proyektor dan pengeras suara', /proyektor|projector|lcd|layar|screen|speaker|sound|mic|mikrofon|audio|pengeras/i],
      ['Internet/Wi-Fi', /wifi|wi-fi|internet|jaringan|sinyal|koneksi/i]
    ],
    ON: [
      ['Lebih fokus jika tatap muka', /fokus|offline|tatap muka|luring|langsung|disambi|pekerjaan|kerjaan|lapangan|kantor/i],
      ['Modul, materi dan rekaman digital', /modul|materi|rekaman|record|file|ppt|bahan|download|unduh|e-?book/i],
      ['Koneksi internet', /sinyal|internet|koneksi|jaringan|wifi|putus|lemot|lag|buffer|disconnect/i],
      ['Akses platform (LMS/Zoom)', /lms|zoom|teams|meet|aplikasi|login|akses|platform|link|sistem|website|server|hxms|catalyst/i],
      ['Interaksi dan kuis online', /interaktif|interaksi|kuis|quiz|diskusi|forum|tanya|games?/i],
      ['Waktu dan durasi sesi', /waktu|durasi|jam|lama|singkat|istirahat|jadwal/i],
      ['Kualitas suara dan video', /suara|audio|video|gambar|mic|terdengar|echo|kamera|layar|share screen/i]
    ]
  };
  function s(v) { return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim(); }
  function kat(k) { k = s(k).toLowerCase(); return /^ins/.test(k) ? 'INS' : /^mat/.test(k) ? 'MAT' : /^sar/.test(k) ? 'OFF' : /^dig/.test(k) ? 'ON' : null; }
  function masukan(t) { return t.split(' ').length >= 2 && !BUKAN.test(t) && NEG.test(t); }
  function bln(v) { var m = s(v).match(/^(\d{4})-(\d{2})/) || s(v).match(/^\d{1,2}\/(\d{1,2})\/(\d{4})/); return !m ? null : m[0].indexOf('-') > 0 ? [+m[1], +m[2]] : [+m[2], +m[1]]; }
  function dalam(v) { var S = A().S, b = bln(v); return !b || (b[0] === S.tahun && b[1] <= S.bulan); }
  function umum(t) { return /tanpa rincian/.test(t.nama) ? (/^Lainnya/.test(t.nama) ? 2 : 1) : 0; }   // tema tanpa rincian di bawah, tanpa nomor
  function kumpul() {
    var S = A().S, o = {}, lihat = {};
    KAT.forEach(function (k) { o[k[0]] = { kom: 0, m: [] }; });
    // komentar sama dalam satu kelas dihitung sekali (sama seperti data instruktur dari server)
    var tambah = function (c, t, kelas) { var x = o[c], key = c + '|' + kelas + '|' + t.toLowerCase(); if (lihat[key]) return; lihat[key] = 1; x.kom++; if (masukan(t)) x.m.push({ t: t, kelas: kelas }); };
    D.rows(S.data.tindaklanjut).forEach(function (r) {
      var c = kat(r['Kategori Komentar']), t = s(r['Komentar']); if (!c || c === 'INS' || t.split(' ').length < 2 || !dalam(r['Tgl Mulai'] || r['Tgl Selesai'])) return;
      tambah(c, t, s(r['Judul Diklat']) + (s(r['Angkatan']) ? ' · Angkatan ' + s(r['Angkatan']) : ''));
    });
    var E = S.data.eval && S.data.eval.instruktur;
    ((E && E.pel) || []).forEach(function (p) { if (!dalam(p[1])) return; (p[8] || []).forEach(function (t) { t = s(t); if (t.split(' ').length >= 2) tambah('INS', t, s(p[2]) + (p[3] ? ' · Angkatan ' + p[3] : '')); }); });
    KAT.forEach(function (k) {
      var x = o[k[0]], th = {};
      x.m.forEach(function (m) { var hit = TEMA[k[0]].filter(function (z) { return z[1].test(m.t); }); (hit.length ? hit.map(function (z) { return z[0]; }) : ['Lainnya / tanpa rincian']).forEach(function (n) { (th[n] = th[n] || []).push(m); }); });
      x.tema = Object.keys(th).map(function (n) { return { nama: n, L: th[n], p: th[n].length / x.m.length }; })
        .sort(function (a, b) { return umum(a) - umum(b) || b.L.length - a.L.length; });
    });
    return o;
  }
  function periode() { var S = A().S; return S.bulan > 1 ? 'Januari–' + A().namaBulan(S.bulan) + ' ' + S.tahun : A().namaBulan(S.bulan) + ' ' + S.tahun; }
  /* isi satu kategori; cetak = tanpa tombol buka-tutup, tema tidak dibuka */
  function isiKat(o, kat, cetak) {
    var x = o[kat], nmKat = KAT.filter(function (k) { return k[0] === kat; })[0][1];
    var top = x.tema.filter(function (t) { return !umum(t); }).slice(0, 10), lain = x.tema.filter(umum);
    var baris = function (t, i) {
      var pc = Math.round(t.p * 100), id = kat + '|' + t.nama, buka = !cetak && !!st.buka[id], tag = cetak ? 'div' : 'button';
      return '<li class="km-r' + (i < 0 ? ' km-lain' : '') + '"><' + tag + (cetak ? ' class="km-h"' : ' type="button" class="km-h" data-kmt="' + esc(id) + '" aria-expanded="' + buka + '"') + '>' +
        '<span class="km-no">' + (i < 0 ? '–' : i + 1) + '</span><span class="km-n">' + esc(t.nama) + '<small>“' + esc(t.L[0].t.length > 110 ? t.L[0].t.slice(0, 108) + '…' : t.L[0].t) + '”</small></span>' +
        '<span class="km-bar"><i style="width:' + Math.max(2, pc) + '%"></i></span><span class="km-v"><b class="num">' + pc + '%</b><small>' + t.L.length + ' masukan</small></span></' + tag + '>' +
        (buka ? '<ul class="km-isi">' + t.L.slice(0, 60).map(function (m) { return '<li>' + esc(m.t) + '<small>' + esc(m.kelas) + '</small></li>'; }).join('') + (t.L.length > 60 ? '<li class="desc">dan ' + (t.L.length - 60) + ' masukan lain</li>' : '') + '</ul>' : '') + '</li>';
    };
    return x.m.length ?
      '<div class="km-sum"><b class="num">' + x.m.length + '</b> masukan dari ' + D.fmt(x.kom, 0) + ' komentar tentang ' + esc(nmKat.toLowerCase()) + ' (' + D.fmt(x.m.length / x.kom * 100, 0) + '%); sisanya berupa apresiasi atau jawaban singkat.</div>' +
      '<ol class="km-list">' + top.map(baris).join('') + lain.map(function (t) { return baris(t, -1); }).join('') + '</ol>' +
      (cetak ? '' : '<div class="note">Persentase = jumlah masukan yang menyebut tema tersebut ÷ seluruh masukan kategori ' + esc(nmKat) + '. Satu masukan bisa menyebut lebih dari satu tema. Komentar yang sama dalam satu kelas dihitung sekali. Sumber: ' + (kat === 'INS' ? 'Data - Instruktur EL1' : 'Perbaikan Berkelanjutan (kolom Kategori Komentar)') + '.</div>')
      : '<div class="empty">Belum ada masukan peserta untuk kategori ' + esc(nmKat) + ' pada ' + esc(periode()) + '.</div>';
  }
  function render() {
    var el = document.getElementById('kmBody'); if (!el) return;
    var S = A().S; if (!S.data) return;
    var o = kumpul();
    document.getElementById('kmDesc').textContent = 'Komentar Evaluasi Level 1 ' + periode() + ' yang berisi masukan, dikelompokkan per tema. Klik tema untuk membaca komentarnya.';
    var seg = '<div class="seg km-seg" role="group" aria-label="Kategori komentar">' + KAT.map(function (k) { return '<button type="button" data-km="' + k[0] + '" aria-pressed="' + (k[0] === st.kat) + '">' + esc(k[1]) + ' <span class="num">' + o[k[0]].m.length + '</span></button>'; }).join('') + '</div>';
    el.innerHTML = seg + isiKat(o, st.kat, false);
  }
  /* untuk Unduh / Cetak PDF: keempat kategori sekaligus */
  function htmlCetak() {
    var o = kumpul();
    return KAT.map(function (k) { return '<div class="km-cetak"><h3>' + esc(k[1]) + '</h3>' + isiKat(o, k[0], true) + '</div>'; }).join('') +
      '<div class="note">Persentase = jumlah masukan yang menyebut tema ÷ seluruh masukan kategorinya; satu masukan bisa menyebut lebih dari satu tema. Komentar yang sama dalam satu kelas dihitung sekali.</div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-km]'); if (b) { st.kat = b.getAttribute('data-km'); render(); return; }
    var t = e.target.closest && e.target.closest('[data-kmt]'); if (t) { var id = t.getAttribute('data-kmt'); st.buka[id] = !st.buka[id]; render(); }
  });
  window.DashKomentar = { render: render, htmlCetak: htmlCetak, _kumpul: kumpul };
})();
