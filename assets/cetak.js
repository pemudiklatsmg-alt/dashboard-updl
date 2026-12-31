/* Cetak / Simpan PDF: laporan disusun khusus untuk kertas A4 tegak (sama di Safari & Chrome).
   Pilihan: Ringkas 1 halaman · Lengkap per bagian · Halaman yang sedang dibuka. */
(function () {
  var A = window.DashApp, D = window.Dash; if (!A || !D) return;
  var $ = function (id) { return document.getElementById(id); }, esc = D.esc;
  var LEBAR_COBA = [1200, 1100, 1000, 920, 860, 800, 740, 680, 620, 560, 520];   // lebar tata letak isi (px) yang dicoba sebelum diperkecil ke kertas
  var MM = 96 / 25.4;               // px per mm
  var KERTAS = { w: 190 * MM, h: 277 * MM };   // A4 tegak dikurangi margin 10 mm

  var BAG = [
    { k: ['bulanan'], n: 'Capaian Kinerja per Bulan' }, { k: ['indikator'], n: 'Indikator Kinerja & Kepatuhan' }, { k: ['maturity'], n: 'Maturity Level' },
{ k: ['ringkasan', 'pemb-grafik'], n: 'Rekap Pembelajaran' }, { k: ['evaluasi', 'eval-grafik'], n: 'Evaluasi Pembelajaran' }, { k: ['perbaikan', 'masukan'], n: 'Perbaikan Berkelanjutan' }, { k: ['audit'], n: 'Audit Internal' },
    { k: ['pengembangan'], n: 'Pengembangan Pegawai & Inovasi' }, { k: ['isu'], n: 'Isu & Pihak Berkepentingan' },
    { k: ['risiko'], n: 'Peta Risiko' }, { k: ['kri'], n: 'Key Risk Indicator' }, { k: ['fraud'], n: 'Risiko Fraud (FRA)' }
  ];
  /* pilihan "Pilih bagian sendiri": [menu, [[kunci data-bagian, nama]]] */
  var PILIH = [
    ['Kinerja Unit', [['bulanan', 'Capaian kinerja per bulan'], ['banding', 'Banding tahun lalu'], ['indikator', 'Indikator kinerja & kepatuhan']]],
    ['Maturity Level', [['maturity', 'Maturity Level proses bisnis']]],
    ['Rekap Pembelajaran', [['ringkasan', 'Angka utama pembelajaran'], ['pemb-grafik', 'Grafik pembelajaran'], ['rendik-kat', 'Realisasi per kategori'], ['rendik-biaya', 'Realisasi biaya'], ['rendik-mutu', 'Kualitas delivery']]],
    ['Kalender Akademik', [['rendik-kal', 'Kalender akademik (jadwal pembelajaran)']]],
    ['Evaluasi Pembelajaran', [['ev-l1k', 'Level 1 · Kepuasan peserta'], ['ev-l1i', 'Level 1 · Penilaian instruktur'], ['ev-l2', 'Level 2 · KSA, Confidence & Commitment'], ['ev-l3', 'Level 3 · Dampak pada perilaku'], ['ev-l4', 'Level 4 · Dampak pada kinerja'], ['ev-roti', 'ROTI'], ['ev-sert', 'Sertifikat']]],
    ['Perbaikan Berkelanjutan', [['perbaikan', 'Status tindak lanjut & per PIC'], ['masukan', 'Ringkasan masukan peserta'], ['audit', 'Audit internal']]],
    ['Pengembangan Pegawai', [['idp', 'Pengembangan pegawai (IDP)']]],
    ['Inovasi', [['inovasi', 'Pengembangan inovasi']]],
    ['Risiko & Mutu', [['isu', 'Isu & pihak berkepentingan'], ['risiko', 'Peta risiko'], ['kri', 'Key Risk Indicator'], ['fraud', 'Risiko fraud (FRA)']]]
  ];
  var KUNCI_PILIH = 'updl.cetakPilih';
  var LAMA_EV = { evaluasi: ['ev-l2', 'ev-l3', 'ev-l4', 'ev-roti', 'ev-sert'], 'eval-grafik': ['ev-l1k', 'ev-l1i', 'ev-sert'], 'ev-l1': ['ev-l1k', 'ev-l1i'] };   // pilihan tersimpan versi lama
  function bacaPilih() {
    try {
      var v = JSON.parse(localStorage.getItem(KUNCI_PILIH) || 'null'); if (!v || !v.length) return null;
      var o = []; v.forEach(function (k) { (LAMA_EV[k] || [k]).forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); });
      return o;
    } catch (e) { return null; }
  }
  var TAB = { kinerja: ['bulanan', 'banding', 'indikator'], maturity: ['maturity'], pembelajaran: ['ringkasan', 'pemb-grafik', 'rendik-kat', 'rendik-kal', 'rendik-biaya', 'rendik-mutu'], evaluasi: ['evaluasi', 'eval-grafik'], perbaikan: ['perbaikan', 'masukan', 'audit'], sdm: ['pengembangan'], risiko: ['isu', 'risiko', 'kri', 'fraud'] };

  function salin(el) {
    var c = el.cloneNode(true); c.hidden = false;
    if (el.id === 'kmPanel' && window.DashKomentar && DashKomentar.htmlCetak) {   // masukan peserta: cetak keempat kategori
      var kb = c.querySelector('#kmBody'); if (kb) kb.innerHTML = DashKomentar.htmlCetak();
      var kd = c.querySelector('#kmDesc'); if (kd) kd.textContent = kd.textContent.replace(/ Klik tema untuk membaca komentarnya\.$/, '');
    }
    c.removeAttribute('id');
    Array.prototype.forEach.call(c.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
    Array.prototype.forEach.call(c.querySelectorAll('[hidden]'), function (x) { if (!x.closest('.modal')) x.hidden = false; });
    return c;
  }
  var PANEL = { idp: 'idpBody', inovasi: 'inoBody' };   // bagian yang berbagi satu baris: ambil panelnya saja
  // Evaluasi per level: kartu angka (data-ev) + grafik level itu, disusun ulang menjadi satu bagian
  function secEv(x) {
    var kartu = document.querySelectorAll('main #kpis [data-ev~="' + x + '"], main #minis [data-ev~="' + x + '"]'), gr = document.querySelectorAll('main #gxEval [data-ev~="' + x + '"]');
    if (!kartu.length && !gr.length) return null;
    var w = document.createElement('section'), h = '';
    if (kartu.length) h += '<section class="minis-sec"><div class="minis cp-ev">' + Array.prototype.map.call(kartu, function (e) { return e.outerHTML; }).join('') + '</div></section>';
    if (gr.length) { h += '<section class="gx">'; for (var i = 0; i < gr.length; i += 2) h += '<div class="gx-row' + (gr[i + 1] ? ' gx-sama' : ' gx-satu') + '">' + gr[i].outerHTML + (gr[i + 1] ? gr[i + 1].outerHTML : '') + '</div>'; h += '</section>'; }
    w.innerHTML = h; return w;
  }
  function sec(k) { if (/^ev-/.test(k)) return secEv(k.slice(3)); if (PANEL[k]) { var b = document.getElementById(PANEL[k]); return b && b.closest('.panel'); } return document.querySelector('main [data-bagian="' + k + '"]'); }
  function kop(judul) {
    var S = A.S, m = S.data.meta || {};
    return '<div class="cp-kop"><span class="pln-logo cp-pln"><img src="assets/pln.png" alt="Logo PLN"></span>' +
      '<div><b>' + esc(m.judul || 'Dashboard Kinerja UPDL Semarang') + '</b><span>' + esc(judul) + '</span></div>' +
      '<div class="cp-per"><b>' + A.namaBulan(S.bulan) + ' ' + S.tahun + '</b><span>' + (window.DashLap ? 'tanggal ' + DashLap.tglPanjang(DashLap.opsi().tgl) : 'dicetak ' + new Date().toLocaleDateString('id-ID')) + (m.user ? ' · ' + esc(m.user) : '') + '</span></div></div>';
  }
  /* penanda di kaki halaman: siapa & kapan mencetak (dokumen internal) */
  function jejak() {
    var m = A.S.data.meta || {}, d = new Date(), j = ('0' + d.getHours()).slice(-2) + '.' + ('0' + d.getMinutes()).slice(-2);
    return 'Dicetak ' + d.getDate() + ' ' + D.BLN3[d.getMonth()] + ' ' + d.getFullYear() + ' ' + j + (m.user ? ' oleh akun ' + esc(m.user) : '') + ' · Dokumen internal, tidak untuk disebarluaskan';
  }
  function halaman(judul, isiHtmlAtauEl) {
    var pg = document.createElement('div'); pg.className = 'cp-page';
    pg.innerHTML = kop(judul) + '<div class="cp-body"><div class="cp-isi"></div></div><div class="cp-foot"><span>Sumber: Konman, Rendiklat, MLI Probis, dan Profil Risiko · ' + jejak() + '</span><span class="cp-no"></span></div>';
    var isi = pg.querySelector('.cp-isi');
    (Array.isArray(isiHtmlAtauEl) ? isiHtmlAtauEl : [isiHtmlAtauEl]).forEach(function (x) { if (typeof x === 'string') isi.insertAdjacentHTML('beforeend', x); else if (x) isi.appendChild(x); });
    return pg;
  }
  /* halaman ringkas: angka utama, tren, 6 angka kunci, perhatian, indikator di bawah target */
  function halRingkas() {
    var S = A.S, Bn = A.B(), rgk = $('rgk'), out = [];
    var top = rgk.querySelector('.rgk-hero'), tiles = rgk.querySelector('.rgk-t');
    var P = A.admin() ? A.perhatian().slice(0, 6) : null;   // "Perlu perhatian" khusus Admin
    var bawah = A.konmanAda(Bn) ? A.K().items.filter(function (it) { return !it.isGroup && !it.pengurang && D.hasData(it, Bn); })
      .map(function (it) { return { it: it, v: D.capaianItem(it, Bn) }; }).filter(function (x) { return x.v !== null && x.v !== undefined && x.v < 0.9999; })
      .sort(function (a, b) { return a.v - b.v; }) : [];
    if (top) out.push(salin(top));
    if (tiles) out.push(salin(tiles));
    var r2 = sec('bulanan'); if (r2) out.push(salin(r2));
    var ev = sec('evaluasi'); if (ev) out.push(salin(ev));
    out.push('<div class="' + (P ? 'cp-dua' : 'cp-satu') + '">' + (!P ? '' : '<div class="cp-box"><h4>Perlu perhatian</h4>' + (P.length ? '<ul class="cp-ul">' + P.map(function (x) { return '<li data-st="' + x.c + '"><i></i><span>' + x.t + '</span></li>'; }).join('') + '</ul>' : '<p class="cp-ok">Tidak ada yang perlu perhatian.</p>') + '</div>') +
      '<div class="cp-box"><h4>Indikator belum mencapai target · ' + A.namaBulan(S.bulan) + '</h4>' + (bawah.length ? '<table class="cp-tb"><tbody>' + bawah.map(function (x) {
        var st = A.status(x.v); return '<tr><td>' + esc(A.labelNo ? A.labelNo(x.it) : '') + '</td><td>' + esc(x.it.pendek) + '</td><td class="' + st.c + '"><b>' + D.fmt(x.v * 100, 1) + '%</b></td></tr>';
      }).join('') + '</tbody></table>' : '<p class="cp-ok">Semua indikator mencapai target.</p>') + '</div></div>');
    return halaman('Ringkasan kinerja', out);
  }
  function halBagian(b) {
    var el = b.k.map(sec).filter(Boolean).map(salin); if (!el.length) return null;
    return halaman(b.n, el);
  }
  /* Pengukuran dilakukan di bingkai tersembunyi selebar kertas (190 mm) dengan aturan cetak aktif,
     sehingga ukuran yang dihitung sama persis dengan hasil cetak (Safari & Chrome). */
  var F = null;
  function bingkai() {
    if (F) return F;
    var css = '', links = '';
    Array.prototype.forEach.call(document.styleSheets, function (sh) {
      try {
        Array.prototype.forEach.call(sh.cssRules, function (r) {
          var cetakSaja = r.media && r.cssRules && /\bprint\b/.test(r.media.mediaText) && !/\b(screen|all)\b/.test(r.media.mediaText);
          css += (cetakSaja ? Array.prototype.map.call(r.cssRules, function (x) { return x.cssText; }).join('\n') : r.cssText) + '\n';
        });
      } catch (e) { if (sh.href) links += '<link rel="stylesheet" href="' + sh.href + '">'; }
    });
    var f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    f.style.cssText = 'position:fixed;left:-20000px;top:0;width:190mm;height:277mm;border:0;visibility:hidden;pointer-events:none';
    document.body.appendChild(f);
    var d = f.contentDocument; d.open();
    d.write('<!doctype html><html class="' + document.documentElement.className + '" data-theme="light"><head><meta charset="utf-8"><base href="' + document.baseURI + '">' + links + '<style>' + css + '</style></head><body class="cetak-mode"><div id="cetakWrap"></div></body></html>');
    d.close(); F = f; return f;
  }
  // Hindari ruang kosong: coba beberapa lebar tata letak, pilih yang membuat isi paling besar
  // (tata letak lebar -> pendek; sempit -> tinggi), agar kertas terisi penuh.
  function sesak(isi) {
    var el = isi.querySelectorAll('.card, .panel, .mini, .rgk-tile, td, th, .kpi, .cp-box, b, .num');
    for (var i = 0; i < el.length; i++) { var e = el[i]; if (e.clientWidth && e.scrollWidth > e.clientWidth + 3) return true; }
    return false;
  }
  function ukur(p) {
    var body = p.querySelector('.cp-body'), isi = p.querySelector('.cp-isi');
    var rW = body.clientWidth, rH = body.clientHeight, best = null;
    isi.style.transform = '';
    LEBAR_COBA.forEach(function (L) {
      isi.style.width = L + 'px';
      var w = Math.max(L, isi.scrollWidth), sk = Math.min(rW / w, rH / isi.scrollHeight);
      if (best && sk <= best.s + 0.002) return;
      if (L < 900 && sesak(isi)) return;          // tata letak terlalu sempit: ada teks yang terpotong/meluber
      best = { L: L, s: sk };
    });
    isi.style.width = best.L + 'px'; isi.style.transform = 'scale(' + best.s.toFixed(4) + ')';
    return best.s;
  }
  /* Satu skala untuk semua bagian (ukuran huruf sama di tiap halaman); isi mengalir ke halaman berikutnya bila panjang. */
  var LEBAR_TETAP = 900;
  function susun(jenis) {
    var w = $('cetakWrap'); w.innerHTML = '';
    var bag = [];
    if (jenis === 'ringkas') bag.push(halRingkas());
    else if (jenis === 'pilih') {   // bagian yang dicentang, dikelompokkan per menu
      var dipilih = bacaPilih() || [];
      if (dipilih.indexOf('rgk') >= 0) bag.push(halRingkas());
      PILIH.forEach(function (g) {
        var ks = g[1].filter(function (x) { return dipilih.indexOf(x[0]) >= 0; }); if (!ks.length) return;
        if (/^ev-/.test(ks[0][0])) ks.forEach(function (x) { var p = halBagian({ k: [x[0]], n: x[1] }); if (p) bag.push(p); });   // evaluasi: tiap level jadi bagian sendiri
        else { var p = halBagian({ k: ks.map(function (x) { return x[0]; }), n: g[0] }); if (p) bag.push(p); }
      });
      if (!bag.length) bag.push(halRingkas());
    }
    else if (jenis === 'lengkap') { bag.push(halRingkas()); BAG.forEach(function (b) { if (b.k[0] !== 'bulanan') { var p = halBagian(b); if (p) bag.push(p); } }); }
    else {
      var t = A.S.vt || 'semua';
      if (t === 'ringkasan') bag.push(halRingkas());
      else if (t === 'tugas') bag.push(halaman('Tugas Tim EPMK', salin($('tugas'))));
      else BAG.forEach(function (b) { var ks = t === 'semua' ? b.k : b.k.filter(function (k) { return (TAB[t] || []).indexOf(k) >= 0; }); if (ks.length) { var p = halBagian({ k: ks, n: b.n }); if (p) bag.push(p); } });
    }
    // tabel: thead (kop) & tfoot (sumber) diulang browser di setiap halaman; topik berikutnya langsung menyambung di bawahnya
    var kopEl = bag[0].querySelector('.cp-kop').cloneNode(true), judulKop = kopEl.querySelector('div > span');
    if (judulKop) judulKop.textContent = jenis === 'ringkas' ? 'Laporan ringkas' : jenis === 'pilih' ? 'Laporan bagian terpilih' : jenis === 'lengkap' ? 'Laporan lengkap' : 'Laporan bagian terpilih';
    var tb = document.createElement('table'); tb.className = 'cp-doc';
    tb.innerHTML = '<thead><tr><td><div class="cp-atas"></div></td></tr></thead><tbody><tr><td class="cp-td"></td></tr></tbody>' +
      '<tfoot><tr><td><div class="cp-bawah">Sumber: Konman, Rendiklat, MLI Probis, dan Profil Risiko · ' + jejak() + '</div></td></tr></tfoot>';
    tb.querySelector('.cp-atas').appendChild(kopEl);
    var td = tb.querySelector('.cp-td');
    bag.forEach(function (p, i) {
      var sec = document.createElement('section'); sec.className = 'cp-sec';
      var judul = p.querySelector('.cp-kop > div > span');
      if (bag.length > 1) sec.innerHTML = '<h2 class="cp-judul"><span>' + (i + 1) + '</span>' + (judul ? judul.innerHTML : '') + '</h2>';
      var isi = p.querySelector('.cp-isi'); isi.removeAttribute('style'); sec.appendChild(isi); td.appendChild(sec);
    });
    // pelengkap laporan: narasi analisis di awal, kolom tanda tangan di akhir
    if (window.DashLap && A.admin()) {   // narasi & tanda tangan khusus Admin
      var op = DashLap.opsi(), s1 = td.querySelector('.cp-sec .cp-isi');
      if (op.narasi && s1) s1.insertAdjacentHTML('afterbegin', DashLap.narasiHtml());
      if (op.ttd.length) td.insertAdjacentHTML('beforeend', DashLap.ttdHtml());
    }
    w.appendChild(tb); w.hidden = false;
    return bag.length;
  }
  function cetak(jenis) {
    var fd = bingkai().contentDocument, n = susun(jenis);
    if (fd.fonts && fd.fonts.status !== 'loaded') return fd.fonts.ready.then(function () { cetakSiap(jenis); });
    return cetakSiap(jenis, n);
  }
  function cetakSiap(jenis, n) {
    n = n || susun(jenis);
    document.body.classList.add('cetak-mode');
    var selesai = function () { document.body.classList.remove('cetak-mode'); $('cetakWrap').hidden = true; window.removeEventListener('afterprint', selesai); };
    window.addEventListener('afterprint', selesai);
    setTimeout(function () { window.print(); }, 120);
    return n;
  }
  function daftarPilih() {
    var on = bacaPilih() || [], cek = function (k, n) { return '<label class="cp-cek"><input type="checkbox" data-cppilih value="' + k + '"' + (on.indexOf(k) >= 0 ? ' checked' : '') + '> ' + esc(n) + '</label>'; };
    return '<div class="cp-pilih" id="cpPilih" hidden><div class="cp-pg"><b>Ringkasan</b>' + cek('rgk', 'Halaman ringkas (capaian & angka kunci)') + '</div>' +
      PILIH.map(function (g) { return '<div class="cp-pg"><b>' + esc(g[0]) + '</b>' + g[1].map(function (x) { return cek(x[0], x[1]); }).join('') + '</div>'; }).join('') +
      '<div class="cp-pa"><button type="button" class="btn" data-cpsemua="1">Pilih semua</button><button type="button" class="btn" data-cpsemua="0">Kosongkan</button><span class="desc" id="cpJml"></span></div></div>';
  }
  function simpanPilih() {
    var v = Array.prototype.map.call(document.querySelectorAll('[data-cppilih]:checked'), function (x) { return x.value; });
    try { localStorage.setItem(KUNCI_PILIH, JSON.stringify(v)); } catch (e) { /* abaikan */ }
    var j = document.getElementById('cpJml'); if (j) j.textContent = v.length ? v.length + ' bagian dipilih' : 'Belum ada bagian dipilih';
    var g = document.getElementById('cpGo'), r = document.querySelector('input[name="cpJenis"]:checked');
    if (g && r && r.value === 'pilih') g.disabled = !v.length;
    return v;
  }
  document.addEventListener('change', function (e) { if (e.target.matches && e.target.matches('[data-cppilih]')) simpanPilih(); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-cpsemua]'); if (!b) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-cppilih]'), function (x) { x.checked = b.getAttribute('data-cpsemua') === '1'; });
    simpanPilih();
  });
  function openCetak() {
    if (!A.S.data) return;
    var nama = { semua: 'Semua bagian', ringkasan: 'Ringkasan', kinerja: 'Kinerja Unit', maturity: 'Maturity Level', pembelajaran: 'Rekap Pembelajaran', evaluasi: 'Evaluasi', perbaikan: 'Perbaikan Berkelanjutan', sdm: 'SDM & Inovasi', risiko: 'Risiko & Mutu', tugas: 'Tugas Tim EPMK' }[A.S.vt || 'semua'];
    var pil = function (k, j, d, on) { return '<label class="cp-opt"><input type="radio" name="cpJenis" value="' + k + '"' + (on ? ' checked' : '') + '><span><b>' + j + '</b><small>' + d + '</small></span></label>'; };
    A.openModal('<div class="modal-h"><div><div class="desc">A4 tegak · ' + A.namaBulan(A.S.bulan) + ' ' + A.S.tahun + '</div><h3>Unduh / Cetak</h3></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="cp-opts">' + pil('ringkas', 'Ringkas 1 halaman', 'Capaian, tren, 6 angka kunci, ' + (A.admin() ? 'perlu perhatian, ' : '') + 'indikator di bawah target. Cocok untuk pimpinan.', true) +
      pil('lengkap', 'Lengkap per bagian', 'Halaman ringkas + tiap bagian; bagian pendek digabung agar tidak ada ruang kosong. Cocok untuk arsip & rapat.') +
      pil('ini', 'Halaman yang sedang dibuka', 'Hanya bagian: ' + esc(nama) + '.') +
      pil('pilih', 'Pilih bagian sendiri', 'Centang bagian yang mau dicetak, mis. hanya Audit internal atau Realisasi per kategori.') + daftarPilih() + (A.admin() ? pil('excel', 'Excel (data)', 'Tabel angka per bagian, satu sheet per pilihan. Cocok untuk diolah lagi.') : '') + '</div>' + (window.DashLap && A.admin() ? DashLap.opsiHtml('cp') : '') +
      '<div class="cp-aksi"><button class="btn primary" type="button" id="cpGo">Cetak / Simpan PDF</button></div>' +
      '<p class="note">Di jendela cetak, pilih <b>Simpan sebagai PDF</b> (Safari: tombol PDF di kiri bawah → Simpan sebagai PDF). Agar lebih rapi, matikan pilihan <b>Header dan footer</b> bila tersedia.' + (A.admin() ? '' : ' Setiap halaman diberi keterangan akun & waktu cetak, dan unduhan tercatat di riwayat login.') + '</p>', 'cetak');
  }
  // tombol & opsi tanda tangan mengikuti pilihan PDF / Excel
  document.addEventListener('change', function (e) {
    if (!e.target.matches || !e.target.matches('input[name="cpJenis"]')) return;
    var x = e.target.value === 'excel', g = document.getElementById('cpGo'), m = g && g.closest('.modal');
    if (g) g.textContent = x ? 'Lanjut pilih isi Excel →' : 'Cetak / Simpan PDF';
    if (m) Array.prototype.forEach.call(m.querySelectorAll('.cp-opts ~ *:not(.cp-aksi)'), function (n) { n.hidden = x; });
    var pp = document.getElementById('cpPilih'); if (pp) pp.hidden = e.target.value !== 'pilih';
    if (e.target.value === 'pilih') simpanPilih(); else if (g) g.disabled = false;
  });
  document.addEventListener('click', function (e) {
    var g = e.target.closest && e.target.closest('#cpGo'); if (!g) return;
    var r = document.querySelector('input[name="cpJenis"]:checked'), j = r ? r.value : 'ringkas';
    if (j === 'excel') { var mx = document.querySelector('.modal [data-close]'); if (mx) mx.click(); var eb = document.getElementById('exportBtn'); setTimeout(function () { if (eb) eb.click(); }, 250); return; }
    if (window.DashLap) DashLap.baca(g.closest('.modal'));
    var m = document.querySelector('.modal [data-close]'); if (m) m.click();
    setTimeout(function () { cetak(j); }, 200);
    try { var se = D.sesi(); if (se && se.token) D.api({ aksi: 'catatCetak', token: se.token, jenis: j, perangkat: A.perangkat ? A.perangkat() : '' }).catch(function () {}); } catch (er) { /* abaikan */ }
  });
  /* Ctrl/Cmd+P atau menu cetak browser: pakai laporan ringkas */
  window.addEventListener('beforeprint', function () {
    if (document.body.classList.contains('cetak-mode') || !A.S.data) return;
    susun('ringkas'); document.body.classList.add('cetak-mode');
    var selesai = function () { document.body.classList.remove('cetak-mode'); $('cetakWrap').hidden = true; window.removeEventListener('afterprint', selesai); };
    window.addEventListener('afterprint', selesai);
  });
  var w = document.createElement('div'); w.id = 'cetakWrap'; w.hidden = true; document.body.appendChild(w);
  A.openCetak = openCetak; A.susunCetak = susun;
  setTimeout(function hangat() { try { if (!A.S.data) return setTimeout(hangat, 1500); susun('lengkap'); $('cetakWrap').hidden = true; } catch (e) {} }, 1500);   // memuat font di bingkai lebih awal
})();
