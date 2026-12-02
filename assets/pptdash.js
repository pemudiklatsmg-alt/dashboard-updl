/* PowerPoint dashboard (menu Unduh / Cetak, khusus Admin): satu slide per bagian dashboard, angka/tabel/grafik
   asli PowerPoint sehingga bisa disunting. Memakai templat resmi PLN (assets/ppt/templat-pln.pptx): slide dibuat
   dengan PptxGenJS lalu dipindahkan ke paket templat (layout sampul, isi, penutup) dengan JSZip. */
(function () {
  var A = function () { return window.DashApp; }, D = window.Dash;
  var BL3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var F = 'Calibri';
  var C = { ink: '13324B', ink2: '3F5568', mut: '6B7C8C', acc: '0B7FAB', teal: '1FA2B8', line: 'C6DCE3', soft: 'EAF5F8', good: '1F8A4C', warn: 'B7791F', bad: 'C53030', idle: '8A94A3', putih: 'FFFFFF' };
  var LAYOUT = { sampul: 1, isi: 3, tutup: 9 };   // nomor slideLayout di templat

  function muatJs(src, cek) {
    if (cek()) return Promise.resolve();
    return new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { gagal(new Error('Pustaka tidak termuat: ' + src)); }; document.head.appendChild(s); });
  }
  function muat() {
    return Promise.all([
      muatJs('assets/vendor/pptxgen-4.0.1.bundle.js', function () { return window.PptxGenJS; }),
      muatJs('assets/vendor/jszip-3.10.1.min.js', function () { return window.JSZip; }),
      fetch('assets/ppt/templat-pln.pptx?v=1').then(function (r) { if (!r.ok) throw new Error('Templat PLN tidak termuat'); return r.arrayBuffer(); })
    ]).then(function (x) { return x[2]; });
  }
  function bersih(t) { return String(t === null || t === undefined ? '' : t).replace(/\s+/g, ' ').trim(); }
  function f(v, d) { return v === null || v === undefined || !isFinite(v) ? '–' : D.fmt(v, d); }
  function nilaiSt(v, t, kecil) {   // status v terhadap target t
    if (v === null || v === undefined || !isFinite(v)) return { c: C.idle, t: 'Belum ada data' };
    if (t === null || t === undefined || !isFinite(t) || !t) return { c: C.ink2, t: '–' };
    var r = kecil ? (v <= t ? 1 : t / v) : v / t;
    return r >= 0.9999 ? { c: C.good, t: 'Tercapai' } : r >= 0.95 ? { c: C.warn, t: 'Hampir' } : { c: C.bad, t: 'Di bawah target' };
  }
  function capSt(p) { return p === null || p === undefined || !isFinite(p) ? { c: C.idle, t: 'Belum ada data' } : p >= 0.9999 ? { c: C.good, t: 'Tercapai' } : p >= 0.95 ? { c: C.warn, t: 'Hampir tercapai' } : { c: C.bad, t: 'Di bawah target' }; }
  function jejak() {
    var m = A().S.data.meta || {}, d = new Date();
    return 'Dicetak ' + d.getDate() + ' ' + BL3[d.getMonth()] + ' ' + d.getFullYear() + ' ' + ('0' + d.getHours()).slice(-2) + '.' + ('0' + d.getMinutes()).slice(-2) + (m.user ? ' oleh akun ' + m.user : '');
  }

  /* ---------------- kerangka slide ---------------- */
  function Deck(P) {
    var pres = new P(); pres.layout = 'LAYOUT_WIDE'; pres.author = 'PLN UPDL Semarang'; pres.company = 'PLN UPDL Semarang';
    pres.title = 'Dashboard Kinerja UPDL Semarang';
    this.pres = pres; this.jenis = []; this.no = 0;
    var S = A().S; this.periode = A().namaBulan(S.bulan) + ' ' + S.tahun;
  }
  Deck.prototype.merek = function (s, gelap) {   // co-branding minimalis di bawah logo PLN
    s.addText('UPDL SEMARANG', { x: 10.56, y: 0.78, w: 2.5, h: 0.26, align: 'right', fontFace: F, fontSize: 9, bold: true, charSpacing: 2, color: gelap ? C.putih : '0B5C7E', margin: 0, isTextBox: true });
  };
  Deck.prototype.isi = function (judul, sub) {
    var s = this.pres.addSlide(); this.jenis.push('isi'); this.no++;
    s.addText(judul, { x: 0.8, y: 0.42, w: 9.4, h: 0.55, fontFace: F, fontSize: 26, bold: true, color: C.ink, margin: 0, isTextBox: true });
    if (sub) s.addText(sub, { x: 0.8, y: 0.98, w: 9.6, h: 0.32, fontFace: F, fontSize: 12, color: C.mut, margin: 0, isTextBox: true });
    this.merek(s, false);
    s.addText('PLN UPDL Semarang  ·  Dashboard Kinerja ' + this.periode + '  ·  ' + jejak() + '  ·  ' + (this.no + 1), { x: 0.95, y: 7.02, w: 10.4, h: 0.26, fontFace: F, fontSize: 8, color: C.mut, margin: 0, isTextBox: true });
    return s;
  };
  Deck.prototype.kartu = function (s, x, y, w, h) {
    s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, { x: x, y: y, w: w, h: h, rectRadius: 0.08, fill: { color: C.putih }, line: { color: C.line, width: 0.75 } });
  };
  Deck.prototype.ubin = function (s, x, y, w, h, label, nilai, satuan, ket, warna) {   // kartu angka
    this.kartu(s, x, y, w, h);
    s.addText(label, { x: x + 0.18, y: y + 0.12, w: w - 0.36, h: 0.28, fontFace: F, fontSize: 11, color: C.ink2, margin: 0, isTextBox: true });
    s.addText([{ text: nilai, options: { fontSize: 28, bold: true, color: warna || C.ink } }, { text: satuan ? ' ' + satuan : '', options: { fontSize: 12, color: C.mut } }],
      { x: x + 0.18, y: y + 0.42, w: w - 0.36, h: 0.55, fontFace: F, margin: 0, valign: 'middle', isTextBox: true });
    if (ket) s.addText(ket, { x: x + 0.18, y: y + h - 0.42, w: w - 0.36, h: 0.32, fontFace: F, fontSize: 9.5, color: C.mut, margin: 0, valign: 'top', isTextBox: true });
  };
  Deck.prototype.label = function (s, teks, x, y, w) {
    s.addText(teks.toUpperCase(), { x: x, y: y, w: w, h: 0.26, fontFace: F, fontSize: 9.5, bold: true, color: C.acc, charSpacing: 1, margin: 0, isTextBox: true });
  };
  Deck.prototype.tabel = function (s, kepala, baris, o) {   // tabel asli PowerPoint
    var hd = kepala.map(function (h, i) { return { text: h, options: { bold: true, color: C.putih, fill: { color: C.ink }, align: (o.rata || [])[i] || 'left' } }; });
    var rows = [hd].concat(baris.map(function (r, j) {
      return r.map(function (c, i) {
        var t = c && typeof c === 'object' ? c : { t: c };
        return { text: String(t.t === null || t.t === undefined ? '' : t.t), options: { color: t.c || C.ink, bold: !!t.b, align: (o.rata || [])[i] || 'left', fill: { color: j % 2 ? 'F4F9FB' : C.putih } } };
      });
    }));
    s.addTable(rows, { x: o.x, y: o.y, w: o.w, colW: o.colW, fontFace: F, fontSize: o.fs || 10, rowH: o.rowH || 0.26, valign: 'middle', margin: [0.03, 0.06, 0.03, 0.06], border: { type: 'solid', pt: 0.5, color: C.line } });
  };
  Deck.prototype.batang = function (s, label, nilai, o) {   // grafik kolom/batang asli
    var opsi = {
      x: o.x, y: o.y, w: o.w, h: o.h, barDir: o.dir || 'col', chartColors: [o.warna || C.acc], barGapWidthPct: 60,
      showValue: true, dataLabelFontSize: 9, dataLabelFontFace: F, dataLabelColor: C.ink2, dataLabelFormatCode: o.fmt || '#,##0',
      catAxisLabelFontSize: 10, catAxisLabelFontFace: F, catAxisLabelColor: C.ink2, valAxisHidden: true, valGridLine: { style: 'none' }, catAxisLineShow: false,
      showLegend: false, showTitle: !!o.judul, title: o.judul || '', titleFontSize: 11, titleFontFace: F, titleColor: C.ink2
    };
    if (o.lewatiKosong) {   // buang bulan tanpa data agar tidak tampil 0
      var lb = [], nv = []; nilai.forEach(function (v, i) { if (v !== null && v !== undefined && isFinite(v)) { lb.push(label[i]); nv.push(v); } }); label = lb; nilai = nv;
    }
    if (o.min !== undefined) opsi.valAxisMinVal = o.min;
    if (o.max !== undefined) opsi.valAxisMaxVal = o.max;
    s.addChart(this.pres.charts.BAR, [{ name: o.nama || 'Nilai', labels: label, values: nilai.map(function (v) { return v === null || v === undefined || !isFinite(v) ? 0 : v; }) }], opsi);
  };

  /* ---------------- slide per bagian ---------------- */
  function sampul(d) {
    var s = d.pres.addSlide(); d.jenis.push('sampul');
    s.addText([{ text: 'Dashboard Kinerja', options: { breakLine: true } }, { text: 'PLN UPDL Semarang', options: { fontSize: 26, bold: false, color: 'CFEAF2' } }],
      { x: 0.53, y: 1.3, w: 6.6, h: 1.9, fontFace: F, fontSize: 40, bold: true, color: C.putih, margin: 0, valign: 'bottom', isTextBox: true });
    s.addText(d.periode, { x: 0.53, y: 3.75, w: 4.5, h: 0.4, fontFace: F, fontSize: 18, bold: true, color: C.putih, margin: 0, isTextBox: true });
    s.addText('Laporan per bagian dashboard', { x: 0.53, y: 4.2, w: 4.5, h: 0.32, fontFace: F, fontSize: 13, color: 'CFEAF2', margin: 0, isTextBox: true });
    s.addText(jejak() + '\nDokumen internal, tidak untuk disebarluaskan', { x: 0.53, y: 4.62, w: 5, h: 0.55, fontFace: F, fontSize: 10, color: 'BFE0EA', margin: 0, isTextBox: true });
    d.merek(s, true);
  }
  function penutup(d) {
    var s = d.pres.addSlide(); d.jenis.push('tutup');
    s.addText('Terima kasih', { x: 0.49, y: 2.3, w: 8, h: 1.2, fontFace: F, fontSize: 44, bold: true, color: C.putih, margin: 0, valign: 'bottom', isTextBox: true });
    s.addText('PLN UPDL Semarang  ·  Dashboard Kinerja ' + d.periode, { x: 0.49, y: 3.65, w: 8, h: 0.4, fontFace: F, fontSize: 14, color: 'CFEAF2', margin: 0, isTextBox: true });
    d.merek(s, true);
  }
  function ringkasan(d, h) {
    var a = A(), S = a.S, s = d.isi('Ringkasan', 'Angka utama s.d. ' + d.periode);
    var k = h.kelompok[0][1], ev = h.kelompok[1][1], tk = h.kelompok[2][1];
    var U = [
      ['Capaian Kinerja', f(h.tot, 2), 'skor', h.tot !== null ? 'Target 100 · setelah pengurang kepatuhan' : 'Belum ada data Konman', nilaiSt(h.tot, 100).c],
      ['Kelas selesai', f(h.r.kelas, 0), '/ ' + f(h.r.terjadwal, 0), D.fmt(h.r.terjadwal ? h.r.kelas / h.r.terjadwal * 100 : 0, 1) + '% dari jadwal · ' + f(h.r.peserta, 0) + ' peserta', null],
      ['Hari Orang Pelatihan', f(h.H.nilai, 2), 'hari/pegawai', k[3].t ? 'Target ' + f(k[3].t, 2) : '', nilaiSt(h.H.nilai, k[3].t).c],
      ['Kepuasan peserta (L1)', f(ev[0].v, 2), '/ 5', ev[0].cat, nilaiSt(ev[0].v, ev[0].t).c],
      ['Penilaian instruktur (L1)', f(ev[1].v, 2), '/ 5', ev[1].cat, nilaiSt(ev[1].v, ev[1].t).c],
      ['Perbaikan berkelanjutan', f(tk[1].v, 0), '% tuntas', tk[1].cat.replace(/ \(.*\)$/, ''), nilaiSt(tk[1].v, 100).c]
    ];
    U.forEach(function (u, i) { var c = i % 3, r = Math.floor(i / 3); d.ubin(s, 0.8 + c * 2.42, 1.55 + r * 1.62, 2.3, 1.5, u[0], u[1], u[2], u[3], u[4]); });
    var m = S.bulan, lab = BL3.slice(0, m), val = D.BULAN.slice(0, m).map(function (Bn) { return a.konmanAda(Bn) ? a.totalSkor(Bn) : null; });
    d.kartu(s, 8.2, 1.55, 4.35, 3.12);
    d.batang(s, lab, val, { x: 8.3, y: 1.6, w: 4.15, h: 3.0, judul: 'Capaian kinerja per bulan', fmt: '0.00', min: 0, warna: C.acc, lewatiKosong: true });
    var tdk = [];
    h.kelompok.forEach(function (g) { g[1].forEach(function (x) { if (!x.kep && x.v !== null && x.t) { var st = nilaiSt(x.v, x.t); if (st.c === C.bad) tdk.push(x.n); } }); });
    d.label(s, 'Catatan', 0.8, 4.92, 6);
    s.addText(tdk.length ? 'Belum mencapai target: ' + tdk.join(', ') + '.' : 'Semua ukuran utama yang punya target sudah tercapai atau hampir tercapai.',
      { x: 0.8, y: 5.2, w: 11.75, h: 0.6, fontFace: F, fontSize: 12, color: C.ink2, margin: 0, valign: 'top', isTextBox: true });
  }
  function kinerja(d) {
    var a = A(), S = a.S, Bn = D.BULAN[S.bulan - 1], s = d.isi('Kinerja Unit', 'Indikator Kontrak Manajemen · ' + d.periode);
    if (!a.konmanAda(Bn)) { s.addText('Belum ada data Konman untuk ' + d.periode + '.', { x: 0.8, y: 1.6, w: 11, h: 0.4, fontFace: F, fontSize: 14, color: C.mut, isTextBox: true }); return; }
    var L = a.K().items.filter(function (it) { return !it.isGroup && !it.pengurang; });
    var rows = L.map(function (it) {
      var has = D.hasData(it, Bn), cap = has ? D.capaianItem(it, Bn) : null, st = has ? capSt(cap) : { c: C.idle, t: 'Belum diisi' };
      var t = it.target[Bn] || {}, r = it.real[Bn] || {};
      return [a.labelNo(it), bersih(it.pendek || it.nama), f(D.bobotFor(it, Bn), 2), bersih(t.d || t.v), has ? bersih(r.d || r.v) : '–', { t: cap === null ? '–' : D.fmt(cap * 100, 0) + '%', c: st.c, b: true }, f(it.skor[Bn], 2), { t: st.t, c: st.c }];
    });
    var n = rows.length, fs = n > 20 ? 8.5 : 9.5, rh = Math.min(0.26, 4.55 / (n + 1));
    d.tabel(s, ['No', 'Indikator', 'Bobot', 'Target', 'Realisasi', 'Capaian', 'Skor', 'Status'], rows,
      { x: 0.8, y: 1.45, w: 11.75, colW: [0.5, 5.15, 0.75, 1.25, 1.25, 0.85, 0.75, 1.25], rata: ['center', 'left', 'right', 'right', 'right', 'right', 'right', 'left'], fs: fs, rowH: rh });
    var tot = a.totalSkor(Bn), peng = a.pengurang(Bn), kp = a.kepRows(), patuh = kp.filter(function (x) { return a.kepVal(x, Bn) === 0; }).length;
    s.addText([
      { text: 'Capaian kinerja ', options: { color: C.ink2 } }, { text: f(tot, 2), options: { bold: true, color: nilaiSt(tot, 100).c } },
      { text: '   ·   Pengurang kepatuhan ' + f(peng, 2) + ' (' + patuh + ' dari ' + kp.length + ' aspek patuh)', options: { color: C.ink2 } }
    ], { x: 0.8, y: 6.5, w: 11.75, h: 0.34, fontFace: F, fontSize: 12, margin: 0, isTextBox: true });
  }
  function maturity(d, h) {
    var a = A(), M = a.S.data.maturity || [], s = d.isi('Maturity Level', 'Proses bisnis per key element (level verifikasi)' + (h.mT !== null ? ' · target ' + f(h.mT, 2) : ''));
    if (!M.length) { s.addText('Data MLI Probis belum terbaca.', { x: 0.8, y: 1.6, w: 11, h: 0.4, fontFace: F, fontSize: 14, color: C.mut, isTextBox: true }); return; }
    d.ubin(s, 0.8, 1.55, 2.6, 1.5, 'Rata-rata', f(h.mAvg, 2), '/ 5', M.length + ' key element', nilaiSt(h.mAvg, h.mT).c);
    var cap = M.filter(function (x) { var v = D.num(x[3]) !== null ? D.num(x[3]) : D.num(x[2]); return h.mT !== null && v !== null && v >= h.mT; }).length;
    d.ubin(s, 0.8, 3.2, 2.6, 1.5, 'Mencapai target', String(cap), '/ ' + M.length, h.mT !== null ? 'Target ' + f(h.mT, 2) : 'Belum ada target', null);
    d.kartu(s, 3.6, 1.55, 8.95, 5.0);
    var lab = M.map(function (x) { return bersih(x[1]).slice(0, 48); }), val = M.map(function (x) { var v = D.num(x[3]); return v !== null ? v : D.num(x[2]); });
    d.batang(s, lab.slice().reverse(), val.slice().reverse(), { x: 3.7, y: 1.65, w: 8.75, h: 4.8, dir: 'bar', fmt: '0.00', min: 0, max: 5, warna: C.teal });
  }
  function pembelajaran(d, h) {
    var a = A(), S = a.S, m = S.bulan, s = d.isi('Rekap Pembelajaran', 'Kelas dan peserta s.d. ' + d.periode);
    d.ubin(s, 0.8, 1.55, 2.6, 1.5, 'Kelas selesai', f(h.r.kelas, 0), '/ ' + f(h.r.terjadwal, 0), '+' + f(h.r.kelasBulan, 0) + ' kelas di ' + a.namaBulan(m), null);
    d.ubin(s, 0.8, 3.15, 2.6, 1.5, 'Peserta', f(h.r.peserta, 0), 'orang', h.r.pakaiRencana ? h.r.pakaiRencana + ' kelas memakai rencana peserta' : '', null);
    d.ubin(s, 0.8, 4.75, 2.6, 1.5, 'Hari Orang Pelatihan', f(h.H.nilai, 2), '', 'Orang-hari ' + f(h.H.orangHari, 0), null);
    var kum = []; for (var i = 1; i <= m; i++) kum.push(D.hitungRendiklat(a.kelas(), S.tahun, i, a.set()));
    var per = kum.map(function (x, j) { return x.kelas - (j ? kum[j - 1].kelas : 0); });
    d.kartu(s, 3.6, 1.55, 8.95, 4.7);
    d.batang(s, BL3.slice(0, m), per, { x: 3.7, y: 1.62, w: 8.75, h: 4.55, judul: 'Kelas selesai per bulan', min: 0, warna: C.acc });
  }
  function evaluasi(d, h) {
    var s = d.isi('Evaluasi Pembelajaran', 'Level 1 sampai ROTI dan sertifikat · s.d. ' + d.periode);
    var rows = h.kelompok[1][1].map(function (x) {
      var st = nilaiSt(x.v, x.t), dd = /0\.0+$/.test(x.f) ? x.f.split('.')[1].length : 0;
      return [x.n, { t: f(x.v, dd), b: true, c: st.c }, x.t === null || x.t === undefined ? '–' : f(x.t, dd), x.sat, { t: st.t, c: st.c }, bersih(x.cat)];
    });
    d.tabel(s, ['Ukuran', 'Nilai', 'Target', 'Satuan', 'Status', 'Keterangan'], rows,
      { x: 0.8, y: 1.5, w: 11.75, colW: [3.2, 0.95, 0.95, 1.2, 1.45, 4.0], rata: ['left', 'right', 'right', 'left', 'left', 'left'], fs: 11, rowH: 0.5 });
  }
  function perbaikan(d) {
    var a = A(), s = d.isi('Perbaikan Berkelanjutan', 'Tindak lanjut komentar & temuan, dan masukan peserta teratas');
    var semua = a.tlRows(), TL = semua.filter(function (x) { return a.tlStatus(x) !== 'OFI'; }), c = { 'Selesai': 0, 'Proses': 0, 'Belum Dimulai': 0 }, pic = {};
    TL.forEach(function (x) { var st = a.tlStatus(x); c[st] = (c[st] || 0) + 1; var p = bersih(x['PIC']) || '(tanpa PIC)'; pic[p] = pic[p] || { n: 0, s: 0 }; pic[p].n++; if (st === 'Selesai') pic[p].s++; });
    var pc = TL.length ? c['Selesai'] / TL.length * 100 : null;
    d.ubin(s, 0.8, 1.55, 2.6, 1.5, 'Tuntas', f(pc, 0), '%', f(c['Selesai'], 0) + ' dari ' + f(TL.length, 0) + ' masukan perlu tindakan', nilaiSt(pc, 100).c);
    d.ubin(s, 0.8, 3.15, 2.6, 1.5, 'Belum selesai', f(c['Proses'] + c['Belum Dimulai'], 0), '', 'Proses ' + c['Proses'] + ' · Belum dimulai ' + c['Belum Dimulai'], (c['Belum Dimulai'] ? C.bad : C.ink));
    var top = Object.keys(pic).sort(function (x, y) { return pic[y].n - pic[x].n; }).slice(0, 6);
    d.label(s, 'Per PIC', 3.6, 1.5, 3.6);
    d.tabel(s, ['PIC', 'Masukan', 'Tuntas'], top.map(function (p) { var q = pic[p], r = q.n ? q.s / q.n : null; return [p, f(q.n, 0), { t: r === null ? '–' : D.fmt(r * 100, 0) + '%', c: capSt(r).c, b: true }]; }),
      { x: 3.6, y: 1.8, w: 3.6, colW: [1.8, 0.9, 0.9], rata: ['left', 'right', 'right'], fs: 10, rowH: 0.3 });
    var K = window.DashKomentar && DashKomentar._kumpul ? DashKomentar._kumpul() : null;
    d.label(s, 'Masukan peserta teratas', 7.45, 1.5, 5.1);
    if (K) {
      var NM = [['INS', 'Instruktur'], ['MAT', 'Materi'], ['OFF', 'Sarpras tatap muka'], ['ON', 'Sarpras online']], rows = [];
      NM.forEach(function (k) {
        var x = K[k[0]], t = x.tema.filter(function (z) { return !/tanpa rincian/.test(z.nama); }).slice(0, 2);
        t.forEach(function (z, i) { rows.push([i ? '' : { t: k[1] + ' (' + x.m.length + ')', b: true }, z.nama, { t: Math.round(z.p * 100) + '%', b: true }]); });
        if (!t.length) rows.push([{ t: k[1], b: true }, 'Belum ada masukan', '']);
      });
      d.tabel(s, ['Kategori', 'Tema masukan', '%'], rows, { x: 7.45, y: 1.8, w: 5.1, colW: [1.55, 2.95, 0.6], rata: ['left', 'left', 'right'], fs: 9.5, rowH: 0.3 });
      s.addText('% = bagian dari seluruh masukan pada kategori itu. Rincian lengkap di menu Perbaikan Berkelanjutan.', { x: 7.45, y: 6.25, w: 5.1, h: 0.3, fontFace: F, fontSize: 8.5, color: C.mut, margin: 0, isTextBox: true });
    }
  }
  function sdm(d) {
    var a = A(), S = a.S, L = a.idpRows(), J = a.JALUR, s = d.isi('SDM & Inovasi', 'Pengembangan pegawai (IDP) dan inovasi tahun ' + S.tahun);
    var lab = J.map(function (x) { return x[0]; }), val = J.map(function (x, i) { var ren = L.filter(function (p) { return p.j[i].ren; }).length, done = L.filter(function (p) { return p.j[i].ren && p.j[i].real; }).length; return ren ? done / ren * 100 : 0; });
    var sel = L.filter(function (p) { return p.selesai; }).length;
    d.ubin(s, 0.8, 1.55, 2.6, 1.5, 'IDP selesai', f(sel, 0), '/ ' + f(L.length, 0), 'Pegawai dengan semua jalur terealisasi', null);
    d.kartu(s, 0.8, 3.2, 5.0, 3.35);
    d.batang(s, lab, val, { x: 0.9, y: 3.25, w: 4.8, h: 3.25, judul: 'Realisasi per jalur (%)', fmt: '0', min: 0, max: 100, warna: C.teal });
    var I = a.inoRows(), T = a.TAHAP;
    d.label(s, 'Inovasi · ' + I.length + ' judul', 6.05, 1.5, 6.5);
    d.tabel(s, ['Judul inovasi', 'Tahap', 'Progres', 'Status'], I.slice(0, 12).map(function (x) {
      var pr = D.num(x.r['Progres (%)']); return [bersih(x.r['Judul Inovasi']), x.tahap ? T[x.tahap - 1] : '–', pr === null ? '–' : D.fmt(pr, 0) + '%', x.w[0]];
    }), { x: 6.05, y: 1.8, w: 6.5, colW: [3.2, 1.5, 0.75, 1.05], rata: ['left', 'left', 'right', 'left'], fs: 9.5, rowH: 0.3 });
    if (I.length > 12) s.addText('dan ' + (I.length - 12) + ' inovasi lain', { x: 6.05, y: 6.25, w: 6.5, h: 0.28, fontFace: F, fontSize: 9, color: C.mut, margin: 0, isTextBox: true });
  }
  function risiko(d) {
    var a = A(), Rk = a.S.data.risiko || {}, R = D.rows(Rk.rows || []), s = d.isi('Risiko & Mutu', 'Peta risiko' + (Rk.tampilan ? ' ' + Rk.tampilan : '') + ' dan Key Risk Indicator');
    d.label(s, 'Peta risiko', 0.8, 1.5, 7);
    if (R.length) d.tabel(s, ['No', 'Risiko', 'Inheren', 'Residual', 'Target'], R.slice(0, 12).map(function (x) { return [D.num(x['No']), bersih(x['Deskripsi Risiko']), bersih(x['Inheren']), bersih(x['Residual']), bersih(x['Target'])]; }),
      { x: 0.8, y: 1.8, w: 7.3, colW: [0.45, 3.85, 1.0, 1.0, 1.0], rata: ['center', 'left', 'center', 'center', 'center'], fs: 9, rowH: 0.3 });
    else s.addText('File Profil Risiko belum terbaca.', { x: 0.8, y: 1.85, w: 7, h: 0.35, fontFace: F, fontSize: 12, color: C.mut, isTextBox: true });
    var K = a.kriRows(), n = { good: 0, warn: 0, bad: 0, x: 0 };
    K.forEach(function (k) { var z = a.kriAkhir(k); n[z && z.st ? z.st : 'x']++; });
    d.label(s, 'Key Risk Indicator · ' + K.length + ' KRI', 8.35, 1.5, 4.2);
    [['Hijau', n.good, C.good], ['Kuning', n.warn, C.warn], ['Merah', n.bad, C.bad], ['Belum diisi', n.x, C.idle]].forEach(function (z, i) {
      d.ubin(s, 8.35 + (i % 2) * 2.15, 1.85 + Math.floor(i / 2) * 1.45, 2.05, 1.35, z[0], String(z[1]), 'KRI', '', z[2]);
    });
    var merah = K.filter(function (k) { var z = a.kriAkhir(k); return z && z.st === 'bad'; }).slice(0, 4);
    if (merah.length) s.addText('Merah: ' + merah.map(function (k) { return bersih(k.kri); }).join('; '), { x: 8.35, y: 4.85, w: 4.2, h: 1.5, fontFace: F, fontSize: 10, color: C.bad, margin: 0, valign: 'top', isTextBox: true });
  }

  /* ---------------- gabung ke templat PLN ---------------- */
  function gabung(tplBuf, genBuf, jenis, judul) {
    var Z = window.JSZip;
    return Promise.all([Z.loadAsync(tplBuf), Z.loadAsync(genBuf)]).then(function (zz) {
      var T = zz[0], G = zz[1];
      var nama = Object.keys(G.files).filter(function (k) { return /^ppt\/slides\/slide\d+\.xml$/.test(k); })
        .sort(function (x, y) { return +x.match(/(\d+)\.xml$/)[1] - +y.match(/(\d+)\.xml$/)[1]; });
      return Promise.all([T.file('[Content_Types].xml').async('string'), T.file('ppt/presentation.xml').async('string'), T.file('ppt/_rels/presentation.xml.rels').async('string'),
        T.file('docProps/core.xml').async('string'), T.file('docProps/app.xml').async('string')]).then(function (t) {
        var ct = t[0], pr = t[1], prr = t[2], core = t[3], app = t[4], ids = '', kerja = Promise.resolve();
        var CT = { slide: 'application/vnd.openxmlformats-officedocument.presentationml.slide+xml', chart: 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml' };
        var tambahOv = function (p, tp) { ct = ct.replace('</Types>', '<Override PartName="/' + p + '" ContentType="' + tp + '"/></Types>'); };
        var tambahDef = function (ext, tp) { if (ct.indexOf('Extension="' + ext + '"') < 0) ct = ct.replace('<Default ', '<Default Extension="' + ext + '" ContentType="' + tp + '"/><Default '); };
        nama.forEach(function (nm, i) {
          var n = i + 1, rel = nm.replace('slides/', 'slides/_rels/') + '.rels';
          kerja = kerja.then(function () {
            return Promise.all([G.file(nm).async('string'), G.file(rel) ? G.file(rel).async('string') : '']).then(function (x) {
              var xml = x[0], rels = x[1], tugas = [];
              rels = rels.replace(/<Relationship ([^>]*?)\/>/g, function (all, at) {
                var tp = (at.match(/Type="([^"]+)"/) || [])[1] || '', tg = (at.match(/Target="([^"]+)"/) || [])[1] || '', id = (at.match(/Id="([^"]+)"/) || [])[1];
                if (/\/slideLayout$/.test(tp)) return '<Relationship Id="' + id + '" Type="' + tp + '" Target="../slideLayouts/slideLayout' + LAYOUT[jenis[i]] + '.xml"/>';
                if (/\/notesSlide$/.test(tp)) return '';
                var src = tg.charAt(0) === '/' ? tg.slice(1) : 'ppt/' + tg.replace(/^\.\.\//, ''), ext = src.split('.').pop(), baru;
                if (/\/chart$/.test(tp)) {
                  baru = 'ppt/charts/chartDash' + n + '_' + id + '.xml'; tambahOv(baru, CT.chart);
                  var cr = src.replace('charts/', 'charts/_rels/') + '.rels', crb = baru.replace('charts/', 'charts/_rels/') + '.rels';
                  tugas.push(G.file(src).async('uint8array').then(function (b) { T.file(baru, b); }));
                  if (G.file(cr)) tugas.push(G.file(cr).async('string').then(function (r2) {
                    var ps = [];
                    r2 = r2.replace(/Target="\.\.\/embeddings\/([^"]+)"/g, function (a2, fn) {
                      var bn = 'dash' + n + '_' + id + '_' + fn; ps.push(G.file('ppt/embeddings/' + fn).async('uint8array').then(function (b) { T.file('ppt/embeddings/' + bn, b); }));
                      return 'Target="../embeddings/' + bn + '"';
                    });
                    T.file(crb, r2); return Promise.all(ps);
                  }));
                  tambahDef('xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                  return '<Relationship Id="' + id + '" Type="' + tp + '" Target="../charts/' + baru.split('/').pop() + '"/>';
                }
                if (/\/image$/.test(tp)) {
                  baru = 'ppt/media/dash' + n + '_' + id + '.' + ext;
                  tugas.push(G.file(src).async('uint8array').then(function (b) { T.file(baru, b); }));
                  tambahDef(ext, ext === 'svg' ? 'image/svg+xml' : 'image/' + (ext === 'jpg' ? 'jpeg' : ext));
                  return '<Relationship Id="' + id + '" Type="' + tp + '" Target="../media/' + baru.split('/').pop() + '"/>';
                }
                return all;
              });
              T.file('ppt/slides/slide' + n + '.xml', xml); T.file('ppt/slides/_rels/slide' + n + '.xml.rels', rels);
              tambahOv('ppt/slides/slide' + n + '.xml', CT.slide);
              prr = prr.replace('</Relationships>', '<Relationship Id="rIdDash' + n + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide' + n + '.xml"/></Relationships>');
              ids += '<p:sldId id="' + (300 + n) + '" r:id="rIdDash' + n + '"/>';
              return Promise.all(tugas);
            });
          });
        });
        return kerja.then(function () {
          pr = pr.replace(/<p:sldIdLst>\s*<\/p:sldIdLst>|<p:sldIdLst\/>/, '<p:sldIdLst>' + ids + '</p:sldIdLst>');
          core = core.replace(/<dc:title>[^<]*<\/dc:title>|<dc:title\/>/, '<dc:title>' + judul + '</dc:title>').replace(/<dc:creator>[^<]*<\/dc:creator>/, '<dc:creator>PLN UPDL Semarang</dc:creator>').replace(/<cp:lastModifiedBy>[^<]*<\/cp:lastModifiedBy>/, '<cp:lastModifiedBy>PLN UPDL Semarang</cp:lastModifiedBy>');
          app = app.replace(/<Slides>\d+<\/Slides>/, '<Slides>' + nama.length + '</Slides>');
          T.file('[Content_Types].xml', ct); T.file('ppt/presentation.xml', pr); T.file('ppt/_rels/presentation.xml.rels', prr); T.file('docProps/core.xml', core); T.file('docProps/app.xml', app);
          Object.keys(T.files).forEach(function (k) { if (T.files[k].dir) delete T.files[k]; });   // tanpa entri folder (aman untuk OneDrive/SharePoint)
          return T.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', compression: 'DEFLATE' });
        });
      });
    });
  }

  function buat() {
    return muat().then(function (tpl) {
      var d = new Deck(window.PptxGenJS), h = window.DashExport.hitung();
      sampul(d); ringkasan(d, h); kinerja(d); maturity(d, h); pembelajaran(d, h); evaluasi(d, h); perbaikan(d); sdm(d); risiko(d); penutup(d);
      var judul = 'Dashboard Kinerja UPDL Semarang - ' + d.periode;
      return d.pres.write({ outputType: 'arraybuffer' }).then(function (buf) { return gabung(tpl, buf, d.jenis, judul); }).then(function (blob) {
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = judul + '.pptx';
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
        return blob;
      });
    });
  }
  window.DashPPT = { buat: buat };
})();
