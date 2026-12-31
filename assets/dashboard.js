(function () {
  var D = window.Dash, $ = function (id) { return document.getElementById(id); }, esc = D.esc;
  var S = { orgView: 'peg', orgOn: null, data: null, tahun: null, bulan: null, mlMode: 'ver', mlKlausul: 'Semua', riskView: null, riskOn: null };
  var DEFAULT_LINKS = { data: 'https://docs.google.com/spreadsheets/d/1HQ1pwmlDMaITmeioEMxauu75SRYpOkuDYxBrn7yAEtg/edit' };
  var KLAUSUL = { 1: 'Konteks Organisasi', 2: 'Kepemimpinan', 3: 'Perencanaan', 4: 'Dukungan', 5: 'Operasi', 6: 'Evaluasi', 7: 'Peningkatan' };

  /* ---------- helpers ---------- */
  function B() { return D.BULAN[S.bulan - 1]; }                 // 'OKTOBER'
  function namaBulan(m) { return D.cap(D.BULAN[m - 1]); }
  function status(v) {
    if (v === null || v === undefined) return { c: 'idle', t: 'Belum ada data' };
    if (v >= 1.0001) return { c: 'good', t: 'Melebihi Target' };
    if (v >= 0.9999) return { c: 'good', t: 'Mencapai Target' };
    if (v >= 0.95) return { c: 'warn', t: 'Hampir Tercapai' };
    return { c: 'bad', t: 'Di Bawah Target' };
  }
  function cv(c) { return 'var(--' + c + ')'; }
  function set() { return (S.data.meta && S.data.meta.pengaturan) || { tanpaRealisasi: 'PAKAI RENCANA PESERTA', hitungHariSebelumTahun: true, kecualikanSL: false }; }
  function admin() { return S.peran === 'admin'; }
  function sheetLink(label, tab) {
    var url = (S.data.meta.links && S.data.meta.links.data) || DEFAULT_LINKS.data;
    return (admin() ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label) + '</a>' : esc(label)) + (tab ? ' (tab <b>' + esc(tab) + '</b>)' : '');
  }
  /* Ringkasan evaluasi dari data mentah, kumulatif s.d. bulan terpilih */
  function ev(nama, y, m) {
    var E = (S.data && S.data.eval) || {}, f = { kepuasan: D.evalKepuasan, instruktur: D.evalInstruktur, ksa: D.evalKsa, cc: D.evalCc, sertifikat: D.evalSert }[nama];
    return f(E[nama], y || S.tahun, m || S.bulan);
  }
  function skala5(v, t) {   // status nilai skala 5: pakai target bila ada
    if (v === null || v === undefined) return { c: 'idle', t: 'Belum ada data' };
    if (t) return status(v / t);
    return v >= 4.5 ? { c: 'good', t: 'Sangat Baik' } : v >= 4 ? { c: 'good', t: 'Baik' } : v >= 3 ? { c: 'warn', t: 'Cukup' } : { c: 'bad', t: 'Kurang' };
  }
  function tag(t, c) { return ' <span class="tag ' + (c || '') + '">' + t + '</span>'; }

  /* ---------- data per tahun ---------- */
  function K() { return S.cache.konman[S.tahun] || { months: [], items: [] }; }
  function kelas() { return S.cache.kelas[S.tahun] || []; }
  function find(re) { return K().items.filter(function (i) { return re.test(i.namaAsli) || re.test(i.pendek); })[0]; }
  function konmanAda(Bn) { return K().months.indexOf(Bn) >= 0; }

  function kepRows() {
    return D.rows(S.data.kepatuhan).filter(function (x) { return String(x['Aspek Kepatuhan'] || '').trim() && String(x['Tahun'] || S.tahun).trim() === String(S.tahun); });
  }
  function kepVal(row, Bn) {
    var key = Object.keys(row).filter(function (k) { return k.trim().toUpperCase() === Bn; })[0];
    return key ? D.num(row[key]) : null;
  }
  function pengurang(Bn) {
    var tot = 0; kepRows().forEach(function (x) { var n = kepVal(x, Bn); if (n !== null) tot += Math.abs(n); }); return tot;
  }
  function totalSkor(Bn) {
    var s = 0, any = false;
    K().items.forEach(function (it) {
      if (it.isGroup || it.pengurang) return;
      if (D.hasData(it, Bn)) any = true;
      if (it.skor[Bn] !== null && it.skor[Bn] !== undefined) s += it.skor[Bn];
    });
    return any ? Math.round((s - pengurang(Bn)) * 100) / 100 : null;   // akumulasi kolom SKOR (2 desimal) dikurangi pengurang kepatuhan
  }
  function pegawai(y, m) {
    var r = D.rows(S.data.pegawai).filter(function (x) { return String(x['Tahun']).trim() === String(y) && String(x['Bulan']).trim().toUpperCase() === D.BULAN[m - 1]; })[0];
    return r ? D.num(r['Jumlah Pegawai']) : null;
  }
  function penyesuaian(y, m) {
    var tambah = 0, timpa = null, alasan = [];
    D.rows(S.data.penyesuaian).forEach(function (r) {
      if (String(r['Tahun']).trim() !== String(y)) return;
      var bm = D.BULAN.indexOf(String(r['Bulan']).trim().toUpperCase()) + 1; if (!bm) return;
      var t = D.num(r['Penyesuaian Orang-Hari (+/-)']), f = D.num(r['HOP Final (timpa)']);
      if (t !== null && bm <= m) { tambah += t; if (r['Alasan']) alasan.push(namaBulan(bm) + ': ' + r['Alasan']); }
      if (f !== null && bm === m) { timpa = f; if (r['Alasan']) alasan.push(namaBulan(bm) + ' (timpa): ' + r['Alasan']); }
    });
    return { tambah: tambah, timpa: timpa, alasan: alasan };
  }
  function hop(y, m) {
    var o = D.hitungRendiklat(kelas(), y, m, set());
    var adj = penyesuaian(y, m), peg = pegawai(y, m);
    var oh = o.orangHari + adj.tambah;
    var v = adj.timpa !== null ? adj.timpa : (peg ? oh / peg : null);
    return { nilai: v, orangHariAsli: o.orangHari, orangHari: oh, pegawai: peg, adj: adj, r: o, disesuaikan: adj.timpa !== null || adj.tambah !== 0 };
  }

  /* ---------- KPI cards ---------- */
  function gauge(v) {
    var max = 1.2, f = Math.max(0, Math.min(v || 0, max)) / max, R = 70, cx = 85, cy = 82;
    function pt(t, r) { var a = Math.PI * (1 - t); return [cx + (r || R) * Math.cos(a), cy - (r || R) * Math.sin(a)]; }
    var e = pt(f), t1 = pt(1 / max), t2 = pt(1 / max, R + 9), st = status(v);
    return '<svg class="gauge" viewBox="0 0 170 96" role="img" aria-label="Capaian ' + D.pct(v) + '">' +
      '<path d="M15 82 A70 70 0 0 1 155 82" fill="none" stroke="var(--track)" stroke-width="12" stroke-linecap="round"/>' +
      (v ? '<path d="M15 82 A70 70 0 0 1 ' + e[0].toFixed(1) + ' ' + e[1].toFixed(1) + '" fill="none" stroke="' + cv(st.c) + '" stroke-width="12" stroke-linecap="round"/>' : '') +
      '<line x1="' + t1[0].toFixed(1) + '" y1="' + t1[1].toFixed(1) + '" x2="' + t2[0].toFixed(1) + '" y2="' + t2[1].toFixed(1) + '" stroke="var(--ink)" stroke-width="2"/>' +
      '<text x="' + cx + '" y="' + (cy - 8) + '" text-anchor="middle" style="font-family:var(--f-display)" font-weight="700" font-size="24" fill="var(--ink)">' + (v === null ? '–' : D.fmt(v * 100, 2) + '%') + '</text></svg>';
  }
  /* Lingkaran progres: f = 0..1 (null = tanpa data) */
  function ring(f, c, txt, label) {
    var R = 27, C = 2 * Math.PI * R, v = f === null || f === undefined || !isFinite(f) ? null : Math.max(0, Math.min(1, f));
    return '<svg class="ring" viewBox="0 0 64 64" role="img" aria-label="' + esc(label || txt) + '">' +
      '<circle cx="32" cy="32" r="' + R + '" fill="none" stroke="var(--track)" stroke-width="7"/>' +
      (v ? '<circle cx="32" cy="32" r="' + R + '" fill="none" stroke="' + cv(c) + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + (C * v).toFixed(2) + ' ' + C.toFixed(2) + '" transform="rotate(-90 32 32)"/>' : '') +
      '<text x="32" y="' + (String(txt).length >= 4 ? 36.5 : 37) + '" text-anchor="middle" class="ring-t' + (String(txt).length >= 4 ? ' panjang' : '') + '">' + esc(txt) + '</text></svg>';
  }
  /* Donat beberapa segmen: seg = [{n, c, t}] */
  function donut(seg, txt, sub) {
    var R = 28, C = 2 * Math.PI * R, tot = seg.reduce(function (a, x) { return a + x.n; }, 0), off = 0, gap = seg.filter(function (x) { return x.n; }).length > 1 ? 1.6 : 0;
    var h = '<svg class="ring donut" viewBox="0 0 64 64" role="img" aria-label="' + esc(seg.map(function (x) { return x.t + ' ' + x.n; }).join(', ')) + '">' +
      '<circle cx="32" cy="32" r="' + R + '" fill="none" stroke="var(--track)" stroke-width="5.5"/>';
    if (tot) seg.forEach(function (x) {
      if (!x.n) return; var len = C * x.n / tot;
      h += '<circle cx="32" cy="32" r="' + R + '" fill="none" stroke="' + cv(x.c) + '" stroke-width="5.5" stroke-dasharray="' + Math.max(len - gap, 0.6).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 32 32)"><title>' + esc(x.t) + ': ' + x.n + '</title></circle>';
      off += len;
    });
    return h + '<text x="32" y="' + (sub ? 33.5 : 37) + '" text-anchor="middle" class="ring-t big' + (String(txt).length >= 4 ? ' panjang' : '') + '">' + esc(txt) + '</text>' + (sub ? '<text x="32" y="44.5" text-anchor="middle" class="ring-s">' + esc(sub) + '</text>' : '') + '</svg>';
  }
  /* Setengah lingkaran kecil: f dan tick = 0..1 */
  function semi(f, tick, txt, c, label) {
    var R = 44, cx = 56, cy = 52;
    function pt(t) { var a = Math.PI * (1 - t); return [cx + R * Math.cos(a), cy - R * Math.sin(a)]; }
    var v = f === null || !isFinite(f) ? null : Math.max(0, Math.min(1, f)), e = v ? pt(v) : null;
    var h = '<svg class="semi" viewBox="0 0 112 62" role="img" aria-label="' + esc(label || txt) + '">' +
      '<path d="M12 52 A44 44 0 0 1 100 52" fill="none" stroke="var(--track)" stroke-width="9" stroke-linecap="round"/>' +
      (v ? '<path d="M12 52 A44 44 0 0 1 ' + e[0].toFixed(1) + ' ' + e[1].toFixed(1) + '" fill="none" stroke="' + cv(c) + '" stroke-width="9" stroke-linecap="round"/>' : '');
    if (tick !== null && tick !== undefined && isFinite(tick)) {
      var a = Math.PI * (1 - Math.max(0, Math.min(1, tick)));
      h += '<line x1="' + (cx + 36 * Math.cos(a)).toFixed(1) + '" y1="' + (cy - 36 * Math.sin(a)).toFixed(1) + '" x2="' + (cx + 53 * Math.cos(a)).toFixed(1) + '" y2="' + (cy - 53 * Math.sin(a)).toFixed(1) + '" stroke="var(--ink)" stroke-width="2"/>';
    }
    return h + '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" class="semi-t">' + esc(txt) + '</text></svg>';
  }
  function card(o) {
    var body = o.html || (o.ring ? '<div class="cv"><div class="val num">' + o.val + '</div>' + o.ring + '</div>' : '<div class="val num">' + o.val + '</div>');
    return '<div class="card' + (o.click ? ' click' : '') + '"' + (o.click ? ' tabindex="0" role="button" data-act="' + o.click + '"' : '') + '>' +
      '<h3>' + o.title + (o.tag || '') + '</h3>' + (o.hint || o.delta ? '<div class="hint">' + (o.hint || '') + (o.delta || '') + '</div>' : '') +
      body + (o.m12 || '') + '<div class="foot ' + (o.cls || 'idle') + '">' + (o.foot || '') + '</div></div>';
  }
  /* grafik batang mini 12 bulan untuk kartu angka: v = [12 nilai | null], fmt = fungsi label, c = fungsi kelas warna per nilai */
  function mini12(v, fmt, c, judul) {
    var mx = Math.max.apply(null, v.filter(function (x) { return x !== null && isFinite(x); }).concat([0])) || 1;
    return '<div class="m12" role="img" aria-label="' + esc(judul) + '">' + v.map(function (x, i) {
      var h = x === null ? 0 : Math.max(4, Math.round(x / mx * 100)), on = i + 1 === S.bulan;
      return '<span class="' + (on ? 'on ' : '') + (x === null ? 'nil' : (c ? c(x) : '')) + '" title="' + D.cap(D.BULAN[i]) + ': ' + (x === null ? 'belum ada' : fmt(x)) + '">' +
        '<i style="height:' + h + '%"></i><em>' + D.BLN3[i].charAt(0) + '</em></span>';
    }).join('') + '</div>';
  }
  /* ▲▼ dibanding bulan sebelumnya. arah: 1 = naik itu baik, 0 = netral (angka kumulatif) */
  function delta(cur, prev, des, sat, arah) {
    if (S.bulan < 2 || cur === null || cur === undefined || prev === null || prev === undefined || !isFinite(cur) || !isFinite(prev)) return '';
    var d = cur - prev, r = Math.round(d * Math.pow(10, des)) / Math.pow(10, des), lalu = D.BLN3[S.bulan - 2];
    var c = !r ? 'flat' : arah ? (r > 0 ? 'up' : 'down') : 'netral';
    var ikon = !r ? '=' : r > 0 ? '▲' : '▼';
    return '<span class="dl ' + c + '" title="Dibanding ' + namaBulan(S.bulan - 1) + '">' + ikon + ' ' + (r ? (r > 0 ? '+' : '−') + D.fmt(Math.abs(r), des) : 'tetap') + (sat || '') + ' <i>vs ' + lalu + '</i></span>';
  }
  function pctTxt(f) { return f === null || f === undefined || !isFinite(f) ? '–' : D.fmt(f * 100, 0) + '%'; }

  function renderKpis() {
    var bl = namaBulan(S.bulan), Bn = B(), h = '';
    var tot = konmanAda(Bn) ? totalSkor(Bn) : null, tv = tot === null ? null : tot / 100, st = status(tv);
    var Bp = S.bulan > 1 ? D.BULAN[S.bulan - 2] : null, totP = Bp && konmanAda(Bp) ? totalSkor(Bp) : null;
    var bulan12 = function (f) { return D.BULAN.map(function (Bx, i) { return i + 1 > S.bulan ? null : f(Bx, i + 1); }); };
    var cap12 = bulan12(function (Bx) { return konmanAda(Bx) ? totalSkor(Bx) : null; });
    h += card({ title: 'Capaian Kinerja', hint: 'Skor Konman ' + bl + ' ' + S.tahun, delta: delta(tot, totP, 2, ' poin', 1), html: gauge(tv), foot: konmanAda(Bn) ? st.t : 'Tidak ada data Konman bulan ini', cls: st.c, click: konmanAda(Bn) ? 'capaian' : null,
      m12: mini12(cap12, function (x) { return D.fmt(x, 2) + '%'; }, function (x) { return status(x / 100).c; }, 'Capaian kinerja per bulan') });
    var rk12 = bulan12(function (Bx, m) { return D.hitungRendiklat(kelas(), S.tahun, m, set()); });

    var r = D.hitungRendiklat(kelas(), S.tahun, S.bulan, set());
    var pctP = r.rencanaPeserta ? r.peserta / r.rencanaPeserta : null;
    var rP = S.bulan > 1 ? D.hitungRendiklat(kelas(), S.tahun, S.bulan - 1, set()) : null;
    h += card({ title: 'Total Peserta', hint: 'Rendiklat s.d. ' + bl, delta: rP && r.kelas ? delta(r.peserta, rP.peserta, 0, '', 0) : '', val: r.kelas ? D.fmt(r.peserta, 0) : '–',
      ring: ring(pctP, r.pakaiRencana || r.tanpaPeserta ? 'warn' : status(pctP).c, pctTxt(pctP), 'Peserta ' + pctTxt(pctP) + ' dari rencana peserta'),
      tag: r.pakaiRencana ? tag('perkiraan', 'warn') : (r.dikoreksi ? tag('dikoreksi') : ''),
      foot: !r.kelas ? 'Belum ada kelas selesai' : (r.pakaiRencana ? r.pakaiRencana + ' kelas memakai rencana peserta' : (r.tanpaPeserta ? r.tanpaPeserta + ' kelas tanpa realisasi' : D.pct(pctP) + ' dari rencana peserta')),
      cls: r.pakaiRencana || r.tanpaPeserta ? 'warn' : status(pctP).c, click: 'kelas',
      m12: mini12(rk12.map(function (x, i) { return x ? x.peserta - (i && rk12[i - 1] ? rk12[i - 1].peserta : 0) : null; }), function (x) { return D.fmt(x, 0) + ' peserta'; }, null, 'Peserta per bulan') });

    var pctK = r.terjadwal ? r.kelas / r.terjadwal : null;
    h += card({ title: 'Total Kelas', hint: 'Rendiklat, status Selesai s.d. ' + bl, delta: rP && r.kelas ? delta(r.kelas, rP.kelas, 0, '', 0) : '', val: r.kelas ? D.fmt(r.kelas, 0) : '–',
      ring: ring(pctK, status(pctK).c, pctTxt(pctK), 'Kelas selesai ' + pctTxt(pctK) + ' dari terjadwal'),
      foot: r.terjadwal ? D.pct(pctK) + ' dari ' + D.fmt(r.terjadwal, 0) + ' kelas terjadwal · +' + r.kelasBulan + ' di ' + bl + (S.bulan < 12 && r.kelas ? ' · proyeksi Des ±' + D.fmt(Math.round(r.kelas / S.bulan * 12), 0) : '') : 'Belum ada data Rendiklat', cls: status(pctK).c, click: 'kelas',
      m12: mini12(rk12.map(function (x) { return x ? x.kelasBulan : null; }), function (x) { return D.fmt(x, 0) + ' kelas selesai'; }, null, 'Kelas selesai per bulan') });

    var H = hop(S.tahun, S.bulan), itH = find(/Tingkat Pelaksanaan Pembelajaran/i), tgt = itH && konmanAda(Bn) ? D.num(itH.target[Bn].v) : null;
    var hc = H.nilai !== null && tgt ? H.nilai / tgt : null, HP = S.bulan > 1 ? hop(S.tahun, S.bulan - 1) : null;
    h += card({ title: 'Hari Orang Pelatihan', hint: 'Rendiklat ÷ jumlah pegawai', delta: HP ? delta(H.nilai, HP.nilai, 3, '', 0) : '',
      tag: H.disesuaikan ? tag('disesuaikan') : (r.pakaiRencana ? tag('perkiraan', 'warn') : ''),
      val: H.nilai !== null ? D.fmt(H.nilai, 3) : '–',
      ring: ring(hc, status(hc).c, pctTxt(hc), 'HOP ' + pctTxt(hc) + ' dari target'),
      foot: H.pegawai === null && H.adj.timpa === null ? 'Jumlah pegawai ' + bl + ' belum diisi' : (tgt ? D.pct(hc) + ' dari target ' + D.fmt(tgt, 3) : 'Target Konman belum ada'),
      cls: H.pegawai === null && H.adj.timpa === null ? 'warn' : status(hc).c, click: 'hop',
      m12: mini12(bulan12(function (Bx, m) { var x = hop(S.tahun, m).nilai; return x === null ? null : x; }), function (x) { return 'HOP ' + D.fmt(x, 3); }, null, 'HOP kumulatif per bulan') });

    var Kp = ev('kepuasan'), In = ev('instruktur'), p = set();
    var KpP = S.bulan > 1 ? ev('kepuasan', S.tahun, S.bulan - 1) : null, InP = S.bulan > 1 ? ev('instruktur', S.tahun, S.bulan - 1) : null;
    function mini(o) {
      var v = o.v, st = skala5(v, o.t), f = v === null ? null : (o.t ? v / o.t : v / 5);
      return card({ title: o.title, hint: o.hint, delta: delta(v, o.p, 2, '', 1), val: v === null ? '–' : D.fmt(v, 2) + ' <small>/ 5</small>', cls: v === null ? 'idle' : st.c, click: o.click,
        ring: ring(f, st.c, pctTxt(f), o.title + ' ' + pctTxt(f) + (o.t ? ' dari target' : ' dari skala 5')),
        foot: v === null ? 'Belum ada data s.d. ' + bl : o.foot + ' <span class="more">→</span>' }).replace('class="card', 'data-ev="' + o.ev + '" class="card mini2');
    }
    h += '<div class="stack2">' +
      mini({ ev: 'l1k', title: 'Kepuasan Peserta', hint: 'EL1 · rata-rata semua butir', v: Kp ? Kp.nilai : null, p: KpP ? KpP.nilai : null, t: p.targetL1, click: Kp ? 'kepuasan' : null,
        foot: Kp ? D.fmt(Kp.responden, 0) + ' responden · ' + Kp.pelatihan + ' pelatihan' : '' }) +
      mini({ ev: 'l1i', title: 'Penilaian Instruktur', hint: 'EL1 · rata-rata semua butir', v: In ? In.nilai : null, p: InP ? InP.nilai : null, t: p.targetInstruktur, click: In ? 'instruktur' : null,
        foot: In ? In.instruktur.length + ' instruktur · ' + D.fmt(In.penilaian, 0) + ' penilaian' : '' }) + '</div>';
    $('kpis').innerHTML = h;
  }

  function evTag(h, x) { return h.replace('class="card', 'data-ev="' + x + '" class="card'); }   // penanda untuk Unduh / Cetak per level evaluasi
  function renderMinis() {
    var bl = namaBulan(S.bulan), Bn = B(), p = set(), h = '';
    function rekapCard(o) {
      var rows = D.rekapSampai(S.data[o.data], o.kolTgl, S.tahun, S.bulan), a = D.rataTertimbang(rows, o.kolNilai);
      var st = !a ? { c: 'idle', t: 'Belum diisi' } : o.target ? status(a.nilai / o.target) : { c: 'idle', t: a.n + ' data' };
      var fr = !a ? null : o.target ? a.nilai / o.target : a.nilai / 100;
      var rc = !a ? 'idle' : o.target ? st.c : (fr >= 0.8 ? 'good' : fr >= 0.6 ? 'warn' : 'bad');
      return card({ title: o.title, hint: o.hint, val: a ? o.fmtV(a.nilai) : '–', cls: st.c, click: a ? 'rekap:' + o.data : null,
        foot: !a ? 'Belum diisi' : (o.target ? (a.nilai / o.target >= 0.9999 ? 'Mencapai target ' : 'Dari target ') + D.fmt(o.target, 2) : a.n + ' data s.d. ' + bl),
        ring: ring(fr, rc, pctTxt(fr), o.title + ' ' + pctTxt(fr)) });
    }
    function konTarget(re) { var it = find(re); return it && konmanAda(Bn) ? D.num(it.target[Bn].v) : null; }

    var K = ev('ksa'), kv = K ? K.nilai : null, kt = p.targetKSA, kf = kv === null ? null : kt ? kv / kt : kv / 100;
    var kc = kv === null ? 'idle' : kt ? status(kf).c : (kf >= 0.8 ? 'good' : kf >= 0.6 ? 'warn' : 'bad');
    h += evTag(card({ title: 'Peningkatan KSA', hint: 'EL2 formatif · Hadir & Lulus', val: kv === null ? '–' : D.fmt(kv, 1), click: kv === null ? null : 'ksa', cls: kv === null ? 'idle' : kt ? kc : 'idle',
      ring: ring(kf, kc, pctTxt(kf), 'KSA ' + pctTxt(kf) + (kt ? ' dari target' : ' dari skala 100')),
      foot: kv === null ? 'Belum ada data s.d. ' + bl : D.fmt(K.peserta, 0) + ' peserta Hadir & Lulus' }), 'l2');
    h += evTag(rekapCard({ title: 'Dampak pada Perilaku', hint: 'Evaluasi Level 3', data: 'l3', kolTgl: 'Tanggal Evaluasi', kolNilai: 'Skor Evaluasi', target: konTarget(/Perubahan Perilaku/i), fmtV: function (v) { return D.fmt(v, 2); } }), 'l3');
    h += evTag(rekapCard({ title: 'ROTI', hint: 'Return on Training Investment', data: 'roti', kolTgl: 'Tanggal', kolNilai: 'Nilai ROTI (%)', fmtV: function (v) { return D.fmt(v, 1) + '<small>%</small>'; } }), 'roti');

    var C = ev('cc'), sk = p.skalaCC || 4, ct = p.targetCC, cn = C ? C.nilai : null, cst = cn === null ? { c: 'idle' } : ct ? status(cn / ct) : { c: 'idle' };
    h += evTag(card({ title: 'Confidence & Commitment', hint: 'EL2 sumatif · skala 1–' + sk, click: C ? 'cc' : null, cls: cst.c,
      html: '<div class="duo"><div><b class="num">' + (C && C.conf !== null ? D.fmt(C.conf, 2) : '–') + '</b><span>Confidence</span></div><div><b class="num">' + (C && C.comm !== null ? D.fmt(C.comm, 2) : '–') + '</b><span>Commitment</span></div></div>',
      foot: cn === null ? 'Belum ada data s.d. ' + bl : (ct ? (cn / ct >= 0.9999 ? 'Mencapai target ' : 'Target ') + D.fmt(ct, 2) + ' · ' : '') + D.fmt(C.n, 0) + ' pengisian' }), 'l2');
    h += evTag(rekapCard({ title: 'Dampak pada Kinerja', hint: 'Evaluasi Level 4', data: 'l4', kolTgl: 'Tanggal Evaluasi', kolNilai: 'Skor (0-100)', target: konTarget(/Pada Kinerja/i), fmtV: function (v) { return D.fmt(v, 2); } }), 'l4');

    var Se = ev('sertifikat'), sp = Se ? Se.pct : null, sc = sp === null ? 'idle' : sp >= 0.95 ? 'good' : sp >= 0.8 ? 'warn' : 'bad';
    h += evTag(card({ title: 'Sertifikat Terbit', hint: 'Status Finish TTE GM · s.d. ' + bl, val: Se && Se.total ? D.fmt(Se.terbit, 0) : '–', click: Se && Se.total ? 'sert' : null, cls: 'idle',
      ring: ring(sp, sc, pctTxt(sp), 'Sertifikat terbit ' + pctTxt(sp) + ' dari seluruh sertifikat'),
      foot: Se && Se.total ? '<b class="num" style="color:var(--ink)">+' + D.fmt(Se.bulan, 0) + '</b> terbit di ' + bl + ' <span class="more">→</span>' : 'Belum ada data s.d. ' + bl }), 'sert');
    $('minis').innerHTML = h;
  }

  /* ---------- kesegaran data per sumber ---------- */
  function bulanTerakhir(fn) { var last = 0; for (var m = 1; m <= 12; m++) if (fn(m)) last = m; return last; }
  /* tanggal ISO terbaru di dalam sebuah tabel/objek (tidak melewati hari ini) */
  function isoMaks(x) {
    var m = null, kini = new Date().toISOString().slice(0, 10);
    JSON.stringify(x || null).replace(/"(\d{4}-\d{2}-\d{2})/g, function (_, d) { if (d <= kini && (!m || d > m)) m = d; return _; });
    return m;
  }
  function kesegaran() {
    var out = [], y = S.tahun, sel = S.bulan, akhir = new Date(y, sel, 0);
    var leaves = K().items.filter(function (it) { return !it.isGroup && !it.pengurang; });
    function bulanan(nama, tab, m) {
      out.push({ nama: nama, tab: tab, label: m ? namaBulan(m) + ' ' + y : 'belum ada', c: m >= sel ? 'good' : 'warn', t: m >= sel ? 'Lengkap s.d. ' + namaBulan(sel) : 'Belum s.d. ' + namaBulan(sel), kurang: m < sel });
    }
    function tanggal(nama, tab, iso) {
      var d = iso ? new Date(iso + 'T00:00:00') : null, umur = d ? Math.round((akhir - d) / 864e5) : null;
      out.push({ nama: nama, tab: tab, label: d ? d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'belum ada',
        c: !d ? 'idle' : umur <= 45 ? 'good' : 'warn', t: !d ? 'Belum ada data' : umur <= 45 ? 'Terbaru' : 'Lebih dari 45 hari' });
    }
    function ada(nama, tab, n, ket) { out.push({ nama: nama, tab: tab, label: n ? ket || D.fmt(n, 0) + ' baris' : 'belum terbaca', c: n ? 'good' : 'bad', t: n ? 'Terbaca' : 'Belum terbaca' }); }
    bulanan('Realisasi Konman', 'Konman ' + y, bulanTerakhir(function (m) {
      var Bn = D.BULAN[m - 1]; if (!konmanAda(Bn)) return false;
      var f = leaves.filter(function (it) { return D.hasData(it, Bn); }).length; return f && f >= leaves.length * 0.5;
    }));
    bulanan('Jumlah Pegawai', 'Jumlah Pegawai', bulanTerakhir(function (m) { return pegawai(y, m) !== null; }));
    bulanan('Kepatuhan', 'Kepatuhan', bulanTerakhir(function (m) { var Bn = D.BULAN[m - 1]; return kepRows().some(function (x) { return kepVal(x, Bn) !== null; }); }));
    var kini = new Date(), ks = kelas().filter(function (k) { return k.status === 'Selesai' && k.selesai && k.selesai <= kini; });
    var kMax = ks.reduce(function (a, k) { return !a || k.selesai > a ? k.selesai : a; }, null);
    tanggal('Rendiklat (kelas selesai)', 'file Rendiklat ' + y, kMax ? kMax.getFullYear() + '-' + ('0' + (kMax.getMonth() + 1)).slice(-2) + '-' + ('0' + kMax.getDate()).slice(-2) : null);
    var cadRen = ((S.data.meta || {}).rendiklatCadangan || {})[y];
    if (cadRen) { var rR = out[out.length - 1]; rR.tab = 'cadangan per ' + cadRen + ' (file Rendiklat sedang tidak bisa dibaca)'; rR.c = 'warn'; rR.t = 'Data cadangan'; }
    var E = S.data.eval || {};
    var SE = (S.data.meta && S.data.meta.sumberEval) || {};
    tanggal('Kepuasan Peserta EL1', SE.kepuasan || 'Data - Kepuasan EL1', isoMaks(E.kepuasan));
    tanggal('Penilaian Instruktur EL1', 'Data - Instruktur EL1', isoMaks(E.instruktur));
    tanggal('KSA EL2', 'Data - KSA EL2', isoMaks(E.ksa));
    tanggal('Confidence & Commitment EL2', SE.cc || 'Data - C&C EL2', isoMaks(E.cc));
    tanggal('Sertifikat', 'Data - Sertifikat', isoMaks(E.sertifikat));
    tanggal('Evaluasi Level 3', 'Rekap L3 Perilaku', isoMaks(S.data.l3));
    tanggal('Evaluasi Level 4', 'Rekap L4 Kinerja', isoMaks(S.data.l4));
    tanggal('ROTI', 'Rekap ROTI', isoMaks(S.data.roti));
    ada('Perbaikan Berkelanjutan', 'Perbaikan Berkelanjutan', tlRows().length);
    ada('IDP', 'Data - IDP', S.data.idp ? (S.data.idp || []).length : 0, S.data.idp ? (S.data.idp || []).length + ' pegawai' : null);
    ada('Inovasi', 'Data - Inovasi', D.rows(S.data.inovasi).length);
    ada('Maturity Level (MLI Probis)', 'file MLI Probis', (S.data.maturity || []).length, (S.data.maturity || []).length + ' key element');
    ada('Peta Risiko', 'file Profil Risiko', S.data.risiko && S.data.risiko.rows ? D.rows(S.data.risiko.rows).length : 0, null);
    ada('Pemantauan KRI', 'file Profil Risiko tab 10', kriRows().length, kriRows().length ? kriRows().length + ' KRI' : null);
    ada('Fraud Risk Assessment', 'file FRA (FRA_ID di Pengaturan)', fra() && fra().ringkas ? fra().ringkas.n : 0, fra() && fra().ringkas ? fra().ringkas.n + ' risiko' + (fra().periode ? ' · ' + fra().periode : '') : null);
    ada('Isu & Pihak Berkepentingan', 'file Profil Risiko tab 2b/2c', S.data.konteks ? kIsu().length + kPihak().length : 0, S.data.konteks ? kIsu().length + ' isu · ' + kPihak().length + ' pihak' : null);
    return out;
  }
  /* pemeriksaan kualitas isian: data ganda, kolom wajib kosong, nilai di luar aturan */
  function picUntuk(k) { var T = (S.data.meta || {}).tugas || {}, v = T.pic && T.pic[k]; if (typeof v === 'string') v = v.split(/\s*[,;\/&]\s*/); return v && v.length ? v : [PIC_DEF[k]]; }
  /* tautan ke tempat data sebuah tugas diperbaiki: file luar (Profil Risiko, Rendiklat, MLI, FRA, DOC) atau tab di spreadsheet Data Dashboard */
  function linkTugas(tab) {
    if (!tab || !S.data) return '';
    var L = (S.data.meta && S.data.meta.links) || {};
    if (/Profil Risiko/i.test(tab)) return L.profilRisiko || '';
    if (/^file Rendiklat|^Rendiklat\b/i.test(tab)) return (L.rendiklat && L.rendiklat[S.tahun]) || '';
    if (/MLI|SMG/i.test(tab)) return L.mli || '';
    if (/\bFRA\b/.test(tab)) return L.fra || '';
    if (/DOC 1/i.test(tab)) return L.el1 || '';
    if (/DOC 2/i.test(tab)) return L.el2 || '';
    return urlTab(tab);
  }
  function urlTab(tab, baris) {
    var L = (S.data.meta && S.data.meta.links) || {}, u = L.data || DEFAULT_LINKS.data, g = L.gid && L.gid[tab]; if (typeof g !== 'number' && !/^\d+$/.test(String(g))) g = undefined;
    return u + (g !== undefined ? '#gid=' + g + (baris ? '&range=A' + baris : '') : '');
  }
  /* pemeriksaan kualitas isian: data ganda, kolom wajib kosong, nilai janggal. Tiap temuan membawa daftar baris untuk ditelusuri */
  /* kapan data sumber terakhir berubah (bukan kapan dashboard mengambil data) */
  var NAMA_FILE = { mli: 'file MLI Probis', profil: 'file Profil Risiko', fra: 'file FRA', el1: 'file DOC 1 (EL1)', el2: 'file DOC 2 (EL2)', data: 'spreadsheet Data Dashboard' };
  function jamTgl(d) { return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  function waktuSumber(tab) {
    var P = (S.data.meta || {}).perubahan; if (!P) return null;
    var x = P.tab && P.tab[tab]; if (x && x.t) return { d: new Date(x.t), via: x.via === 'dashboard' ? 'lewat dashboard' : x.via === 'manual' ? 'edit manual' : '' };
    var F = P.file || {}, k = /Rendiklat/i.test(tab) ? 'rendiklat_' + ((tab.match(/20\d\d/) || [S.tahun])[0]) : /MLI/i.test(tab) ? 'mli' : /Profil Risiko|KRI|Peta Risiko/i.test(tab) ? 'profil' : /FRA/i.test(tab) ? 'fra' : '';
    return k && F[k] ? { d: new Date(F[k]), via: 'file sumber' } : null;
  }
  function perubahanTerakhir() {
    var P = (S.data.meta || {}).perubahan; if (!P) return null;
    var best = null, cek = function (d, nama, via) { if (d && !isNaN(d) && d <= new Date(Date.now() + 6e4) && (!best || d > best.d)) best = { d: d, nama: nama, via: via }; };
    Object.keys(P.tab || {}).forEach(function (k) { if (/^(Log Login|Cadangan|\(Lama\))/i.test(k)) return; var x = P.tab[k]; cek(new Date(x.t), k, x.via === 'dashboard' ? 'lewat dashboard' : x.via === 'manual' ? 'edit manual' : ''); });
    Object.keys(P.file || {}).forEach(function (k) { if (k === 'data' || !P.file[k]) return; cek(new Date(P.file[k]), /^rendiklat_/.test(k) ? 'file Rendiklat ' + k.slice(-4) : NAMA_FILE[k] || k, 'file sumber'); });
    if (!best && P.file && P.file.data) cek(new Date(P.file.data), NAMA_FILE.data, '');
    return best;
  }
  function cekKualitas() {
    var out = [], y = S.tahun, tglId = function (d) { return d ? d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'tanpa tanggal'; };
    var renUrl = ((S.data.meta.links || {}).rendiklat || {})[y] || '';
    var kor = {}; D.rows(S.data.koreksi).forEach(function (r) { kor[String(r['ID REN']).replace(/^'/, '').trim()] = 1; });
    var kls = function (k) { var id = String(k.id || '').replace(/^'/, '').trim(); return { t: (k.judul || '(tanpa judul)'), s: id + ' · ' + tglId(k.mulai) + ' – ' + tglId(k.selesai) + (k.status ? ' · ' + k.status : ''), id: id, kor: !!kor[id], url: renUrl }; };
    var tambah = function (c, judul, ket, tab, kode, rows) { if (rows.length) out.push({ n: rows.length, c: c, judul: judul, ket: ket, tab: tab, pic: picUntuk(kode), rows: rows }); };
    var K0 = kelas(), thn = K0.filter(function (k) { return k.selesai && k.selesai.getFullYear() === y; });
    // kelas sama = ID + judul + tanggal mulai + selesai sama (batch/kelas paralel boleh memakai ID yang sama)
    var grp = {}; thn.forEach(function (k) { if (!k.id) return; var key = k.id + '|' + String(k.judul || '').trim().toLowerCase() + '|' + (k.mulai ? +k.mulai : '') + '|' + (k.selesai ? +k.selesai : ''); (grp[key] = grp[key] || []).push(k); });
    var dup = []; Object.keys(grp).forEach(function (key) { if (grp[key].length > 1) grp[key].forEach(function (k) { dup.push(kls(k)); }); });
    tambah('bad', 'Kelas tercatat dua kali di Rendiklat', 'ID, judul, dan tanggal pelaksanaan sama persis; peserta & HOP bisa terhitung ganda. Hapus salah satu baris di file Rendiklat.', 'file Rendiklat', 'RENDIKLAT', dup);
    tambah('bad', 'Tanggal selesai sebelum tanggal mulai', 'Hari pelatihan & HOP jadi salah.', 'file Rendiklat', 'RENDIKLAT', thn.filter(function (k) { return k.mulai && k.selesai < k.mulai; }).map(kls));
    tambah('warn', 'Realisasi peserta lebih dari 2× rencana', 'Kemungkinan salah ketik jumlah peserta. Koreksi lewat Koreksi Rendiklat bila memang salah.', 'file Rendiklat', 'RENDIKLAT', thn.filter(function (k) { return k.status === 'Selesai' && k.realisasi !== null && k.rencana && k.realisasi > k.rencana * 2; }).map(kls));
    tambah('warn', 'Status kelas kosong / tidak baku', 'Status harus Selesai, Berlangsung, Terjadwal, Ditunda, atau Dibatalkan.', 'file Rendiklat', 'RENDIKLAT', thn.filter(function (k) { return !/^(Selesai|Berlangsung|Terjadwal|Ditunda|Dibatalkan)$/.test(k.status); }).map(kls));
    tambah('warn', 'Metode pelaksanaan kosong', 'Kelas tanpa metode (ICT/DL/BL/SL/IHT/HL) tidak masuk grafik Metode Pembelajaran.', 'file Rendiklat', 'RENDIKLAT', thn.filter(function (k) { return !k.metode; }).map(kls));
    var tl = tlRows().filter(function (x) { return x['Kategori Komentar'] !== 'OFI'; });
    var tlr = function (x) { return { t: String(x['Komentar'] || '(tanpa komentar)').slice(0, 120), s: (x['Judul Diklat'] || '') + (x['Angkatan'] ? ' · ' + x['Angkatan'] : '') + ' · baris ' + x._baris, url: urlTab('Perbaikan Berkelanjutan', x._baris) }; };
    tambah('warn', 'Masukan perbaikan tanpa PIC', 'Tidak jelas siapa yang menindaklanjuti.', 'Perbaikan Berkelanjutan', 'PERBAIKAN_ISI', tl.filter(function (x) { return !String(x['PIC'] || '').trim(); }).map(tlr));
    tambah('warn', 'Masukan perbaikan tanpa Status', 'Dianggap Belum Dimulai.', 'Perbaikan Berkelanjutan', 'PERBAIKAN_ISI', tl.filter(function (x) { return !String(x['Status'] || '').trim(); }).map(tlr));
    if (S.data.inovasi) {
      var ino = D.rows(S.data.inovasi);
      tambah('bad', 'Inovasi tanpa Tahun', 'Kolom Tahun wajib; baris ini tidak tampil di dashboard.', 'Data - Inovasi', 'INOVASI', ino.filter(function (x) { return !String(x['Tahun'] || '').trim(); }).map(function (x) { return { t: x['Judul Inovasi'] || '(tanpa judul)', s: x['Bidang / PIC'] || '', url: urlTab('Data - Inovasi') }; }));
    }
    (S.data.warnings || []).forEach(function (w) { out.push({ n: 1, c: 'warn', judul: 'Peringatan saat membaca data', ket: String(w), tab: '–', pic: [], rows: [] }); });
    return out.sort(function (a, b) { return (a.c === 'bad' ? 0 : 1) - (b.c === 'bad' ? 0 : 1); });
  }
  /* rincian satu temuan: daftar baris + pintasan ke tempat memperbaikinya */
  function openKualitas(i) {
    var q = cekKualitas()[i]; if (!q) return;
    var rows = q.rows.slice(0, 300);
    openModal('<div class="modal-h"><div><div class="desc">Kualitas data · ' + esc(q.tab) + (q.pic.length ? ' · PIC ' + esc(q.pic.join(', ')) : '') + '</div><h3>' + esc(q.judul) + ' (' + D.fmt(q.n, 0) + ')</h3></div><button class="btn" data-close>Tutup</button></div>' +
      '<p class="desc">' + esc(q.ket) + '</p><div class="tbl-wrap scroll" style="max-height:58vh"><table class="tbl"><tbody>' +
      rows.map(function (r) {
        return '<tr><td><b>' + esc(r.t) + '</b><div class="tl-m">' + esc(r.s) + '</div></td><td class="r" style="white-space:nowrap">' +
          (r.kor ? '<button type="button" class="btn sm" data-korid="' + esc(r.id) + '">Koreksi di dashboard</button> ' : '') +
          (r.url ? '<a class="btn sm" href="' + esc(r.url) + '" target="_blank" rel="noopener">Buka di spreadsheet ↗</a>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (q.rows.length > rows.length ? '<p class="note">Menampilkan 300 pertama dari ' + q.rows.length + '.</p>' : '') +
      (q.tab === 'file Rendiklat' ? '<p class="note">File Rendiklat milik pihak lain: perbaiki langsung di file itu bila punya akses, atau ajukan koreksi angka lewat tab Koreksi Rendiklat.</p>' : ''), 'wide');
  }
  function daftarKualitasHtml(Q) {
    return '<ul class="sg-q">' + Q.map(function (q, i) {
      return '<li data-st="' + q.c + '"' + (q.rows.length ? ' class="klik" tabindex="0" role="button" data-kq="' + i + '"' : '') + '><i></i><div><b>' + esc(q.judul) + ' <span class="num">(' + D.fmt(q.n, 0) + ')</span></b><small>' + esc(q.ket) + ' · ' + esc(q.tab) + (q.pic.length ? ' · PIC ' + esc(q.pic.join(', ')) : '') + '</small></div>' + (q.rows.length ? '<em class="kq-go" aria-hidden="true">Lihat</em>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  /* akun Lihat: cukup kapan data diperbarui & periode tiap sumber; tanpa status kosong/temuan isian (urusan internal Admin) */
  function openSegarLihat() {
    var L = kesegaran().filter(function (x) { return x.c === 'good' || x.c === 'warn'; }), m = S.data.meta || {}, pt = perubahanTerakhir(), t = m.generatedAt ? new Date(m.generatedAt) : null;
    openModal('<div class="modal-h"><div><h3>Pembaruan Data</h3><div class="desc">Data ditampilkan untuk ' + namaBulan(S.bulan) + ' ' + S.tahun + ' · diperbarui ' + esc(jamTgl(pt ? pt.d : t || new Date())) + '</div></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Data</th><th>Periode terakhir</th></tr></thead><tbody>' +
      L.map(function (x) { return '<tr><td><b>' + esc(x.nama) + '</b></td><td class="num">' + esc(x.label) + '</td></tr>'; }).join('') + '</tbody></table></div>');
  }
  function openSegar() {
    if (!admin()) return openSegarLihat();
    var L = kesegaran(), m = S.data.meta || {}, t = m.generatedAt ? new Date(m.generatedAt) : null, Q = cekKualitas();
    var grup = [['Kosong / belum ada data', function (x) { return x.c === 'idle' || x.c === 'bad'; }, 'bad'], ['Belum lengkap / perlu diperbarui', function (x) { return x.c === 'warn'; }, 'warn'], ['Lengkap & terbaru', function (x) { return x.c === 'good'; }, 'good']];
    var n = function (f) { return L.filter(f).length; };
    var sum = '<div class="sg-sum">' + grup.map(function (g) { return '<div data-st="' + g[2] + '"><b class="num">' + n(g[1]) + '</b><span>' + g[0] + '</span></div>'; }).join('') + '<div data-st="' + (Q.length ? 'warn' : 'good') + '"><b class="num">' + Q.length + '</b><span>temuan kualitas isian</span></div></div>';
    var tbl = grup.map(function (g) {
      var X = L.filter(g[1]); if (!X.length) return '';
      return '<h4 class="sg-h" data-st="' + g[2] + '">' + g[0] + ' · ' + X.length + '</h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Sumber</th><th>Data terakhir</th><th>Terakhir diubah</th><th>Status</th></tr></thead><tbody>' +
        X.map(function (x) { var w = waktuSumber(x.tab); return '<tr><td><b>' + esc(x.nama) + '</b><div class="desc">' + esc(x.tab) + '</div></td><td class="num">' + esc(x.label) + '</td><td>' + (w ? esc(jamTgl(w.d)) + (w.via ? '<div class="desc">' + esc(w.via) + '</div>' : '') : '<span class="desc">–</span>') + '</td><td><span class="pill ' + x.c + '">' + esc(x.t) + '</span></td></tr>'; }).join('') + '</tbody></table></div>';
    }).join('');
    var kual = '<h4 class="sg-h" data-st="' + (Q.length ? 'warn' : 'good') + '">Pemeriksaan kualitas isian · ' + Q.length + ' temuan</h4>' + (Q.length ? daftarKualitasHtml(Q) : '<p class="desc">Tidak ditemukan data ganda, kolom wajib kosong, atau nilai janggal.</p>');
    openModal('<div class="modal-h"><div><div class="desc">Patokan ' + namaBulan(S.bulan) + ' ' + S.tahun + (function () { var pt = perubahanTerakhir(); return (pt ? ' · data terakhir berubah ' + esc(jamTgl(pt.d)) + ' (' + esc(pt.nama) + (pt.via ? ', ' + esc(pt.via) : '') + ')' : '') + (t ? ' · dicek ' + esc(jamTgl(t)) : ''); })() + '</div><h3>Status Data</h3></div><button class="btn" data-close>Tutup</button></div>' +
      sum + kual + (function () { var P = (S.data.meta || {}).perubahan || {}, R = Object.keys(P.tab || {}).filter(function (k) { return !/^(Log Login|Cadangan|\(Lama\))/i.test(k) && P.tab[k] && P.tab[k].t; }).map(function (k) { return { k: k, d: new Date(P.tab[k].t), via: P.tab[k].via }; }).sort(function (a, b) { return b.d - a.d; }).slice(0, 12);
        return R.length ? '<h4 class="sg-h" data-st="good">Riwayat perubahan terakhir · ' + R.length + ' <button type="button" class="btn sm" data-rw="buka">Lihat semua riwayat</button></h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tab</th><th>Waktu</th><th>Lewat</th></tr></thead><tbody>' + R.map(function (r) { return '<tr><td><b>' + esc(r.k) + '</b></td><td>' + esc(jamTgl(r.d)) + '</td><td>' + (r.via === 'dashboard' ? 'dashboard' : r.via === 'manual' ? 'edit manual' : '–') + '</td></tr>'; }).join('') + '</tbody></table></div>' : ''; })() + tbl + '<div class="note">Sumber bulanan dianggap lengkap bila sudah terisi s.d. bulan terpilih. Data evaluasi ditandai bila tanggal terakhirnya lebih dari 45 hari sebelum akhir bulan terpilih. Isi atau perbarui di ' + sheetLink('Google Sheets') + '.</div>', 'wide');
  }

  /* ---------- perlu perhatian ---------- */
  function namaSingkat(L, f) { var n = L.slice(0, 3).map(function (x) { return esc(f(x)); }).join(', '); return n + (L.length > 3 ? ' +' + (L.length - 3) + ' lainnya' : ''); }
  function perhatian() {
    var L = [], Bn = B(), bl = namaBulan(S.bulan);
    if (konmanAda(Bn)) {
      var bawah = [], hampir = [];
      K().items.forEach(function (it) {
        if (it.isGroup || it.pengurang || !D.hasData(it, Bn)) return;
        var v = D.capaianItem(it, Bn); if (v === null || v === undefined) return;
        if (v < 0.95) bawah.push(it); else if (v < 0.9999) hampir.push(it);
      });
      var pn = function (it) { return it.pendek; };
      if (bawah.length) L.push({ c: 'bad', t: '<b>' + bawah.length + ' indikator</b> di bawah 95%: ' + namaSingkat(bawah, pn), go: 'indikator', p: '#indList', n: bawah.length });
      if (hampir.length) L.push({ c: 'warn', t: '<b>' + hampir.length + ' indikator</b> hampir tercapai (95–99%): ' + namaSingkat(hampir, pn), go: 'indikator', p: '#indList', n: hampir.length });
    }
    var asp = kepRows().filter(function (x) { var n = kepVal(x, Bn); return n !== null && n !== 0; });
    if (asp.length) L.push({ c: 'bad', t: 'Pengurang kepatuhan <b>−' + D.fmt(pengurang(Bn), 2) + '</b>: ' + namaSingkat(asp, function (x) { return String(x['Aspek Kepatuhan']).trim(); }), go: 'indikator', p: '#kepList', n: asp.length });
    var kr = kesegaran().filter(function (x) { return x.kurang; });
    if (kr.length) L.push({ c: 'warn', t: 'Data ' + bl + ' belum diisi: <b>' + kr.map(function (x) { return esc(x.nama); }).join(', ') + '</b>', act: 'segar' });
    var r = D.hitungRendiklat(kelas(), S.tahun, S.bulan, set()), nk = r.pakaiRencana || r.tanpaPeserta;
    if (nk) L.push({ c: 'warn', t: '<b>' + nk + ' kelas</b> selesai belum ada realisasi peserta', act: 'kelas', p: '#rkKat', n: nk });
    var tb = tlRows().filter(function (x) { return tlStatus(x) === 'Belum Dimulai'; }).length;
    if (tb) L.push({ c: tb >= 5 ? 'bad' : 'warn', t: '<b>' + tb + ' perbaikan berkelanjutan</b> belum dimulai', act: 'tl', p: '#tlBody', n: tb });
    if (S.data.inovasi && S.data.inovasi.length) {
      var lw = inoRows().filter(function (x) { return x.w[1] === 'bad'; });
      if (lw.length) L.push({ c: 'bad', t: '<b>' + lw.length + ' inovasi</b> lewat target, belum selesai: ' + namaSingkat(lw, function (x) { return x.r['Judul Inovasi']; }), act: 'ino', p: '#inoBody', n: lw.length });
    }
    if (S.data.konteks) {
      var pb = kPihak().filter(function (x) { return /tinggi/i.test(x.prio) && kStatus(x.st) !== 'good' && (x.pr === null || x.pr < 50); });
      if (pb.length) L.push({ c: 'warn', t: '<b>' + pb.length + ' pihak berkepentingan</b> prioritas tinggi, progres &lt; 50%: ' + namaSingkat(pb, function (x) { return x.nama; }), act: 'pb', p: '#pbBody', n: pb.length });
    }
    if (window.DashAudit) { var au = window.DashAudit.ringkas(); if (au && au.lewat) L.push({ c: 'bad', t: '<b>' + au.lewat + ' temuan audit</b> lewat tenggat, belum selesai', go: 'audit', p: '#auditBody', n: au.lewat }); else if (au && au.ncBuka) L.push({ c: 'warn', t: '<b>' + au.ncBuka + ' ketidaksesuaian audit</b> belum terverifikasi efektif', go: 'audit', p: '#auditBody', n: au.ncBuka }); }
    var kriM = kriRows().filter(function (k) { var a = kriAkhir(k); return a && a.st === 'bad'; });
    if (kriM.length) L.push({ c: 'bad', t: '<b>' + kriM.length + ' KRI merah</b>: ' + namaSingkat(kriM, function (k) { return k.kri; }), go: 'kri', p: '#kriPanel', n: kriM.length });
    var G = fra() && fra().ringkas;
    if (G) {
      var resT = (G.res['Tinggi'] || 0) + (G.res['Sangat Tinggi'] || 0) + (G.res['Ekstrem'] || 0);
      if (G.kejadian) L.push({ c: 'bad', t: '<b>' + G.kejadian + ' kejadian fraud</b> tercatat di Monev FRA', go: 'fraud', p: '#fraPanel', n: G.kejadian });
      if (G.redflag || resT) L.push({ c: 'warn', t: 'FRA: ' + [G.redflag ? '<b>' + G.redflag + ' red flag</b> muncul' : '', resT ? '<b>' + resT + ' risiko</b> residual Tinggi ke atas' : ''].filter(Boolean).join(' · '), go: 'fraud', p: '#fraPanel', n: (G.redflag || 0) + resT });
    }
    return L.sort(function (a, b) { return (a.c === 'bad' ? 0 : 1) - (b.c === 'bad' ? 0 : 1); });
  }
  /* Ditampilkan seperti notifikasi: bisa diperkecil (–) atau ditutup (✕); tombol lonceng di header membukanya lagi.
     Pilihan disimpan di browser ini dan berlaku sampai isi notifikasinya berubah. */
  var PH_KEY = 'updl_perhatian';
  function phSidik(L) { var t = S.tahun + '-' + S.bulan + '|' + L.map(function (x) { return x.t; }).join('|'), h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return String(h); }
  function phBaca() { try { return JSON.parse(localStorage.getItem(PH_KEY) || '{}'); } catch (e) { return {}; } }
  function phSimpan(o) { try { localStorage.setItem(PH_KEY, JSON.stringify(o)); } catch (e) { /* abaikan */ } }
  function phMode(m) {
    var el = $('perhatian'), L = S.phL || [];
    if (!L.length) { el.classList.toggle('lihat', m === 'buka'); return; }
    phSimpan({ sidik: phSidik(L), mode: m });
    el.classList.toggle('kecil', m === 'kecil'); el.classList.toggle('tutup', m === 'tutup');
    var b = el.querySelector('[data-ph="kecil"]'); if (b) { b.setAttribute('aria-expanded', m !== 'kecil'); b.title = m === 'kecil' ? 'Perbesar' : 'Perkecil'; }
    if (m === 'buka') el.classList.remove('kecil', 'tutup');
  }
  /* Sorotan kartu (khusus Admin): hanya kartu dengan masalah kinerja/risiko yang mendesak (merah) diberi label
     "Perlu perhatian" + garis tipis di pinggir kiri: indikator Konman < 95%, pengurang kepatuhan, KRI merah,
     kejadian fraud, inovasi lewat target, perbaikan berkelanjutan belum dimulai >= 5. Hal administratif
     (data belum diisi, kelas tanpa peserta) dan yang masih wajar berjalan tidak disorot. */
  function sorotKartu(L) {
    Array.prototype.forEach.call(document.querySelectorAll('.panel[data-sorot]'), function (p) { p.removeAttribute('data-sorot'); p.removeAttribute('data-sorot-n'); });
    var per = [];
    L.forEach(function (x) {
      if (!x.p || x.c !== 'bad') return; var el = document.querySelector(x.p); if (!el) return;
      var pn = el.classList.contains('panel') ? el : el.closest('.panel'); if (!pn) return;
      var o = per.filter(function (q) { return q.el === pn; })[0];
      if (!o) { o = { el: pn, c: 'warn', n: 0 }; per.push(o); }
      if (x.c === 'bad') o.c = 'bad'; o.n += x.n || 1;
    });
    if (!admin()) return;
    per.forEach(function (o) { o.el.setAttribute('data-sorot', o.c); o.el.setAttribute('data-sorot-n', 'Perlu perhatian'); });
  }
  function renderPerhatian() {
    var el = $('perhatian'); if (!el) return;
    try { sorotKartu(perhatian()); } catch (e) { /* abaikan */ }
    // akun Lihat: kartu "Perlu perhatian" dan lonceng tidak ditampilkan
    if (!admin()) { el.hidden = true; el.innerHTML = ''; var nbt = $('notifBtn'); if (nbt) nbt.hidden = true; return; }
    var L = perhatian(), bl = namaBulan(S.bulan) + ' ' + S.tahun, nb = L.filter(function (x) { return x.c === 'bad'; }).length;
    S.phL = L; el.hidden = false;
    var btn = $('notifBtn'), n = $('notifN');
    if (btn) { btn.hidden = false; n.hidden = !L.length; n.textContent = L.length; n.className = 'nbadge' + (nb ? ' bad' : ''); btn.title = btn.ariaLabel = L.length ? 'Perlu perhatian: ' + L.length + ' hal' : 'Tidak ada yang perlu perhatian'; }
    if (!L.length) { el.className = 'perhatian ok'; el.innerHTML = '<span class="ph-ok" aria-hidden="true">✓</span><span>Tidak ada yang perlu perhatian untuk ' + bl + '.</span><button type="button" class="ph-x" data-ph="tutup" aria-label="Tutup" title="Tutup">✕</button>'; return; }
    var st = phBaca(), mode = st.sidik === phSidik(L) ? st.mode : 'buka';
    el.className = 'perhatian' + (L.length > 2 ? ' ringkas' : '') + (mode === 'kecil' ? ' kecil' : mode === 'tutup' ? ' tutup' : '');
    el.innerHTML = '<div class="ph-h"><button type="button" class="ph-judul" data-ph="kecil" aria-expanded="' + (mode !== 'kecil') + '"><b>Perlu perhatian</b><span class="ph-n' + (nb ? ' bad' : '') + '">' + L.length + '</span><span class="ph-sub">' + bl + '</span></button>' +
      '<span class="ph-ctl"><button type="button" class="ph-x" data-ph="kecil" aria-label="Perkecil" title="Perkecil"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 12h12"/><path class="v" d="M12 6v12"/></svg></button>' +
      '<button type="button" class="ph-x" data-ph="tutup" aria-label="Tutup notifikasi" title="Tutup (buka lagi lewat ikon lonceng)"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span></div><div class="ph-list">' +
      L.map(function (x) { return '<button type="button" class="ph-i ' + x.c + '"' + (x.act ? ' data-act="' + x.act + '"' : ' data-loncat="' + x.go + '"') + '><i aria-hidden="true"></i><span>' + x.t + '</span><em aria-hidden="true">→</em></button>'; }).join('') + '</div>' +
      (L.length > 2 ? '<button type="button" class="ph-more" data-phmore aria-expanded="false">Tampilkan semua (' + L.length + ')</button>' : '');
  }

  /* ---------- monthly chart ---------- */
  /* saat presentasi: tinggi grafik = tinggi isi panel analisis di sampingnya (semua dalam satuan CSS yang sama) */
  function tinggiChartPres(lebar) {
    var cs = $('capSide'), mc = $('monthChart'); if (!cs || !mc || !mc.clientWidth) return 320;
    var r = mc.getBoundingClientRect().width / mc.clientWidth || 1, kids = cs.children; if (!kids.length) return 320;
    var isi = (kids[kids.length - 1].getBoundingClientRect().bottom - cs.getBoundingClientRect().top) / r + 16;
    var kepala = (mc.getBoundingClientRect().top - mc.closest('.panel').getBoundingClientRect().top) / r + 16;
    return Math.max(260, Math.round(isi - kepala));
  }
  var koreksiTinggi = 0;
  function renderChart() {
    var months = K().months;
    if (!months.length) { $('monthChart').innerHTML = '<div class="empty">Tab Konman ' + S.tahun + ' belum ada.</div>'; return; }
    var vals = months.map(function (Bn) { return totalSkor(Bn); });
    var maxV = Math.ceil(Math.max.apply(null, [120].concat(vals.filter(function (v) { return v !== null; }))) / 20) * 20;
    var lebar = $('monthChart').clientWidth || 640;   // ikuti lebar wadah agar grafik tidak membesar ke bawah
    var W = Math.max(D.sempit() ? 260 : 560, Math.min(1500, Math.round(lebar))), H = koreksiTinggi ? koreksiTinggi : document.body.classList.contains('pres') ? tinggiChartPres(lebar) : window.innerWidth > 1000 && $('capSide') && $('capSide').offsetParent ? (function () { var cs = $('capSide'); cs.style.alignSelf = 'start'; var h = Math.max(180, Math.min(380, tinggiChartPres(lebar) - 16)); cs.style.alignSelf = ''; return h; })() : Math.max(230, Math.min(340, Math.round(W / 2.618))), L = 34, Rr = 8, T = 16, Bt = 26, iw = W - L - Rr, ih = H - T - Bt, step = iw / months.length, bw = Math.min(56, step * 0.56);
    function y(v) { return T + ih - (v / maxV) * ih; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Capaian kinerja per bulan">';
    for (var g = 0; g <= maxV; g += 20) s += '<line class="grid" x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(g) + '" y2="' + y(g) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (y(g) + 4) + '" text-anchor="end">' + g + '</text>';
    months.forEach(function (Bn, i) {
      var cx = L + step * i + step / 2, v = vals[i], x = cx - bw / 2, sel = Bn === B(), m = D.BULAN.indexOf(Bn) + 1;
      if (v === null) s += '<rect class="b-empty" x="' + x + '" y="' + y(maxV * 0.35) + '" width="' + bw + '" height="' + (T + ih - y(maxV * 0.35)) + '" rx="4"/>';
      else {
        var top = y(Math.max(v, 0));
        s += '<g data-m="' + m + '"><rect class="hit" x="' + (cx - step / 2) + '" y="' + T + '" width="' + step + '" height="' + ih + '"/>' +
          '<path class="b ' + status(v / 100).c + (sel ? ' sel' : '') + '" d="M' + x + ' ' + (T + ih) + 'V' + (top + 4) + 'q0 -4 4 -4h' + (bw - 8) + 'q4 0 4 4V' + (T + ih) + 'z"><title>' + D.cap(Bn) + ': ' + D.fmt(v, 2) + '</title></path>' +
          '<text class="bl num' + (sel ? ' on' : '') + (v === Math.max.apply(null, vals.filter(function (q) { return q !== null; })) && Math.abs(m - S.bulan) > 1 ? ' pen' : '') + '" x="' + cx + '" y="' + (top - 5) + '" text-anchor="middle">' + D.fmt(v, 2) + '</text></g>';
      }
      s += '<text class="ax" x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle"' + (sel ? ' font-weight="700" fill="var(--ink)"' : '') + '>' + (D.sempit() ? D.BLN3[m - 1].charAt(0) : D.BLN3[m - 1]) + '</text>';
    });
    s += '<line class="tgt" x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(100) + '" y2="' + y(100) + '"/>' + (D.sempit() ? '' : '<text class="tgt-l" x="' + (W - Rr) + '" y="' + (y(100) - 4) + '" text-anchor="end">Target 100</text>') + '</svg>';
    $('monthChart').innerHTML = s;
    if (!koreksiTinggi && !document.body.classList.contains('pres') && window.innerWidth > 1000 && $('capSide') && $('capSide').offsetParent) { var pc = $('monthChart').closest('.panel'), cs = $('capSide'); cs.style.alignSelf = 'start'; var selisih = cs.offsetHeight - pc.offsetHeight; cs.style.alignSelf = ''; if (Math.abs(selisih) > 4 && H + selisih >= 160) { koreksiTinggi = H + selisih; renderChart(); koreksiTinggi = 0; return; } }
    Array.prototype.forEach.call($('monthChart').querySelectorAll('g[data-m]'), function (gg) { gg.addEventListener('click', function () { setPeriode(S.tahun, +gg.getAttribute('data-m')); }); });
  }

  /* ---------- indikator (tanpa indikator gabungan) ---------- */
  function labelNo(it) {
    if (it.level === 0) return String(it.no || '');
    var m = String(it.namaAsli).match(/^([a-z])\./); return (it.parent && it.parent.no || '') + (m ? m[1] : '');
  }
  /* rincian Capaian Kinerja: dari mana angka total bulan ini terbentuk */
  function openCapaian() {
    var Bn = B(), bl = namaBulan(S.bulan);
    if (!konmanAda(Bn)) return openModal('<div class="modal-h"><div><div class="desc">Capaian kinerja</div><h3>' + bl + ' ' + S.tahun + '</h3></div><button class="btn" data-close>Tutup</button></div><div class="empty">Tidak ada data Konman untuk bulan ini.</div>');
    var tot = totalSkor(Bn), st = status(tot / 100), Bp = S.bulan > 1 ? D.BULAN[S.bulan - 2] : null;
    var it = K().items.filter(function (x) { return !x.isGroup && !x.pengurang; });
    var bobot = function (x) { return D.bobotFor ? D.bobotFor(x, Bn) : null; };
    var rows = it.map(function (x) {
      var v = D.hasData(x, Bn) ? D.capaianItem(x, Bn) : null, sk = x.skor[Bn], bw = bobot(x), vp = Bp && D.hasData(x, Bp) ? D.capaianItem(x, Bp) : null, s2 = status(v);
      var turun = v !== null && vp !== null && v < vp - 0.0005;
      return { x: x, v: v, sk: sk, bw: bw, st: s2, turun: turun, kurang: bw && sk !== null && sk !== undefined ? bw - sk : 0 };
    });
    var perlu = rows.filter(function (r) { return r.v !== null && (r.v < 1 || r.turun); });
    var kep = kepRows().map(function (r) { return { n: String(r['Aspek Kepatuhan']).trim(), v: kepVal(r, Bn) }; }).filter(function (r) { return r.v; });
    var cap12 = D.BULAN.map(function (Bx, i) { return i + 1 > S.bulan || !konmanAda(Bx) ? null : totalSkor(Bx); });
    var grafik = window.DashGrafik ? window.DashGrafik.batang(cap12, { sel: S.bulan, h: 200, fmt: function (v) { return D.fmt(v, 2); }, label: 'Capaian kinerja per bulan' }) : '';
    openModal('<div class="modal-h"><div><div class="desc">Capaian kinerja · ' + bl + ' ' + S.tahun + '</div><h3>' + D.fmt(tot, 2) + '% <span class="pill ' + st.c + '">' + st.t + '</span></h3></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="sub-h">Tren 12 bulan</div>' + grafik +
      (perlu.length ? '<div class="sub-h">Perlu perhatian bulan ini</div><ul class="cap-perlu">' + perlu.map(function (r) {
        return '<li class="' + r.st.c + '"><b>' + esc(labelNo(r.x)) + '. ' + esc(r.x.pendek) + '</b><span>' + D.fmt(r.v * 100, 0) + '%' + (r.v < 1 ? ' · di bawah target' : '') + (r.turun ? ' · turun dari ' + namaBulan(S.bulan - 1) : '') + '</span></li>';
      }).join('') + '</ul>' : '<div class="note">Semua indikator mencapai target dan tidak ada yang turun dari bulan lalu.</div>') +
      (function () { var G = {}; it.forEach(function (x) { var c = D.capaianItem(x, Bn); if (c === null || c === undefined) return; var k = (x.pic || 'Lainnya').split(/[,/&]/)[0].trim() || 'Lainnya'; (G[k] = G[k] || { n: 0, s: 0, b: 0 }); G[k].n++; G[k].s += Math.min(c, 1.1); if (c < 0.9999) G[k].b++; });
        var ks = Object.keys(G).sort(function (a, b) { return G[a].s / G[a].n - G[b].s / G[b].n; }); if (ks.length < 2) return '';
        return '<div class="sub-h">Per bidang (PIC)</div><div class="bid-g">' + ks.map(function (k) { var g = G[k], r = g.s / g.n; return '<div class="bid-i"><b>' + esc(k) + '</b><span class="num ' + status(r).c + '">' + D.fmt(r * 100, 0) + '%</span><small>' + g.n + ' indikator' + (g.b ? ' · ' + g.b + ' di bawah 100%' : '') + '</small></div>'; }).join('') + '</div>'; })() +
      '<div class="sub-h">Cara angka ' + D.fmt(tot, 2) + '% terbentuk</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Indikator</th><th class="r">Target</th><th class="r">Realisasi</th><th class="r">Capaian</th><th class="r">Bobot</th><th class="r">Skor</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr class="klik" data-ind="' + r.x.baris + '" tabindex="0"><td><b>' + esc(labelNo(r.x)) + '</b> ' + esc(r.x.pendek) + '</td><td class="r">' + esc((r.x.target[Bn] || {}).d || '–') + '</td><td class="r">' + esc((r.x.real[Bn] || {}).d || '–') + '</td>' +
          '<td class="r ' + r.st.c + '"><b>' + (r.v === null ? '–' : D.fmt(r.v * 100, 0) + '%') + '</b></td><td class="r">' + (r.bw ? D.fmt(r.bw, 2) : '–') + '</td><td class="r"><b>' + (r.sk === null || r.sk === undefined ? '–' : D.fmt(r.sk, 2)) + '</b></td></tr>';
      }).join('') +
      (kep.length ? kep.map(function (k) { return '<tr><td colspan="5">Pengurang kepatuhan: ' + esc(k.n) + '</td><td class="r bad"><b>−' + D.fmt(Math.abs(k.v), 2) + '</b></td></tr>'; }).join('') : '') +
      '<tr class="tot"><td colspan="5"><b>Total capaian kinerja</b></td><td class="r"><b>' + D.fmt(tot, 2) + '</b></td></tr></tbody></table></div>' +
      '<div class="ig-aksi"><button type="button" class="btn primary" data-buka-kinerja>Buka tab Kinerja Unit →</button></div>', 'capaian');
  }
  function renderInd() {
    var Bn = B();
    if (!konmanAda(Bn)) { $('indList').innerHTML = '<div class="empty">Tidak ada data Konman untuk ' + namaBulan(S.bulan) + ' ' + S.tahun + '.</div>'; return; }
    var h = '';
    K().items.forEach(function (it) {
      if (it.isGroup || it.pengurang) return;
      var v = D.hasData(it, Bn) ? D.capaianItem(it, Bn) : null, st = status(v), w = v === null ? 0 : Math.min(v, 1.2) / 1.2 * 100;
      h += '<button type="button" class="ind-row" data-ind="' + it.baris + '"><div style="min-width:0"><div class="ind-name"><span class="n">' + esc(labelNo(it)) + '</span><span class="t" title="' + esc(it.nama) + '">' + esc(it.pendek) + '</span></div>' +
        '<div class="ind-bar"><i style="width:' + w + '%;background:' + cv(st.c) + '"></i><b style="left:' + (100 / 1.2) + '%"></b></div></div>' +
        '<div class="ind-pct num ' + st.c + '">' + (v === null ? '–' : D.fmt(v * 100, 0) + '%') + '</div></button>';
    });
    $('indList').innerHTML = h || '<div class="empty">Data Konman belum terbaca.</div>';
  }
  function openInd(baris) {
    var it = K().items.filter(function (x) { return String(x.baris) === String(baris); })[0]; if (!it) return;
    var rowsH = K().months.map(function (Bn) {
      var has = D.hasData(it, Bn), v = has ? D.capaianItem(it, Bn) : null, st = status(v);
      return '<tr' + (Bn === B() ? ' class="cur"' : '') + '><td>' + D.cap(Bn) + '</td><td class="r">' + esc(it.target[Bn].d) + '</td><td class="r">' + esc(has ? it.real[Bn].d : '') + '</td>' +
        '<td class="r ' + st.c + '"><b>' + (has ? D.pct(v, 0) : '–') + '</b></td><td class="r">' + (has && it.skor[Bn] !== null ? D.fmt(it.skor[Bn], 2) : '–') + '</td><td class="ket">' + esc(it.ket[Bn] || '') + '</td></tr>';
    }).join('');
    openModal('<div class="modal-h"><div><div class="desc">Indikator Konman ' + S.tahun + (it.parent ? ' · bagian dari ' + esc(it.parent.pendek) : '') + '</div><h3>' + esc(it.nama) + '</h3></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="meta"><div><span>PIC</span>' + esc(it.pic || '–') + '</div><div><span>Satuan</span>' + esc(it.satuan || '–') + '</div><div><span>Bobot Smt I / II</span>' + esc(it.bobot1 || '–') + ' / ' + esc(it.bobot2 || '–') + '</div><div><span>Target Smt I / II</span>' + esc(it.target1 || '–') + ' / ' + esc(it.target2 || '–') + '</div></div>' +
      (it.formula ? '<div class="meta"><div style="grid-column:1/-1"><span>Formula</span>' + esc(it.formula) + '</div></div>' : '') +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Bulan</th><th class="r">Target</th><th class="r">Realisasi</th><th class="r">Pencapaian</th><th class="r">Skor</th><th>Keterangan</th></tr></thead><tbody>' + rowsH + '</tbody></table></div>' +
      '<div class="note">Ubah realisasi/keterangan di ' + sheetLink('Google Sheets', 'Konman ' + S.tahun) + '.</div>');
  }

  /* ---------- kepatuhan ---------- */
  function renderKep() {
    var Bn = B(), aspek = kepRows().map(function (x) { return { nama: String(x['Aspek Kepatuhan']).trim(), maks: D.num(x['Maks Pengurang']), row: x }; });
    var tot = 0, isi = 0;
    // matriks kepatuhan: baris = aspek, kolom = Jan–Des; sel hijau = patuh, merah = ada pengurang (nilainya tertulis), abu = belum diisi
    aspek.forEach(function (a) { var n = kepVal(a.row, Bn); if (n !== null) { tot += Math.abs(n); isi++; } });
    var h = !aspek.length ? '' : '<div class="kepm" role="table" aria-label="Kepatuhan per aspek per bulan ' + S.tahun + '">' +
      '<div class="kepm-r kepm-h" role="row"><span role="columnheader">Aspek</span>' + D.BLN3.map(function (x, i) { return '<b role="columnheader"' + (i + 1 === S.bulan ? ' class="on"' : '') + '>' + x.charAt(0) + '</b>'; }).join('') + '<span role="columnheader" class="mx">Maks</span></div>' +
      aspek.map(function (a) {
        var n = kepVal(a.row, Bn), stA = n === null ? 'idle' : n === 0 ? 'good' : 'bad';
        return '<div class="kepm-r" role="row" title="' + esc(a.row['Keterangan'] || '') + '"><span role="rowheader" class="kepm-n"><i class="' + stA + '"></i>' + esc(a.nama) + '</span>' +
          D.BULAN.map(function (Bx, i) {
            var v = kepVal(a.row, Bx), c = v === null ? (i + 1 > S.bulan ? 'fut' : 'idle') : v === 0 ? 'good' : 'bad';
            return '<b role="cell" class="' + c + (i + 1 === S.bulan ? ' on' : '') + '" title="' + D.cap(Bx) + ': ' + (v === null ? 'belum diisi' : v === 0 ? 'patuh' : 'pengurang −' + D.fmt(Math.abs(v), 2)) + '">' + (v ? '−' + String(+Math.abs(v).toFixed(2)).replace('.', ',') : (v === 0 ? '✓' : '')) + '</b>';
          }).join('') + '<span role="cell" class="mx">' + (a.maks || '–') + '</span></div>';
      }).join('') + '</div>' +
      '<div class="kepm-leg"><span><i class="good"></i>Patuh</span><span><i class="bad"></i>Ada pengurang (nilai)</span><span><i class="idle"></i>Belum diisi</span></div>';
    $('kepList').innerHTML = h || '<div class="empty">Belum ada aspek kepatuhan untuk tahun ' + S.tahun + '.</div>';
    $('kepNote').innerHTML = isi ? 'Total pengurang ' + namaBulan(S.bulan) + ': <b>' + D.fmt(tot, 2) + '</b> (sudah dikurangkan dari Capaian Kinerja).' : 'Nilai kepatuhan ' + namaBulan(S.bulan) + ' belum diisi. Isi di ' + sheetLink('Google Sheets', 'Kepatuhan') + ' (0 = patuh).';
  }

  /* ---------- perbaikan berkelanjutan (dulu: tindak lanjut evaluasi) ---------- */
  /* Status asli 5 pilihan -> 4 kelompok. OFI = masukan membangun/pujian/netral (tidak perlu tindakan).
     Tingkat penyelesaian dihitung dari masukan yang perlu tindakan saja (selain OFI). */
  var TL_GRUP = { 'SELESAI': 'Selesai', 'SUDAH DILAPORKAN': 'Selesai', 'OFI': 'OFI', 'PROSES TINDAK LANJUT': 'Proses', 'BERJALAN': 'Proses' };
  var TL_KLS = { 'Selesai': 'good', 'Proses': 'warn', 'Belum Dimulai': 'bad', 'OFI': 'idle' };
  function uniq(a) { var o = {}, r = []; a.forEach(function (x) { if (!o[x]) { o[x] = 1; r.push(x); } }); return r; }
  function tlRows() { return D.rows(S.data.tindaklanjut).filter(function (r) { return String(r['Komentar'] || '').trim(); }); }
  function tlAsli(r) { return String(r['Status'] || '').trim() || 'Belum Dimulai'; }
  function tlStatus(r) { return TL_GRUP[tlAsli(r).toUpperCase()] || 'Belum Dimulai'; }
  function renderTL() {
    var R = tlRows(), c = { 'Selesai': 0, 'Proses': 0, 'Belum Dimulai': 0, 'OFI': 0 }, pic = {};
    R.forEach(function (r) {
      var g = tlStatus(r), k = String(r['PIC'] || '').trim() || '(tanpa PIC)'; c[g]++;
      if (!pic[k]) pic[k] = { 'Selesai': 0, 'Proses': 0, 'Belum Dimulai': 0, 'OFI': 0, n: 0 };
      pic[k][g]++; pic[k].n++;
    });
    var n = R.length;
    $('tlDesc').textContent = n + ' komentar & temuan (semua periode)';
    if (!n) { $('tlBody').innerHTML = '<div class="empty">Belum ada komentar atau temuan. Tempel data di ' + sheetLink('Google Sheets', 'Perbaikan Berkelanjutan') + '.</div>'; return; }
    var seg = [['Selesai', 'good', 'Selesai + Sudah Dilaporkan'], ['Proses', 'warn', 'Proses Tindak Lanjut'], ['Belum Dimulai', 'bad', 'Belum Dimulai'], ['OFI', 'idle', 'OFI (tidak perlu tindakan)']];
    var perlu = n - c['OFI'];
    // per PIC: hanya yang punya masukan perlu tindakan; 5 teratas + gabungan sisanya. Batang = komposisi status milik PIC itu sendiri (100%)
    var tind = function (x) { return x.n - x['OFI']; };
    var urutPic = Object.keys(pic).filter(function (k) { return tind(pic[k]) > 0; }).sort(function (a, b) { return tind(pic[b]) - tind(pic[a]) || a.localeCompare(b); });
    var TOP = 5, tampil = urutPic.slice(0, urutPic.length > TOP + 1 ? TOP : TOP + 1), sisa = urutPic.slice(tampil.length);
    var baris = tampil.map(function (k) { return [k, pic[k]]; });
    if (sisa.length) { var g = { 'Selesai': 0, 'Proses': 0, 'Belum Dimulai': 0, 'OFI': 0, n: 0 }; sisa.forEach(function (k) { ['Selesai', 'Proses', 'Belum Dimulai', 'OFI', 'n'].forEach(function (f) { g[f] += pic[k][f]; }); }); baris.push([sisa.length + ' PIC lainnya', g, sisa.join(', ')]); }
    var bars = baris.map(function (b) {
      var k = b[0], x = b[1], t = tind(x), pc = t ? Math.round(x['Selesai'] / t * 100) : 0;
      return '<div class="tl-pic" title="' + esc((b[2] ? b[2] + ' · ' : '') + seg.slice(0, 3).map(function (s) { return s[0] + ' ' + x[s[0]]; }).join(', ')) + '"><span class="tl-pn">' + esc(k) + '</span><span class="t">' +
        seg.slice(0, 3).map(function (s) { return x[s[0]] ? '<i style="width:' + (x[s[0]] / t * 100) + '%;background:var(--' + s[1] + ')"></i>' : ''; }).join('') + '</span><span class="num"><b>' + D.fmt(t, 0) + '</b> <small>· ' + pc + '% tuntas</small></span></div>';
    }).join('');
    var nolPic = Object.keys(pic).length - urutPic.length;
    $('tlBody').innerHTML = '<div class="tl-top">' + donut(seg.slice(0, 3).map(function (s) { return { n: c[s[0]], c: s[1], t: s[0] }; }), perlu ? D.fmt(c['Selesai'] / perlu * 100, 0) + '%' : '–', 'tuntas') +
      '<div class="tl-sum">' + seg.map(function (s) { return '<div><b class="num ' + s[1] + '">' + c[s[0]] + '</b><span>' + s[2] + '</span></div>'; }).join('') + '</div></div>' +
      (function () { var sb = {}; R.forEach(function (r) { var k = String(r['Sumber'] || '').trim() || 'Lainnya'; sb[k] = (sb[k] || 0) + 1; }); var ks = Object.keys(sb).sort(function (a, b) { return sb[b] - sb[a]; }); return ks.length > 1 ? '<div class="tl-sumber"><span class="desc">Sumber:</span>' + ks.map(function (k) { return '<span class="tl-sb"><b class="num">' + sb[k] + '</b> ' + esc(k) + '</span>'; }).join('') + '</div>' : ''; })() +
      '<div class="sub-h">Per PIC · masukan yang perlu tindakan</div><div class="bars tl-bars">' + bars + '</div>' +
      '<div class="legend"><span><i style="background:var(--good)"></i>Selesai</span><span><i style="background:var(--warn)"></i>Proses</span><span><i style="background:var(--bad)"></i>Belum dimulai</span></div>' +
      '<div class="note">Persen tuntas = (Selesai + Sudah Dilaporkan) ÷ ' + D.fmt(perlu, 0) + ' masukan yang perlu tindakan (selain OFI). Batang tiap PIC menunjukkan komposisi status masukannya sendiri.' + (nolPic ? ' ' + nolPic + ' PIC lain hanya menerima OFI sehingga tidak ditampilkan.' : '') + '</div>' +
      '<button class="btn" style="align-self:flex-start" data-act="tl">Lihat daftar lengkap →</button>';
  }
  function openTL() {
    var R = tlRows();
    openModal('<div class="modal-h"><div><h3>Perbaikan Berkelanjutan</h3><div class="desc">' + R.length + ' komentar & temuan · ' + (admin() ? 'ubah status lewat Input Data → Perbaikan Berkelanjutan, atau langsung di Google Sheets' : 'status diperbarui oleh admin') + '</div></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="tools"><input class="inp" id="tlQ" type="search" placeholder="Cari komentar, pelatihan, PIC…" aria-label="Cari"><select class="inp" id="tlF" aria-label="Saring status" style="max-width:200px"><option value="">Semua status</option><option value="perlu">Perlu tindakan (selain OFI)</option><option>Belum Dimulai</option><option>Proses</option><option>Selesai</option><option>OFI</option></select>' +
      '<select class="inp" id="tlP" aria-label="Saring PIC" style="max-width:180px"><option value="">Semua PIC</option>' + uniq(R.map(function (r) { return String(r['PIC'] || '').trim(); }).filter(Boolean)).sort().map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select>' +
      '<select class="inp" id="tlS" aria-label="Saring sumber" style="max-width:180px"><option value="">Semua sumber</option>' + uniq(R.map(function (r) { return String(r['Sumber'] || '').trim(); }).filter(Boolean)).sort().map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select></div>' +
      '<div class="tbl-wrap scroll"><table class="tbl"><thead><tr><th>Pelatihan</th><th>Komentar</th><th>Kategori</th><th>Sumber</th><th>PIC</th><th>Status</th><th>Keterangan</th></tr></thead><tbody id="tlT"></tbody></table></div><div class="note" id="tlN"></div>');
    function fill() {
      var q = $('tlQ').value.toLowerCase(), f = $('tlF').value, fp = $('tlP').value, fs = $('tlS').value;
      var L = R.filter(function (r) { return (!f || (f === 'perlu' ? tlStatus(r) !== 'OFI' : tlStatus(r) === f)) && (!fp || String(r['PIC'] || '').trim() === fp) && (!fs || String(r['Sumber'] || '').trim() === fs) && (!q || [r['Judul Diklat'], r['Komentar'], r['PIC'], r['Kategori Komentar'], (arti(r['Kategori Komentar']) || {}).tanya, r['Sumber']].join(' ').toLowerCase().indexOf(q) >= 0); });
      var MAKS = 300, semua = L.length; L = L.slice(0, MAKS);
      $('tlT').innerHTML = L.map(function (r) {
        return '<tr><td>' + esc(r['Judul Diklat']) + (r['Angkatan'] ? '<div class="tl-m">Angkatan ' + esc(r['Angkatan']) + '</div>' : '') + '</td><td>' + esc(r['Komentar']) + '</td><td>' + (arti(r['Kategori Komentar']) ? butirHtml(r['Kategori Komentar']) : esc(r['Kategori Komentar'])) + '</td><td>' + esc(r['Sumber']) + '</td><td>' + esc(r['PIC']) +
          '</td><td><span class="pill ' + TL_KLS[tlStatus(r)] + '">' + esc(tlAsli(r)) + '</span></td><td class="ket">' + esc(String(r['Keterangan'] || '')) + '</td></tr>';
      }).join('') || '<tr><td colspan="7" class="desc">Tidak ada yang cocok.</td></tr>';
      $('tlN').textContent = (semua > MAKS ? 'Menampilkan ' + MAKS + ' pertama dari ' + semua + ' yang cocok' : semua + ' yang cocok') + ' · total ' + R.length + ' baris. Pakai pencarian atau saringan untuk mempersempit.';
    }
    var tunda; $('tlQ').addEventListener('input', function () { clearTimeout(tunda); tunda = setTimeout(fill, 150); });
    ['tlF', 'tlP', 'tlS'].forEach(function (id) { $(id).addEventListener('change', fill); }); fill();
  }

  /* ---------- maturity (sheet SMG) ---------- */
  /* Tempat bar ringkasan maturity; dibuat sendiri bila halaman yang tersimpan di browser masih versi lama */
  function wadahMl() {
    var el = $('mlSum'); if (el) return el;
    var g = $('mlGauge'); if (g) g.remove();
    el = document.createElement('div'); el.className = 'ml-sum'; el.id = 'mlSum';
    var seg = document.querySelector('[data-ml]'), row = seg && seg.closest('.panel-h');
    if (row) row.parentNode.insertBefore(el, row); else $('mlList').parentNode.insertBefore(el, $('mlList'));
    return el;
  }
  function renderMl() {
    var M = (S.data.maturity || []).map(function (r) { return { no: String(r[0]), ke: r[1], sa: D.num(r[2]), ver: D.num(r[3]) }; });
    if (!M.length) { $('mlList').innerHTML = '<div class="empty">Data MLI Probis belum terbaca.</div>'; wadahMl().innerHTML = ''; return; }
    var it = find(/Pengelolaan Proses Bisnis/i), Bn = B(), tgt = null;
    if (it) { tgt = konmanAda(Bn) ? D.num(it.target[Bn].v) : null; if (tgt === null) tgt = D.num(S.bulan <= 6 ? it.target1 : it.target2); }
    var vals = M.map(function (x) { return S.mlMode === 'ver' ? (x.ver !== null ? x.ver : x.sa) : x.sa; });
    var avg = vals.reduce(function (a, b) { return a + (b || 0); }, 0) / vals.length;
    var capai = tgt === null ? null : avg >= tgt, warna = capai === false ? 'bad' : 'good';
    wadahMl().innerHTML = '<div class="ml-sum-h"><div><b class="ml-avg num">' + D.fmt(avg, 2) + '</b><span class="ml-dari">rata-rata dari 5 · ' + (S.mlMode === 'ver' ? 'verifikasi' : 'self assessment') + '</span></div>' +
      (tgt !== null ? '<span class="pill ' + warna + '">Target ' + D.fmt(tgt, 2) + ' · ' + (capai ? 'Tercapai' : 'Di bawah target') + '</span>' : '<span class="pill idle">Target Konman belum ada</span>') + '</div>' +
      '<div class="ml-big" role="img" aria-label="Rata-rata maturity ' + D.fmt(avg, 2) + ' dari 5' + (tgt !== null ? ', target ' + D.fmt(tgt, 2) : '') + '"><i style="width:' + Math.min(100, avg / 5 * 100) + '%;background:var(--' + warna + ')"></i>' +
      (tgt !== null ? '<b style="left:' + (tgt / 5 * 100) + '%" title="Target ' + D.fmt(tgt, 2) + '"></b>' : '') + '</div>' +
      '<div class="ml-scale" aria-hidden="true">' + [0, 1, 2, 3, 4, 5].map(function (n) { return '<span style="left:' + (n * 20) + '%">' + n + '</span>'; }).join('') + '</div>';
    $('mlInfo').textContent = (tgt !== null ? 'Target ' + D.fmt(tgt, 2) + ' (Konman)' : 'Target Konman belum ada') + ' · ' + M.length + ' key element';
    var kl = ['Semua'];
    M.forEach(function (x) { var k = KLAUSUL[x.no.charAt(0)]; if (k && kl.indexOf(k) < 0) kl.push(k); });
    $('mlChips').innerHTML = kl.map(function (k) { return '<button type="button" class="chip" data-kl="' + esc(k) + '" aria-pressed="' + (k === S.mlKlausul) + '">' + esc(k) + '</button>'; }).join('');
    $('mlList').innerHTML = M.map(function (x, i) { x.v = vals[i]; return x; }).filter(function (x) { return S.mlKlausul === 'Semua' || KLAUSUL[x.no.charAt(0)] === S.mlKlausul; }).map(function (x) {
      var under = x.v !== null && tgt !== null && x.v < tgt;
      return '<div class="ml-row" title="' + esc(x.ke) + ' — level ' + D.fmt(x.v, 2) + '"><div class="k"><em>' + esc(x.no) + '</em>' + esc(x.ke) + '</div>' +
        '<div class="ml-bar"><i class="' + (under ? 'under' : '') + '" style="width:' + ((x.v || 0) / 5 * 100) + '%"></i>' + (tgt !== null ? '<b style="left:' + (tgt / 5 * 100) + '%"></b>' : '') + '</div><div class="s">' + D.fmt(x.v, 1) + '</div></div>';
    }).join('');
  }

  /* ---------- peta risiko (mengikuti file Profil Risiko) ---------- */
  var KEM = { E: 'Sangat Besar', D: 'Besar', C: 'Sedang', B: 'Kecil', A: 'Sangat Kecil' };
  var DAM = ['Tidak Signifikan', 'Minor', 'Medium', 'Signifikan', 'Sangat Signifikan'];
  var MATRIKS = {   // level per kotak, sesuai warna di sheet "4. Peta Risiko"
    E: ['Moderat', 'Moderat', 'Tinggi', 'Sangat Tinggi', 'Ekstrem'],
    D: ['Rendah', 'Moderat', 'Tinggi', 'Sangat Tinggi', 'Ekstrem'],
    C: ['Rendah', 'Moderat', 'Tinggi', 'Tinggi', 'Sangat Tinggi'],
    B: ['Rendah', 'Rendah', 'Moderat', 'Tinggi', 'Sangat Tinggi'],
    A: ['Rendah', 'Rendah', 'Moderat', 'Tinggi', 'Tinggi']
  };
  var LV = { 'Rendah': 2, 'Moderat': 1, 'Tinggi': 3, 'Sangat Tinggi': 4, 'Ekstrem': 5 };
  function parseLabel(s) { var m = String(s || '').match(/^(.*?)\s*\(([A-E])([1-5])\)/); return m ? { level: m[1].trim(), k: m[2], d: +m[3] } : null; }
  function renderRisk() {
    var R = (S.data.risiko && S.data.risiko.rows) ? D.rows(S.data.risiko.rows) : [];
    var col = { inheren: 'Inheren', residual: 'Residual', target: 'Target' }[S.riskView];
    Array.prototype.forEach.call(document.querySelectorAll('[data-rv]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-rv') === S.riskView); });
    var list = R.map(function (r) { return { no: String(r['No']), id: r['ID Risk'], des: r['Deskripsi Risiko'], p: parseLabel(r[col]) }; });
    var g = '<div class="rk-map" role="group" aria-label="Peta risiko ' + col + '">';
    ['E', 'D', 'C', 'B', 'A'].forEach(function (k) {
      g += '<div class="ry">' + KEM[k] + ' (' + k + ')</div>';
      for (var d = 1; d <= 5; d++) {
        var lv = MATRIKS[k][d - 1], here = list.filter(function (x) { return x.p && x.p.k === k && x.p.d === d; });
        var kd = k + d, adaOn = here.some(function (x) { return x.no === S.riskOn; });
        if (here.length > 4) { g += '<div class="c" data-l="' + LV[lv] + '" title="' + kd + ' · ' + lv + '"><button type="button" class="fr-many' + (S.riskSel === kd || adaOn ? ' on' : '') + '" data-rksel="' + kd + '" title="' + esc(here.map(function (x) { return x.no; }).join(', ')) + '"><b>' + here.length + '</b>risiko</button></div>'; continue; }
        g += '<div class="c" data-l="' + LV[lv] + '" title="' + k + d + ' · ' + lv + '">' +
          here.map(function (x) { return '<button type="button" class="rdot' + (S.riskOn === x.no ? ' on' : '') + '" data-r="' + esc(x.no) + '" title="' + esc(x.no + '. ' + x.des) + '">' + esc(x.no) + '</button>'; }).join('') + '</div>';
      }
    });
    g += '<div></div>';
    for (var d = 1; d <= 5; d++) g += '<div class="rx">' + d + '<br>' + DAM[d - 1] + '</div>';
    g += '</div><div class="rk-ax"><span>↑ Kemungkinan</span><span>Dampak →</span></div>';
    var urut = ['Rendah', 'Moderat', 'Tinggi', 'Sangat Tinggi', 'Ekstrem'], cnt = {};
    list.forEach(function (x) { if (x.p) cnt[x.p.level] = (cnt[x.p.level] || 0) + 1; });
    var ringkas = '<div class="rk-sum"><div class="rk-total"><b class="num">' + list.length + '</b><span>risiko</span></div><div class="rk-chips">' +
      urut.map(function (l) { return '<span' + (cnt[l] ? '' : ' class="nol"') + '><i style="background:var(--risk-' + LV[l] + ')"></i>' + l + ' <b class="num">' + (cnt[l] || 0) + '</b></span>'; }).join('') + '</div></div>';
    var lsel = S.riskSel ? list.filter(function (x) { return x.p && x.p.k + x.p.d === S.riskSel; }) : list;
    var daftar = '<div class="rk-list"><div class="rk-lh"><span>Daftar risiko · ' + col + (S.riskSel ? ' · sel ' + S.riskSel + ' <a href="#" data-rksel="">tampilkan semua</a>' : '') + '</span><span>' + lsel.length + '</span></div><div class="rk-rows" id="rkRows">' + (lsel.length ?
      lsel.map(function (x) {
        return '<button type="button" class="rk-row' + (S.riskOn === x.no ? ' on' : '') + '" data-r="' + esc(x.no) + '" title="' + esc(x.id) + '"><span class="num">' + esc(x.no) + '</span><span>' + esc(x.des) + '</span>' +
          (x.p ? '<span class="lv" style="background:var(--risk-' + LV[x.p.level] + ')">' + esc(x.p.level) + ' (' + x.p.k + x.p.d + ')</span>' : '<span class="lv">–</span>') + '</button>';
      }).join('') : '<div class="empty" style="border:0">File Profil Risiko belum terbaca.</div>') + '</div></div>';
    $('riskBody').innerHTML = '<div class="rk-l">' + g + ringkas + '</div>' + daftar;
    var on = S.riskOn && $('rkRows') && $('rkRows').querySelector('.rk-row.on');
    if (on) { var box = $('rkRows'); if (on.offsetTop < box.scrollTop || on.offsetTop > box.scrollTop + box.clientHeight - 30) box.scrollTop = on.offsetTop - 40; }
  }

  /* ---------- Key Risk Indicator (Profil Risiko tab 10) ---------- */
  var BLN_KRI = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function kriRows() { return (S.data.kri && S.data.kri.rows) || []; }
  /* Maks: hijau >= batas atas, kuning >= batas bawah, merah di bawahnya. Min: kebalikannya. */
  function kriStatus(k, v) {
    if (v === null || v === undefined || v === '' || k.bb === null || k.ba === null || k.bb === '' || k.ba === '') return null;
    if (k.pol === 'Min') return v <= k.bb ? 'good' : v <= k.ba ? 'warn' : 'bad';
    return v >= k.ba ? 'good' : v >= k.bb ? 'warn' : 'bad';
  }
  function kriFmt(k, v) {
    if (v === null || v === undefined || v === '') return '–';
    return k.pct ? D.fmt(v * 100, Math.abs(v * 100 - Math.round(v * 100)) > 0.05 ? 1 : 0) + '%' : D.fmt(v, Math.abs(v - Math.round(v)) > 0.001 ? 2 : 0);
  }
  /* realisasi terakhir s.d. bulan terpilih (tahun KRI = tahun berjalan file) */
  function kriAkhir(k) { for (var m = S.bulan - 1; m >= 0; m--) { var v = k.bulan[m]; if (v !== null && v !== undefined && v !== '') return { m: m, v: v, st: kriStatus(k, v) }; } return null; }
  var KRI_TEKS = { good: 'Hijau', warn: 'Kuning', bad: 'Merah' };
  /* rincian satu KRI: target, nilai & status tiap bulan */
  function modalKri(no) {
    var k = kriRows().filter(function (x) { return String(x.no) === String(no); })[0]; if (!k) return;
    var a = kriAkhir(k), st = a && a.st;
    var bar = k.bulan.map(function (v, i) {
      var s2 = kriStatus(k, v), ada = !(v === null || v === undefined || v === '');
      return '<tr' + (i + 1 > S.bulan ? ' class="nanti"' : '') + '><td>' + BLN_KRI[i] + '</td><td class="r num">' + (ada ? esc(kriFmt(k, v)) : '–') + '</td><td>' + (s2 ? '<span class="pill ' + s2 + '">' + KRI_TEKS[s2] + '</span>' : '<span class="desc">' + (ada ? '–' : 'belum diisi') + '</span>') + '</td></tr>';
    }).join('');
    openModal('<div class="modal-h"><div><div class="desc">Key Risk Indicator · ' + esc(k.no + '. ' + (k.peristiwa || '')) + '</div><h3>' + esc(k.kri) + '</h3></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="kv-g"><div><span>Target</span><b>' + (k.target === null || k.target === '' ? '–' : (k.pol === 'Min' ? '≤ ' : '≥ ') + esc(kriFmt(k, k.pol === 'Min' ? k.bb : k.ba))) + '</b><small>' + (k.pol === 'Min' ? 'makin rendah makin baik' : 'makin tinggi makin baik') + '</small></div>' +
      '<div><span>Batas hijau / kuning</span><b>' + esc(kriFmt(k, k.ba)) + ' / ' + esc(kriFmt(k, k.bb)) + '</b></div>' +
      '<div><span>Terakhir</span><b>' + (a ? esc(kriFmt(k, a.v)) + ' · ' + BLN_KRI[a.m] : '–') + '</b>' + (st ? '<small><span class="pill ' + st + '">' + KRI_TEKS[st] + '</span></small>' : '') + '</div>' +
      '<div><span>PIC</span><b>' + esc(String(k.pic || '–').replace(/\s*\(R\)$/, '')) + '</b></div></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Bulan</th><th class="r">Realisasi</th><th>Status</th></tr></thead><tbody>' + bar + '</tbody></table></div>', 'kri');
  }
  function renderKri() {
    var el = $('kriBody'); if (!el) return;
    var R = kriRows();
    Array.prototype.forEach.call(document.querySelectorAll('[data-kv]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-kv') === (S.kriView || 'semua')); });
    if (!R.length) { el.innerHTML = '<div class="empty">Tab 10. Pemantauan KRI belum terbaca dari file Profil Risiko' + (S.data.kri === null ? '' : '') + '.</div>'; return; }
    var cnt = { good: 0, warn: 0, bad: 0, nol: 0 };
    var L = R.map(function (k) { var a = kriAkhir(k); cnt[a && a.st ? a.st : 'nol']++; return { k: k, a: a }; });
    $('kriDesc').textContent = R.length + ' KRI · status realisasi terakhir s.d. ' + namaBulan(S.bulan) + ' · Profil Risiko tab ' + (S.data.kri.tab || '10');
    var tampil = S.kriView === 'perhatian' ? L.filter(function (x) { return x.a && (x.a.st === 'bad' || x.a.st === 'warn'); }) : L;
    var sum = '<div class="kri-sum">' + [['good', 'Hijau'], ['warn', 'Kuning'], ['bad', 'Merah'], ['nol', 'Belum diukur']].map(function (x) {
      return '<div><b class="num ' + (x[0] === 'nol' ? 'idle' : x[0]) + '">' + cnt[x[0]] + '</b><span>' + x[1] + '</span></div>'; }).join('') + '</div>';
    var head = '<tr><th>KRI</th><th>Target</th>' + BLN_KRI.map(function (b, i) { return '<th class="c' + (i + 1 > S.bulan ? ' nanti' : '') + '">' + b + '</th>'; }).join('') + '<th class="r">Terakhir</th><th>Status</th><th>PIC</th></tr>';
    var body = tampil.map(function (x) {
      var k = x.k, st = x.a && x.a.st;
      return '<tr class="klik" tabindex="0" data-kri="' + esc(k.no) + '" title="Klik untuk rincian"><td><b>' + esc(k.kri) + '</b><div class="tl-m">' + esc(k.no + '. ' + k.peristiwa) + (k.jenis === 'Peluang' ? ' · <span class="pill good">Peluang</span>' : '') + '</div></td>' +
        '<td class="kri-t">' + (k.target === null || k.target === '' ? '–' : (k.pol === 'Min' ? '≤ ' : '≥ ') + kriFmt(k, k.pol === 'Min' ? k.bb : k.ba)) + '<div class="tl-m">' + esc(k.pol === 'Min' ? 'makin rendah makin baik' : 'makin tinggi makin baik') + '</div></td>' +
        k.bulan.map(function (v, i) { var s2 = kriStatus(k, v); return '<td class="c' + (i + 1 > S.bulan ? ' nanti' : '') + '">' + (v === null || v === '' ? '<i class="kd"></i>' : '<i class="kd ' + (s2 || 'idle') + '" title="' + esc(BLN_KRI[i] + ': ' + kriFmt(k, v) + (s2 ? ' · ' + KRI_TEKS[s2] : '')) + '"></i>') + '</td>'; }).join('') +
        '<td class="r num"><b>' + (x.a ? kriFmt(k, x.a.v) : '–') + '</b>' + (x.a ? '<div class="tl-m">' + BLN_KRI[x.a.m] + '</div>' : '') + '</td>' +
        '<td>' + (st ? '<span class="pill ' + st + '">' + KRI_TEKS[st] + '</span>' : '<span class="pill idle">Belum diukur</span>') + '</td><td class="tl-m">' + esc(String(k.pic || '').replace(/\s*\(R\)$/, '')) + '</td></tr>';
    }).join('') || '<tr><td colspan="17" class="desc">Tidak ada KRI kuning atau merah s.d. ' + namaBulan(S.bulan) + '.</td></tr>';
    el.innerHTML = sum + '<div class="tbl-wrap scroll kri-tbl"><table class="tbl"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<div class="legend"><span><i style="background:var(--good)"></i>Hijau</span><span><i style="background:var(--warn)"></i>Kuning</span><span><i style="background:var(--bad)"></i>Merah</span><span><i style="background:var(--track)"></i>Belum diisi</span></div>' +
      '<div class="note">Realisasi bulanan diisi di file Profil Risiko, ' + (S.data.meta.links && S.data.meta.links.profilRisiko && admin() ? '<a href="' + esc(S.data.meta.links.profilRisiko) + '" target="_blank" rel="noopener">tab ' + esc(S.data.kri.tab || '10. Pemantauan KRI') + '</a>' : 'tab ' + esc(S.data.kri.tab || '10. Pemantauan KRI')) + '. Status dihitung dari batas bawah dan batas atas tiap KRI.</div>';
  }

  /* ---------- Risiko fraud (FRA) ---------- */
  var LV_FRA = ['Ekstrem', 'Sangat Tinggi', 'Tinggi', 'Moderat', 'Rendah'];
  var KM_KODE = { 'Sangat Besar': 'E', 'Besar': 'D', 'Sedang': 'C', 'Kecil': 'B', 'Sangat Kecil': 'A' };
  function fra() { return S.data.fra || null; }
  function renderFra() {
    var el = $('fraBody'); if (!el) return;
    var F = fra(), v = S.fraView || 'res';
    Array.prototype.forEach.call(document.querySelectorAll('[data-fv]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-fv') === v); });
    if (!F || !F.ringkas) { el.innerHTML = '<div class="empty">File FRA belum terhubung. Isi <b>FRA_ID</b> di tab Pengaturan.</div>'; $('fraDesc').textContent = 'Fraud Risk Assessment UPDL Semarang'; return; }
    var G = F.ringkas, nmV = v === 'inh' ? 'inheren' : 'residual';
    $('fraDesc').textContent = G.n + ' risiko fraud · ' + (F.periode ? 'Monev ' + F.periode + ' · ' : '') + 'peta ' + nmV;
    // peta 5x5: Admin melihat kode FR, akun Lihat melihat jumlah
    var peta = v === 'inh' ? G.petaInh : G.petaRes, R = F.risiko || null;
    var g = '<div class="rk-map fr-map" role="group" aria-label="Peta risiko fraud ' + nmV + '">';
    ['E', 'D', 'C', 'B', 'A'].forEach(function (k) {
      g += '<div class="ry">' + KEM[k] + '</div>';
      for (var d = 1; d <= 5; d++) {
        var key = KEM[k] + '|' + DAM[d - 1], n = peta[key] || 0, lv = MATRIKS[k][d - 1], isi = '';
        if (n && R) {
          var di = R.filter(function (r) { return (v === 'inh' ? r.km : (r.kmR || r.km)) === KEM[k] && (v === 'inh' ? r.dm : (r.dmR || r.dm)) === DAM[d - 1]; });
          // sel tetap seukuran: lebih dari 4 risiko diringkas jadi satu tombol jumlah
          isi = di.length > 4 ? '<button type="button" class="fr-many" data-frsel="' + esc(key) + '" title="' + esc(di.map(function (r) { return r.id; }).join(', ')) + '"><b>' + di.length + '</b>risiko</button>'
            : di.map(function (r) { return '<button type="button" class="rdot fr-dot" data-fr="' + esc(r.id) + '" title="' + esc(r.id + ': ' + r.des) + '">' + esc(r.id.replace(/^FR0?/, '')) + '</button>'; }).join('');
        } else if (n) isi = '<span class="fr-n">' + n + '</span>';
        g += '<div class="c" data-l="' + LV[lv] + '" title="' + esc(KEM[k] + ' × ' + DAM[d - 1] + ' · ' + lv + (n ? ' · ' + n + ' risiko' : '')) + '">' + isi + '</div>';
      }
    });
    g += '<div></div>';
    var DSK = ['Tdk sig.', 'Minor', 'Medium', 'Sig.', 'Sgt sig.'];
    for (var d = 1; d <= 5; d++) g += '<div class="rx"><span class="pj">' + DAM[d - 1] + '</span><span class="pd">' + DSK[d - 1] + '</span></div>';
    g += '</div><div class="rk-ax"><span>↑ Kemungkinan</span><span>Dampak →</span></div>';
    // inheren -> residual
    var mx = Math.max.apply(null, LV_FRA.map(function (l) { return Math.max(G.inh[l] || 0, G.res[l] || 0); }).concat([1]));
    var geser = '<div class="fr-geser"><div class="sub-h">Sebelum → sesudah mitigasi</div>' + LV_FRA.map(function (l) {
      return '<div class="fg-r' + (!(G.inh[l] || G.res[l]) ? ' nol' : '') + '"><span class="fg-l"><i style="background:var(--risk-' + LV[l] + ')"></i>' + l + '</span>' +
        '<span class="fg-b"><i class="inh" style="width:' + ((G.inh[l] || 0) / mx * 100) + '%"></i><b class="num">' + (G.inh[l] || 0) + '</b></span>' +
        '<span class="fg-b"><i class="res" style="width:' + ((G.res[l] || 0) / mx * 100) + '%;background:var(--risk-' + LV[l] + ')"></i><b class="num">' + (G.res[l] || 0) + '</b></span></div>';
    }).join('') + '<div class="fg-r fg-k"><span></span><span>Inheren</span><span>Residual</span></div></div>';
    var aksiN = G.aksi.Belum + G.aksi.Proses + G.aksi.Selesai;
    var stat = '<div class="fr-stat">' +
      '<div><b class="num">' + G.n + '</b><span>risiko fraud</span></div>' +
      '<div><b class="num ' + (G.kejadian ? 'bad' : 'good') + '">' + G.kejadian + '</b><span>kejadian fraud</span></div>' +
      '<div><b class="num ' + (G.redflag ? 'warn' : 'good') + '">' + G.redflag + '</b><span>red flag muncul</span></div>' +
      '<div><b class="num">' + (aksiN ? G.aksi.Selesai + '/' + aksiN : '–') + '</b><span>kegiatan mitigasi selesai</span></div></div>';
    // per proses bisnis
    var P = Object.keys(G.proses), mp = Math.max.apply(null, P.map(function (p) { return LV_FRA.reduce(function (a, l) { return a + (G.proses[p][v][l] || 0); }, 0); }).concat([1]));
    var proses = '<div class="sub-h">Per proses bisnis · ' + nmV + '</div><div class="fr-pro">' + P.map(function (p) {
      var x = G.proses[p][v], tot = LV_FRA.reduce(function (a, l) { return a + (x[l] || 0); }, 0);
      return '<div class="fp" title="' + esc(p + ': ' + LV_FRA.filter(function (l) { return x[l]; }).map(function (l) { return l + ' ' + x[l]; }).join(', ')) + '"><span class="fp-l">' + esc(p.replace(/\s*\(.*\)$/, '')) + '</span><span class="num">' + tot + '</span><span class="t">' +
        LV_FRA.slice().reverse().map(function (l) { return x[l] ? '<i style="width:' + (x[l] / mp * 100) + '%;background:var(--risk-' + LV[l] + ')"></i>' : ''; }).join('') + '</span></div>';
    }).join('') + '</div>';
    var SKN = { Corruption: 'Korupsi', AssetMisappropriation: 'Penyalahgunaan aset', FraudulentStatement: 'Kecurangan laporan', ScammingDataTheft: 'Penipuan & pencurian data' };
    var skema = '<div class="sub-h">Skema fraud</div><div class="fr-skema">' + Object.keys(G.skema).sort(function (a, b) { return G.skema[b] - G.skema[a]; }).map(function (k) {
      return '<span><b class="num">' + G.skema[k] + '</b>' + esc(SKN[k] || k) + '</span>'; }).join('') + '</div>';
    var aksi = admin() && R ? '<button class="btn" style="align-self:flex-start" data-act="fra">Daftar risiko fraud →</button>' : '<div class="note">Rincian per risiko fraud hanya dapat dilihat dengan akun Admin.</div>';
    el.innerHTML = '<div class="fr-l">' + g + '</div><div class="fr-m">' + stat + geser + '</div><div class="fr-r">' + proses + skema + aksi + '</div>';
  }
  function frLv(l) { return l ? '<span class="lv" style="background:var(--risk-' + (LV[l] || 1) + ')">' + esc(l) + '</span>' : '–'; }
  function openFra(fokus, sel) {
    var F = fra(); if (!F || !F.risiko || !admin()) return;
    openModal('<div class="modal-h"><div><h3>Risiko Fraud (FRA)</h3><div class="desc">' + F.risiko.length + ' risiko · ' + (F.periode ? 'Monev ' + esc(F.periode) + ' · ' : '') + 'klik baris untuk rincian · khusus Admin</div></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="tools"><input class="inp" id="frQ" type="search" placeholder="Cari risiko, PIC, skema…" aria-label="Cari"><select class="inp" id="frF" aria-label="Saring level residual" style="max-width:220px"><option value="">Semua level residual</option>' + LV_FRA.map(function (l) { return '<option>' + l + '</option>'; }).join('') + '</select></div>' +
      '<div class="tbl-wrap scroll"><table class="tbl"><thead><tr><th>ID</th><th>Risiko fraud</th><th>Proses</th><th>Inheren</th><th>Residual</th><th>PIC</th></tr></thead><tbody id="frT"></tbody></table></div><div class="note" id="frN"></div>');
    function fill() {
      var q = $('frQ').value.toLowerCase(), f = $('frF').value;
      var L = F.risiko.filter(function (r) { return (!sel || (S.fraView === 'inh' ? r.km + '|' + r.dm : (r.kmR || r.km) + '|' + (r.dmR || r.dm)) === sel) && (!f || (r.res || r.inh) === f) && (!q || [r.id, r.des, r.pic, r.skema, r.tipe, r.proses].join(' ').toLowerCase().indexOf(q) >= 0); });
      $('frT').innerHTML = L.map(function (r) { return '<tr class="klik" tabindex="0" data-fr="' + esc(r.id) + '"><td><b>' + esc(r.id) + '</b></td><td>' + esc(r.des) + (/^ya/i.test(r.rfMuncul) ? ' <span class="pill warn">red flag</span>' : '') + (/^terjadi/i.test(r.kejadian) ? ' <span class="pill bad">terjadi</span>' : '') + '</td><td class="tl-m">' + esc(r.proses) + '</td><td>' + frLv(r.inh) + '</td><td>' + frLv(r.res || r.inh) + '</td><td class="tl-m">' + esc(r.pic) + '</td></tr>'; }).join('') || '<tr><td colspan="6" class="desc">Tidak ada yang cocok.</td></tr>';
      $('frN').innerHTML = L.length + ' dari ' + F.risiko.length + ' risiko' + (sel ? ' · sel ' + esc(sel.replace('|', ' × ')) + ' (' + (S.fraView === 'inh' ? 'inheren' : 'residual') + ') · <a href="#" data-frsel="">tampilkan semua</a>' : '');
    }
    $('frQ').addEventListener('input', fill); $('frF').addEventListener('change', fill); fill();
    if (fokus) openFr(fokus, true);
  }
  function openFr(id, dariDaftar) {
    var F = fra(); if (!F || !F.risiko || !admin()) return;
    var r = F.risiko.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var A = (F.aksi || []).filter(function (a) { return a[0] === id; });
    var kv = function (k, v) { return '<div class="kx-f"><span class="sub-h">' + k + '</span><div>' + v + '</div></div>'; };
    openModal('<div class="modal-h"><div><div class="desc">' + esc(r.id + ' · ' + r.proses + ' · ' + r.sub) + '</div><h3>' + esc(r.des) + '</h3></div><button class="btn" data-close>Tutup</button></div>' +
      (dariDaftar !== false ? '<div><button class="btn kx-back" type="button" data-act="fra">← Daftar risiko fraud</button></div>' : '') +
      '<div class="fr-det"><div class="fr-lv"><div><span>Inheren</span>' + frLv(r.inh) + '<em>' + esc(r.km + ' × ' + r.dm) + '</em></div><div class="arr">→</div><div><span>Residual</span>' + frLv(r.res || r.inh) + '<em>' + esc((r.kmR || r.km) + ' × ' + (r.dmR || r.dm)) + '</em></div>' +
      '<div><span>Kejadian</span><b class="' + (/^terjadi/i.test(r.kejadian) ? 'bad' : 'good') + '">' + esc(r.kejadian || '–') + '</b></div><div><span>Red flag</span><b class="' + (/^ya/i.test(r.rfMuncul) ? 'warn' : 'good') + '">' + esc(r.rfMuncul || '–') + '</b></div></div><div class="kx-grid">' +
      kv('Skema', esc(r.skema + (r.tipe ? ' · ' + r.tipe : ''))) + kv('Penyebab', baris(r.penyebab)) + kv('Indikator red flag', baris(r.redflag)) + kv('Kontrol eksisting', baris(r.kontrol)) +
      kv('Mitigasi', baris(r.mitigasi)) + kv('PIC · target', esc(r.pic + (r.target ? ' · ' + r.target : ''))) + kv('Efektivitas', esc(r.efektif || 'Belum dievaluasi') + (r.catatan ? '<div class="tl-m">' + esc(r.catatan) + '</div>' : '')) +
      kv('Risiko profil terkait', '<div class="kx-chips">' + chipRisiko([r.profil, r.profilLain].filter(Boolean).join(', ')) + '</div>') + '</div></div>' +
      (A.length ? '<div class="sub-h">Rencana aksi mitigasi</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>No</th><th>Kegiatan</th><th>Output</th><th>PIC</th><th>Target</th><th>Status</th></tr></thead><tbody>' +
        A.map(function (a) { var st = /selesai/i.test(a[7]) ? 'good' : /proses/i.test(a[7]) ? 'warn' : 'idle'; return '<tr><td>' + esc(a[1]) + '</td><td>' + esc(a[2]) + '</td><td class="tl-m">' + esc(a[3]) + '</td><td class="tl-m">' + esc(a[4] + (a[5] ? ' · ' + a[5] : '')) + '</td><td class="tl-m">' + esc(a[6]) + '</td><td><span class="pill ' + st + '">' + esc(a[7] || 'Belum') + '</span></td></tr>'; }).join('') + '</tbody></table></div>' : ''));
  }

  /* ---------- pengembangan pegawai (IDP) ---------- */
  var JALUR = [['Pembelajaran', 4, 7, 8], ['Coaching / Mentoring', 5, 9, 10], ['Penugasan', 6, 11, 12]];   // [nama, kolom rencana, realisasi, tanggal]
  var KEL_IDP = [
    ['4a', 'MAK, MA, MM, MD', /\b(MAK|MA|MM|MD)\b|MANAJ/i, /jenjang jabatan MAK/i],
    ['4b', 'Sr Specialist, Specialist, Profesi Khusus', /SPECIALIST|SPESIALIS|PROFESI/i, /Senior Specialist/i],
    ['4c', 'Generalist Tertentu & Generalist', /GENERALIS/i, /Generalist Tertentu/i],
    ['4d', 'Future Talent', /FUTURE/i, /Future Talent/i],
    ['4e', 'Suksesor Direksi BUMN', /SUKSESOR|DIREKSI/i, /suksesor Direksi/i]
  ];
  function idpRows() {
    return (S.data.idp || []).map(function (r) {
      var j = JALUR.map(function (x) { return { ren: !!String(r[x[1]] || '').trim(), real: !!String(r[x[2]] || '').trim(), tg: r[x[3]] }; });
      var ada = j.filter(function (x) { return x.ren; }), sel = ada.length && ada.every(function (x) { return x.real; });
      var kel = KEL_IDP.filter(function (k) { return k[2].test(r[3]); })[0] || KEL_IDP.filter(function (k) { return k[2].test(r[2]); })[0];
      return { r: r, j: j, ada: ada.length, selesai: !!sel, kel: kel ? kel[0] : '–' };
    });
  }
  function kelKonman(k) {
    var it = find(k[3]), Bn = B(); if (!it || !konmanAda(Bn) || !D.hasData(it, Bn)) return null;
    return D.capaianItem(it, Bn);
  }
  function renderIdp() {
    var L = idpRows(), el = $('idpBody');
    if (!S.data.idp) { el.innerHTML = '<div class="empty">Data IDP belum terbaca. Pastikan Apps Script sudah versi terbaru dan tab <b>Data - IDP</b> ada.</div>'; return; }
    if (!L.length) { el.innerHTML = '<div class="empty">Tab Data - IDP masih kosong. Tempel data di ' + sheetLink('Google Sheets', 'Data - IDP') + '.</div>'; return; }
    var sel = L.filter(function (x) { return x.selesai; }).length, tanpa = L.filter(function (x) { return !x.ada; }).length;
    var jal = JALUR.map(function (x, i) { var ren = L.filter(function (p) { return p.j[i].ren; }), done = ren.filter(function (p) { return p.j[i].real; }).length; return [x[0], done, ren.length]; });
    var lain = L.filter(function (p) { return p.kel === '–'; }).length;
    el.innerHTML = '<div class="mini-sum"><div><b class="num">' + L.length + '</b><span>pegawai punya IDP</span></div><div><b class="num good">' + sel + '</b><span>selesai semua jalur</span></div><div><b class="num ' + (L.length - sel ? 'warn' : '') + '">' + (L.length - sel) + '</b><span>belum lengkap' + (tanpa ? ' (' + tanpa + ' tanpa rencana)' : '') + '</span></div></div>' +
      '<div class="sub-h">Per jalur (10-20-70)</div><div class="bars">' + jal.map(function (x) { return '<div class="r"><span>' + x[0] + '</span><span class="t"><i style="width:' + (x[2] ? x[1] / x[2] * 100 : 0) + '%;background:var(--good)"></i></span><span class="num">' + x[1] + '/' + x[2] + '</span></div>'; }).join('') + '</div>' +
      '<div class="sub-h">Per kelompok jenjang (indikator Konman 4a–4e)</div><div class="tbl-wrap"><table class="tbl2"><thead><tr><th>Kelompok</th><th class="r">Pegawai</th><th>Selesai</th><th class="r">Konman ' + D.BLN3[S.bulan - 1] + '</th></tr></thead><tbody>' +
      KEL_IDP.map(function (k) {
        var g = L.filter(function (p) { return p.kel === k[0]; }), d = g.filter(function (p) { return p.selesai; }).length, kv = kelKonman(k), st = status(kv);
        return '<tr><td>' + k[0] + ' · ' + esc(k[1]) + '</td><td class="r">' + g.length + '</td><td>' + (g.length ? '<div class="pbar"><span><i style="width:' + (d / g.length * 100) + '%"></i></span><b class="num">' + d + '</b></div>' : '<span class="desc">tidak ada peserta</span>') + '</td>' +
          '<td class="r ' + st.c + '"><b>' + (kv === null ? '–' : D.fmt(kv * 100, 0) + '%') + '</b></td></tr>';
      }).join('') + '</tbody></table></div>' +
      (lain ? '<div class="warnbox">' + lain + ' pegawai belum masuk kelompok mana pun. Periksa isi kolom Pemetaan IDP (mis. GENERALIST, SPECIALIST, FUTURE TALENT).</div>' : '') +
      '<button class="btn" type="button" data-act="idp">Lihat per pegawai →</button>';
  }
  function openIdp() {
    var L = idpRows();
    openModal('<div class="modal-h"><div><h3>IDP per pegawai</h3><div class="desc">✓ = sudah ada realisasi · – = belum · kosong = tidak direncanakan · ' + L.length + ' pegawai</div></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="tools"><input class="inp" id="idQ" type="search" placeholder="Cari nama" aria-label="Cari nama"><select class="inp" id="idK" aria-label="Kelompok" style="max-width:220px"><option value="">Semua kelompok</option>' + KEL_IDP.map(function (k) { return '<option value="' + k[0] + '">' + k[0] + ' · ' + esc(k[1]) + '</option>'; }).join('') + '<option value="–">Belum berkelompok</option></select>' +
      '<select class="inp" id="idS" aria-label="Status" style="max-width:180px"><option value="">Semua status</option><option value="b">Belum lengkap</option><option value="s">Selesai</option></select></div>' +
      '<div class="tbl-wrap scroll"><table class="tbl"><thead><tr><th>Pegawai</th><th>Kelompok</th>' + JALUR.map(function (x) { return '<th>' + x[0] + '</th>'; }).join('') + '<th>Eviden</th></tr></thead><tbody id="idT"></tbody></table></div><div class="note" id="idN"></div>');
    function sel(p, i) {
      var x = p.j[i], r = p.r; if (!x.ren) return '<td class="desc"></td>';
      return '<td title="' + esc('Rencana: ' + r[JALUR[i][1]] + (x.real ? '\nRealisasi: ' + r[JALUR[i][2]] : '')) + '">' + (x.real ? '<span class="ok">✓</span> <span class="desc">' + esc(String(x.tg || '').slice(0, 24)) + '</span>' : '<span class="no">– belum</span>') + '</td>';
    }
    function fill() {
      var q = $('idQ').value.toLowerCase(), k = $('idK').value, st = $('idS').value;
      var F = L.filter(function (p) { return (!q || String(p.r[0]).toLowerCase().indexOf(q) >= 0) && (!k || p.kel === k) && (!st || (st === 's') === p.selesai); });
      $('idT').innerHTML = F.map(function (p) {
        var link = String(p.r[13] || '').trim();
        return '<tr><td><b>' + esc(judulNama(p.r[0])) + '</b><div class="desc">' + esc(p.r[2] || p.r[1] || '') + '</div></td><td>' + esc(p.kel) + '</td>' + sel(p, 0) + sel(p, 1) + sel(p, 2) +
          '<td>' + (/^https?:\/\//i.test(link) ? '<a href="' + esc(link) + '" target="_blank" rel="noopener">buka ↗</a>' : '<span class="desc">' + esc(link || '–') + '</span>') + '</td></tr>';
      }).join('') || '<tr><td colspan="6" class="desc">Tidak ada yang cocok.</td></tr>';
      $('idN').textContent = F.length + ' dari ' + L.length + ' pegawai · arahkan kursor ke sel untuk melihat rencana dan realisasi';
    }
    ['idQ', 'idK', 'idS'].forEach(function (id) { $(id).addEventListener(id === 'idQ' ? 'input' : 'change', fill); }); fill();
  }

  /* ---------- pengembangan inovasi ---------- */
  var TAHAP = ['1. Ide', '2. Perencanaan', '3. Uji Coba', '4. Implementasi', '5. Replikasi / Standardisasi'];
  function inoRows() {
    var hari = new Date(); hari.setHours(0, 0, 0, 0);
    return D.rows(S.data.inovasi).filter(function (r) { return String(r['Judul Inovasi'] || '').trim(); }).map(function (r) {
      var th = String(r['Tahun'] || '').trim(), mulai = D.tgl(r['Tgl Mulai']);
      if (!th && mulai) th = String(mulai.getFullYear());
      var tp = parseInt(String(r['Tahap'] || ''), 10), st = String(r['Status'] || '').trim(), tgt = D.tgl(r['Target Selesai']), sls = D.tgl(r['Realisasi Selesai']);
      var w;   // status ketepatan waktu
      if (/dihentikan/i.test(st)) w = ['Dihentikan', ''];
      else if (/selesai/i.test(st)) w = tgt && sls && sls > tgt ? ['Selesai terlambat', 'warn'] : ['Selesai tepat waktu', 'good'];
      else if (tgt && tgt < hari) w = ['Lewat target, belum selesai', 'bad'];
      else if (/tertunda/i.test(st)) w = ['Tertunda', 'warn'];
      else if (/belum/i.test(st)) w = ['Belum dimulai', ''];
      else w = ['Berjalan', ''];
      return { r: r, tahun: th, kinerja: /kinerja/i.test(r['Kategori']), tahap: tp >= 1 && tp <= 5 ? tp : 0, w: w, nilai: D.num(r['Nilai Manfaat (Rp/tahun)']), tgt: tgt };
    }).filter(function (x) { return x.tahun === String(S.tahun); });
  }
  function rupiah(n) {
    if (!n) return 'Rp 0';
    return n >= 1e9 ? 'Rp ' + D.fmt(n / 1e9, 2) + ' M' : n >= 1e6 ? 'Rp ' + D.fmt(n / 1e6, 1) + ' jt' : 'Rp ' + D.fmt(n, 0);
  }
  function renderIno() {
    var el = $('inoBody');
    $('inoDesc').textContent = 'Tab Data - Inovasi · tahun ' + S.tahun;
    if (!S.data.inovasi || !S.data.inovasi.length) { el.innerHTML = '<div class="empty">Data inovasi belum terbaca. Pastikan Apps Script sudah versi terbaru dan tab <b>Data - Inovasi</b> ada.</div>'; return; }
    var L = inoRows();
    if (!L.length) { el.innerHTML = '<div class="empty">Belum ada inovasi tahun ' + S.tahun + '. Isi di ' + sheetLink('Google Sheets', 'Data - Inovasi') + ' (kolom Tahun = ' + S.tahun + ').</div>'; return; }
    var nk = L.filter(function (x) { return x.kinerja; }).length, impl = L.filter(function (x) { return x.tahap >= 4; }).length, tot = L.reduce(function (s, x) { return s + (x.nilai || 0); }, 0), mx = L.length;
    var wk = {}; L.forEach(function (x) { wk[x.w[0]] = wk[x.w[0]] || [0, x.w[1]]; wk[x.w[0]][0]++; });
    var urutW = ['Selesai tepat waktu', 'Selesai terlambat', 'Berjalan', 'Lewat target, belum selesai', 'Tertunda', 'Belum dimulai', 'Dihentikan'];
    el.innerHTML = '<div class="mini-sum"><div><b class="num">' + L.length + '</b><span>inovasi · <span class="pk">' + nk + ' Kinerja</span> <span class="pk u">' + (L.length - nk) + ' UPDL</span></span></div>' +
      '<div><b class="num good">' + impl + '</b><span>sudah implementasi / replikasi</span></div><div><b class="num">' + rupiah(tot) + '</b><span>nilai manfaat per tahun</span></div></div>' +
      '<div class="sub-h">Per tahap</div><div class="bars">' + TAHAP.map(function (t, i) {
        var a = L.filter(function (x) { return x.tahap === i + 1 && x.kinerja; }).length, b = L.filter(function (x) { return x.tahap === i + 1 && !x.kinerja; }).length;
        return '<div class="r" title="' + esc(t + ': ' + a + ' Kinerja, ' + b + ' UPDL') + '"><span>' + t + '</span><span class="t">' + (a ? '<i style="width:' + (a / mx * 100) + '%;background:var(--accent)"></i>' : '') + (b ? '<i style="width:' + (b / mx * 100) + '%;background:var(--bar)"></i>' : '') + '</span><span class="num">' + (a + b) + '</span></div>';
      }).join('') + (L.some(function (x) { return !x.tahap; }) ? '<div class="note">' + L.filter(function (x) { return !x.tahap; }).length + ' inovasi belum diisi kolom Tahap.</div>' : '') + '</div>' +
      '<div class="legend" style="margin-top:0"><span><i style="background:var(--accent)"></i>Kinerja (Konman)</span><span><i style="background:var(--bar)"></i>UPDL</span></div>' +
      '<div class="sub-h">Status &amp; ketepatan waktu</div><div class="chips2">' + urutW.filter(function (k) { return wk[k]; }).map(function (k) { return '<span class="' + wk[k][1] + '">' + k + ' ' + wk[k][0] + '</span>'; }).join('') + '</div>' +
      inoRingkas(L) +
      '<button class="btn" type="button" data-act="ino">Lihat daftar inovasi →</button>';
  }
  /* daftar ringkas: yang perlu perhatian dulu, lalu tahap tertinggi; maksimal 4 */
  function inoRingkas(L) {
    var bobot = { bad: 0, warn: 1, '': 2, good: 3 };
    var A = L.slice().sort(function (a, b) { return (bobot[a.w[1]] - bobot[b.w[1]]) || (b.tahap - a.tahap); }).slice(0, 4);
    return '<div class="sub-h">Daftar inovasi' + (L.length > 4 ? ' · 4 dari ' + L.length : '') + '</div><div class="ino-l">' + A.map(function (x) {
      return '<div class="ino-i" title="' + esc(x.r['Judul Inovasi']) + '"><span class="ino-t"><b>' + esc(x.r['Judul Inovasi']) + '</b> <span class="ino-m">· ' + (x.tahap ? esc(TAHAP[x.tahap - 1].replace(/^\d\.\s*/, '')) : 'tahap belum diisi') + (x.kinerja ? ' · Kinerja' : '') + '</span></span><span class="pill ' + x.w[1] + '">' + esc(x.w[0]) + '</span></div>';
    }).join('') + '</div>';
  }
  function openIno() {
    var L = inoRows(), tot = L.reduce(function (s, x) { return s + (x.nilai || 0); }, 0), nk = L.filter(function (x) { return x.kinerja; }).length, f = '';
    openModal('<div class="modal-h"><div><h3>Daftar Inovasi · ' + S.tahun + '</h3><div class="desc">' + L.length + ' inovasi · nilai manfaat ' + rupiah(tot) + '/tahun · klik baris untuk rincian</div></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="tabs" role="tablist"><button type="button" data-if="" aria-selected="true">Semua (' + L.length + ')</button><button type="button" data-if="k" aria-selected="false">Kinerja (' + nk + ')</button><button type="button" data-if="u" aria-selected="false">UPDL (' + (L.length - nk) + ')</button></div>' +
      '<div class="tbl-wrap scroll"><table class="tbl"><thead><tr><th>Inovasi</th><th>Kategori</th><th>PIC</th><th>Tahap</th><th class="r">Progres</th><th>Target</th><th>Status</th><th class="r">Manfaat/thn</th></tr></thead><tbody id="inT"></tbody></table></div>');
    function fill() {
      $('inT').innerHTML = L.filter(function (x) { return !f || (f === 'k') === x.kinerja; }).map(function (x, i) {
        var r = x.r, pr = D.num(r['Progres (%)']), t = x.tgt;
        return '<tr class="klik" tabindex="0" data-in="' + L.indexOf(x) + '"><td><b>' + esc(r['Judul Inovasi']) + '</b><div class="desc">' + esc([r['Ketua Tim'] ? 'Ketua: ' + r['Ketua Tim'] : '', r['Jenis Inovasi']].filter(Boolean).join(' · ')) + '</div></td>' +
          '<td><span class="pk' + (x.kinerja ? '' : ' u') + '">' + (x.kinerja ? 'Kinerja' : 'UPDL') + '</span></td><td>' + esc(r['Bidang / PIC']) + '</td><td>' + esc(x.tahap ? TAHAP[x.tahap - 1] : '–') + '</td>' +
          '<td class="r">' + (pr === null ? '–' : D.fmt(pr, 0) + '%') + '</td><td>' + (t ? ('0' + t.getDate()).slice(-2) + '/' + ('0' + (t.getMonth() + 1)).slice(-2) : '–') + '</td><td class="' + x.w[1] + '">' + x.w[0] + '</td><td class="r">' + (x.nilai ? rupiah(x.nilai) : '–') + '</td></tr>' +
          '<tr class="det" data-dn="' + L.indexOf(x) + '" hidden><td colspan="8" class="ket"><b>Masalah:</b> ' + esc(r['Masalah yang Diselesaikan'] || '–') + '<br><b>Manfaat:</b> ' + esc(r['Manfaat'] || '–') + '<br><b>Anggota:</b> ' + esc(r['Anggota Tim'] || '–') +
          (r['Kompetisi / Pengakuan'] ? '<br><b>Pengakuan:</b> ' + esc(r['Kompetisi / Pengakuan']) : '') + (/^https?:\/\//i.test(String(r['Link Eviden'] || '')) ? '<br><a href="' + esc(r['Link Eviden']) + '" target="_blank" rel="noopener">Buka eviden ↗</a>' : '') + (r['Keterangan'] ? '<br><b>Keterangan:</b> ' + esc(r['Keterangan']) : '') + '</td></tr>';
      }).join('') || '<tr><td colspan="8" class="desc">Tidak ada.</td></tr>';
    }
    fill();
    Array.prototype.forEach.call($('modalC').querySelectorAll('[data-if]'), function (b) { b.addEventListener('click', function () { f = b.getAttribute('data-if'); Array.prototype.forEach.call($('modalC').querySelectorAll('[data-if]'), function (x) { x.setAttribute('aria-selected', x === b); }); fill(); }); });
    function buka(e) { var tr = e.target.closest('[data-in]'); if (!tr || e.target.closest('a')) return; if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); var d = $('inT').querySelector('[data-dn="' + tr.getAttribute('data-in') + '"]'); d.hidden = !d.hidden; }
    $('inT').addEventListener('click', buka); $('inT').addEventListener('keydown', buka);
  }

  /* ---------- Tahap 3: isu internal & eksternal, pihak berkepentingan ---------- */
  function kCol(o, awal) { var k = Object.keys(o).filter(function (x) { return x.indexOf(awal) === 0; })[0]; return k ? String(o[k] || '').trim() : ''; }
  function kIsu() {
    var K = S.data.konteks; if (!K || !K.isu) return [];
    return D.rows(K.isu).map(function (r) { return { kode: kCol(r, 'Kode'), jenis: kCol(r, 'Jenis'), isu: kCol(r, 'Isu'), sas: kCol(r, 'Sasaran'), rk: kCol(r, 'No. Risiko'), pb: kCol(r, 'Pihak'), ket: kCol(r, 'Keterangan') }; }).filter(function (x) { return x.kode; });
  }
  function kPihak() {
    var K = S.data.konteks; if (!K || !K.pihak) return [];
    return D.rows(K.pihak).map(function (r) {
      var st = kCol(r, 'Status'), pr = D.num(String(kCol(r, 'Progres')).replace('%', ''));
      return { r: r, kode: kCol(r, 'Kode'), nama: kCol(r, 'Pihak'), kat: kCol(r, 'Kategori'), pic: kCol(r, 'PIC'), prio: kCol(r, 'Prioritas'), rk: kCol(r, 'No. Risiko'), st: st || 'Belum Dimulai', pr: pr };
    }).filter(function (x) { return x.kode; });
  }
  function kSasaran() { var o = {}; ((S.data.konteks && S.data.konteks.sasaran) || []).forEach(function (s) { o[String(s[0]).trim()] = s[1]; }); return o; }
  function daftar(t) { return String(t || '').split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean); }
  /* daftar risiko di Peta Risiko: nomor dan ID */
  function petaRisiko() { return (S.data.risiko && S.data.risiko.rows) ? D.rows(S.data.risiko.rows).map(function (r) { return { no: String(r['No']).trim(), id: String(r['ID Risk'] || ''), des: r['Deskripsi Risiko'] }; }) : []; }
  function chipRisiko(t) {
    var P = petaRisiko(), L = daftar(t);
    if (!L.length) return '<span class="desc">–</span>';
    return L.map(function (x) {
      var m = x.match(/([A-Z]\.\d{2}\.\d{2}\.\d{3})/), lab = x, hit = null;
      if (/^\d+$/.test(x)) { var n = String(parseInt(x, 10)); hit = P.filter(function (p) { return p.no === n; })[0]; lab = n; }
      else if (m) { hit = P.filter(function (p) { return p.id.slice(-m[1].length) === m[1]; })[0]; var lk = x.match(/\(([^)]+)\)/); lab = lk ? lk[1] : m[1]; }
      return hit ? '<button type="button" class="rchip" data-rk="' + esc(hit.no) + '" title="' + esc('Risiko ' + hit.no + ': ' + hit.des + ' · ketuk untuk menyorot di Peta Risiko') + '">R' + esc(lab) + '</button>'
        : '<span class="rchip off" title="' + esc(x + ' · tidak ada di Peta Risiko (cek tab 4. Peta Risiko di file Profil Risiko)') + '">R' + esc(lab) + '</span>';
    }).join('');
  }
  function kStatus(st) { return /tercapai|selesai/i.test(st) ? 'good' : /berjalan|progress/i.test(st) ? 'warn' : 'idle'; }
  function baris(t) { return esc(t || '–').replace(/\n/g, '<br>'); }
  function kosongKonteks(el) {
    el.innerHTML = '<div class="empty">Data isu &amp; pihak berkepentingan belum terbaca. Pastikan Apps Script sudah versi terbaru (Deploy versi baru) dan tab <b>2b. Pihak Berkepentingan</b> serta <b>2c. Isu &amp; Kaitan Risiko</b> ada di file Profil Risiko.</div>';
  }
  function renderIsu() {
    var el = $('isuBody'); if (!el) return;
    if (!S.data.konteks) return kosongKonteks(el);
    var L = kIsu(), SS = kSasaran();
    if (!L.length) { el.innerHTML = '<div class="empty">Belum ada isu di tab 2c. Isu &amp; Kaitan Risiko.</div>'; return; }
    var nI = L.filter(function (x) { return /intern/i.test(x.jenis); }).length, nR = L.filter(function (x) { return daftar(x.rk).length; }).length;
    var per = Object.keys(SS).map(function (k) { return [k, SS[k], L.filter(function (x) { return daftar(x.sas).indexOf(k) >= 0; }).length]; });
    var mx = Math.max.apply(null, per.map(function (x) { return x[2]; }).concat([1]));
    el.innerHTML = '<div class="mini-sum"><div><b class="num">' + L.length + '</b><span>isu ' + esc(String(S.tahun)) + '</span></div><div><b class="num">' + nI + ' · ' + (L.length - nI) + '</b><span>internal · eksternal</span></div><div><b class="num ' + (nR < L.length ? 'warn' : 'good') + '">' + nR + '</b><span>terkait risiko</span></div></div>' +
      (per.length ? '<div class="sub-h">Per sasaran strategis</div><div class="bars">' + per.map(function (x) { return '<div class="r" title="' + esc(x[0] + '. ' + x[1]) + '"><span>' + esc(x[0] + '. ' + x[1]) + '</span><span class="t"><i style="width:' + (x[2] / mx * 100) + '%;background:var(--bar)"></i></span><span class="num">' + x[2] + '</span></div>'; }).join('') + '</div>' : '') +
      '<div class="sub-h">Isu dan risiko terkait · ketuk R untuk menyorot di Peta Risiko</div><div class="kx-list">' +
      L.map(function (x) { return '<div class="kx-row"><span class="kx-kode ' + (/intern/i.test(x.jenis) ? 'i' : 'e') + '">' + esc(x.kode) + '</span><span class="kx-t">' + esc(x.isu) + '</span><span class="kx-chips">' + chipRisiko(x.rk) + '</span></div>'; }).join('') + '</div>' +
      '<button class="btn" type="button" data-act="isu">Lihat tabel isu →</button>';
  }
  function renderPihak() {
    var el = $('pbBody'); if (!el) return;
    if (!S.data.konteks) return kosongKonteks(el);
    var L = kPihak();
    if (!L.length) { el.innerHTML = '<div class="empty">Belum ada data di tab 2b. Pihak Berkepentingan.</div>'; return; }
    var c = { good: 0, warn: 0, idle: 0 }; L.forEach(function (x) { c[kStatus(x.st)]++; });
    var pr = L.filter(function (x) { return x.pr !== null; }), rata = pr.length ? pr.reduce(function (s, x) { return s + x.pr; }, 0) / pr.length : null;
    el.innerHTML = '<div class="mini-sum"><div><b class="num">' + L.length + '</b><span>pihak · rata-rata progres ' + (rata === null ? '–' : D.fmt(rata, 0) + '%') + '</span></div><div><b class="num good">' + c.good + '</b><span>tercapai</span></div><div><b class="num ' + (c.warn ? 'warn' : '') + '">' + (c.warn + c.idle) + '</b><span>berjalan / belum</span></div></div>' +
      '<div class="sub-h">Progres pemenuhan kebutuhan & harapan · ketuk untuk rincian</div><div class="kx-list">' +
      L.map(function (x) {
        var k = kStatus(x.st), w = x.pr === null ? 0 : Math.max(0, Math.min(100, x.pr));
        return '<button type="button" class="kx-pb" data-pb="' + esc(x.kode) + '"><span class="kx-n"><b>' + esc(x.nama) + '</b><small>' + esc([x.kat, x.pic].filter(Boolean).join(' · ')) + '</small></span>' +
          '<span class="kx-bar"><span><i class="' + k + '" style="width:' + w + '%"></i></span><b class="num">' + (x.pr === null ? '–' : D.fmt(x.pr, 0) + '%') + '</b></span><span class="kx-st ' + k + '">' + esc(x.st) + '</span><span class="kx-go" aria-hidden="true">›</span></button>';
      }).join('') + '</div>' +
      '<button class="btn" type="button" data-act="pb">Lihat matriks lengkap →</button>';
  }
  function openIsu() {
    var L = kIsu(), SS = kSasaran(), PB = {}, f = '';
    kPihak().forEach(function (p) { PB[p.kode] = p.nama; });
    openModal('<div class="modal-h"><div><h3>Isu Internal &amp; Eksternal ' + esc(String(S.tahun)) + '</h3><div class="desc">File Profil Risiko · tab 2c. Isu &amp; Kaitan Risiko · arahkan kursor ke nomor sasaran atau kode pihak untuk melihat namanya</div></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="tabs" role="tablist"><button type="button" data-kf="" aria-selected="true">Semua (' + L.length + ')</button><button type="button" data-kf="i" aria-selected="false">Internal</button><button type="button" data-kf="e" aria-selected="false">Eksternal</button></div>' +
      '<div class="tbl-wrap scroll"><table class="tbl"><thead><tr><th>Kode</th><th>Isu</th><th>Sasaran</th><th>Risiko</th><th>Pihak berkepentingan</th><th>Keterangan</th></tr></thead><tbody id="kxT"></tbody></table></div>', 'wide');
    function fill() {
      $('kxT').innerHTML = L.filter(function (x) { return !f || (f === 'i') === /intern/i.test(x.jenis); }).map(function (x) {
        return '<tr><td><span class="kx-kode ' + (/intern/i.test(x.jenis) ? 'i' : 'e') + '">' + esc(x.kode) + '</span></td><td>' + esc(x.isu) + '</td>' +
          '<td>' + (daftar(x.sas).map(function (s) { return '<span class="kx-tag" title="' + esc(SS[s] || 'Sasaran ' + s) + '">' + esc(s) + '</span>'; }).join('') || '–') + '</td>' +
          '<td>' + chipRisiko(x.rk) + '</td><td>' + (daftar(x.pb).map(function (p) { return PB[p] ? '<button type="button" class="kx-tag link" data-pb="' + esc(p) + '" title="' + esc(PB[p]) + '">' + esc(p) + '</button>' : '<span class="kx-tag">' + esc(p) + '</span>'; }).join('') || '–') + '</td>' +
          '<td class="desc">' + esc(x.ket) + '</td></tr>';
      }).join('') || '<tr><td colspan="6" class="desc">Tidak ada.</td></tr>';
    }
    fill();
    Array.prototype.forEach.call($('modalC').querySelectorAll('[data-kf]'), function (b) { b.addEventListener('click', function () { f = b.getAttribute('data-kf'); Array.prototype.forEach.call($('modalC').querySelectorAll('[data-kf]'), function (x) { x.setAttribute('aria-selected', x === b); }); fill(); }); });
  }
  function openPbList() {
    var L = kPihak();
    openModal('<div class="modal-h"><div><h3>Matriks Pihak Berkepentingan ' + esc(String(S.tahun)) + '</h3><div class="desc">File Profil Risiko · tab 2b. Pihak Berkepentingan · ketuk baris untuk rincian</div></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="tbl-wrap scroll"><table class="tbl"><thead><tr><th>Pihak</th><th>Kategori</th><th>PIC</th><th class="r">Prioritas</th><th class="r">Progres</th><th>Status</th><th>Risiko</th></tr></thead><tbody id="pbT">' +
      L.map(function (x) {
        return '<tr class="klik" tabindex="0" data-pb="' + esc(x.kode) + '"><td><b>' + esc(x.nama) + '</b><div class="desc">' + esc(x.kode) + '</div></td><td>' + esc(x.kat) + '</td><td>' + esc(x.pic) + '</td><td class="r">' + esc(x.prio || '–') + '</td>' +
          '<td class="r">' + (x.pr === null ? '–' : D.fmt(x.pr, 0) + '%') + '</td><td><span class="kx-st ' + kStatus(x.st) + '">' + esc(x.st) + '</span></td><td>' + chipRisiko(x.rk) + '</td></tr>';
      }).join('') + '</tbody></table></div>', 'wide');
  }
  function openPihak(kode, kembali) {
    var x = kPihak().filter(function (p) { return p.kode === kode; })[0]; if (!x) return;
    var r = x.r, isu = kIsu().filter(function (i) { return daftar(i.pb).indexOf(kode) >= 0; }), k = kStatus(x.st), w = x.pr === null ? 0 : Math.max(0, Math.min(100, x.pr));
    function f(lbl, awal) { var v = kCol(r, awal); return v ? '<div class="kx-f"><span class="sub-h">' + lbl + '</span><div>' + baris(v) + '</div></div>' : ''; }
    openModal('<div class="modal-h"><div><h3>' + esc(x.nama) + '</h3><div class="desc">' + esc([x.kode, x.kat, 'PIC ' + (x.pic || '–'), 'prioritas ' + (x.prio || '–'), 'target ' + (kCol(r, 'Target') || '–')].join(' · ')) + '</div></div><div class="row-gap">' + (kembali ? '<button class="btn kx-back" type="button" data-kembali="' + kembali + '">← Kembali</button>' : '') + '<button class="btn" data-close>Tutup</button></div></div>' +
      '<div class="kx-head"><span class="kx-st ' + k + '">' + esc(x.st) + '</span><span class="kx-bar big"><span><i class="' + k + '" style="width:' + w + '%"></i></span><b class="num">' + (x.pr === null ? '–' : D.fmt(x.pr, 0) + '%') + '</b></span></div>' +
      '<div class="kx-grid">' + f('Kebutuhan', 'Kebutuhan') + f('Harapan', 'Harapan') + f('Strategi / media pemenuhan', 'Strategi') + f('Sasaran kinerja (KPI) terkait', 'Sasaran Kinerja') + f('Manfaat', 'Manfaat') +
      '<div class="kx-f"><span class="sub-h">Risiko</span><div>' + baris(kCol(r, 'Risiko')) + '<div class="kx-chips" style="margin-top:6px">' + chipRisiko(x.rk) + '</div></div></div>' +
      f('Mitigasi risiko', 'Mitigasi') + f('Uraian progres', 'Uraian') + f('Media komunikasi / pelaporan', 'Media') + f('Tinjauan pemenuhan', 'Tinjauan') +
      (isu.length ? '<div class="kx-f"><span class="sub-h">Isu terkait</span><div>' + isu.map(function (i) { return '<div><span class="kx-kode ' + (/intern/i.test(i.jenis) ? 'i' : 'e') + '">' + esc(i.kode) + '</span> ' + esc(i.isu) + '</div>'; }).join('') + '</div></div>' : '') +
      '</div>', 'wide');
  }
  function sorotRisiko(no) {
    var ada = petaRisiko().some(function (p) { return p.no === no; });
    if (!ada) return toast('Risiko ' + no + ' tidak ada di Peta Risiko.');
    S.riskOn = no; renderRisk();
    var p = $('riskPanel'); if (p) p.scrollIntoView({ behavior: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  /* ---------- struktur organisasi ---------- */
  function judulNama(t) {   // HURUF BESAR -> Huruf Awal Besar, singkatan tetap
    return String(t || '').toLowerCase().replace(/(^|[\s(\/,.-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); })
      .replace(/\b(Pln|Updl|Tl|Sof|K3l|Pdkb|Pt|Cs|Fo|Jar|Pku|Pbj|Lab|Asman)\b/g, function (w) { return w === 'Asman' ? 'Asman' : w.toUpperCase(); })
      .replace(/\b(Dan)\b/g, 'dan');
  }
  function openOrg() {
    openModal('<div class="modal-h"><div><h3>Struktur Organisasi</h3><div class="desc" id="orgDesc">PLN UPDL Semarang</div></div>' +
      '<div class="row-gap"><input class="og-cari" id="orgCari" type="search" placeholder="Cari nama atau jabatan…" aria-label="Cari nama atau jabatan">' +
      '<div class="seg" role="group" aria-label="Tampilan struktur"><button type="button" data-ov="peg" aria-pressed="true">Pegawai PLN</button><button type="button" data-ov="ad" aria-pressed="false">Alih Daya</button></div><button class="btn" data-close>Tutup</button></div></div><div id="orgBody"></div>', 'xwide');
    $('orgCari').addEventListener('input', cariOrg);
    var ob = $('orgBody'); if (ob) ob.addEventListener('toggle', function (e) { var d = e.target; if (!d.classList || !d.classList.contains('og-adc') || !d.open || ($('orgCari') && $('orgCari').value)) return; Array.prototype.forEach.call(ob.querySelectorAll('.og-adc[open]'), function (x) { if (x !== d) x.open = false; }); }, true);
    renderOrg();
  }
  function cariOrg() {
    var q = ($('orgCari') && $('orgCari').value || '').trim().toLowerCase(), body = $('orgBody'); if (!body) return;
    Array.prototype.forEach.call(body.querySelectorAll('.og-pc'), function (c) { c.classList.toggle('hit', !!q && c.getAttribute('data-q').indexOf(q) >= 0); });
    Array.prototype.forEach.call(body.querySelectorAll('.og-adc'), function (d) { var m = !q || d.getAttribute('data-q').indexOf(q) >= 0; d.hidden = !m; d.open = !!q && m; });
    Array.prototype.forEach.call(body.querySelectorAll('.og-kat,.og-co'), function (k) { k.hidden = !k.querySelector('.og-adc:not([hidden])'); });
    var f = q && body.querySelector('.og-pc.hit, .og-adc[open]'); if (f) f.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function inisial(n) { var w = String(n).trim().split(/\s+/); return ((w[0] || '?').charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : '')).toUpperCase(); }
  function renderOrg() {
    var O = S.data.org, el = $('orgBody');
    Array.prototype.forEach.call(document.querySelectorAll('[data-ov]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-ov') === S.orgView); });
    if (!el) return;
    if (!O) { el.innerHTML = '<div class="empty">Data struktur organisasi belum terbaca. Pastikan Apps Script sudah versi terbaru dan tab <b>Data - Pegawai</b> ada di spreadsheet.</div>'; return; }
    $('orgDesc').textContent = 'PLN UPDL Semarang' + (O.periode ? ' · data pegawai periode ' + O.periode : '') + ' · bagan disusun dari kolom Atasan Langsung';
    var P = (O.pegawai || []).map(function (r) { return { nama: String(r[0] || '').trim(), jab: String(r[1] || '').trim(), atas: String(r[2] || '').trim(), lvl: String(r[3] || ''), nip: String(r[4] || '').trim() }; }).filter(function (p) { return p.nama || p.jab; });
    var AD = O.alihDaya || [], nS = P.filter(function (p) { return !/FUNGSIONAL/i.test(p.lvl); }).length;
    var sum = '<div class="og-stats"><div><b class="num">' + P.length + '</b><span>pegawai PLN</span></div><div><b class="num">' + nS + '</b><span>struktural</span></div><div><b class="num">' + (P.length - nS) + '</b><span>fungsional</span></div><div><b class="num">' + AD.length + '</b><span>tenaga alih daya</span></div></div>';
    if (S.orgView === 'ad') { el.innerHTML = sum + orgAlihDaya(AD); return cariOrg(); }
    if (!P.length) { el.innerHTML = sum + '<div class="empty">Tab Data - Pegawai masih kosong.</div>'; return; }
    el.innerHTML = sum + bagan2(P) ;
    garisOrg(); setTimeout(garisOrg, 450); muatFoto(); cariOrg();
  }
  /* Bagan bertingkat ala struktur organisasi resmi: foto, nama, NIP, jabatan. Garis digambar setelah tata letak jadi. */
  function bagan2(P) {
    var adaJab = {}; P.forEach(function (p) { adaJab[p.jab.toUpperCase()] = 1; });
    var puncak = P.filter(function (p) { return !adaJab[p.atas.toUpperCase()]; });
    var root = puncak.filter(function (p) { return /MANAGER|GENERAL MANAGER|^-?$/i.test(p.jab) || /^-?$/.test(p.atas); })[0] || puncak[0] || P[0];
    var yatim = puncak.filter(function (p) { return p !== root; });
    function anak(p) { return P.filter(function (q) { return q !== p && (q.atas.toUpperCase() === p.jab.toUpperCase() || (p === root && yatim.indexOf(q) >= 0)); }); }
    var urutAsli = function (a, b) { return P.indexOf(a) - P.indexOf(b); };   // urutan mengikuti baris di tab Data - Pegawai
    var id = 0; P.forEach(function (p) { p.id = 'og' + (id++); });
    function kartu(p, cls, up, putus) {
      var foto = fotoDari(p);
      return '<div class="og-pc og2-c' + (cls ? ' ' + cls : '') + '" data-ogid="' + p.id + '"' + (up ? ' data-up="' + up.id + '"' : '') + (putus ? ' data-putus="1"' : '') + ' data-nip="' + esc(p.nip) + '" data-nama="' + esc(p.nama) + '" data-q="' + esc((p.nama + ' ' + p.jab + ' ' + p.nip).toLowerCase()) + '">' +
        '<span class="og2-f">' + (foto ? '<img src="' + foto + '" alt="">' : '<span class="og2-ini">' + esc(inisial(p.nama)) + '</span>') + '</span>' +
        '<b class="og2-n">' + esc(judulNama(p.nama)) + '</b>' + (p.nip ? '<span class="og2-nip">NIP ' + esc(p.nip) + '</span>' : '') + '<span class="og2-j">' + esc(judulNama(p.jab)) + '</span></div>';
    }
    var direct = anak(root).sort(urutAsli), lanes = direct.filter(function (p) { return anak(p).length; }), staf = direct.filter(function (p) { return !anak(p).length; });
    var sl = staf.slice(0, Math.ceil(staf.length / 2)), sr = staf.slice(Math.ceil(staf.length / 2));
    var h = '<div class="og2"><div class="og2-in"><div class="og2-head"><div><span class="og2-kk">Struktur Organisasi</span><b>PLN UPDL Semarang</b></div><span>' + esc(S.data.org.periode ? 'Periode ' + S.data.org.periode : '') + '<small id="ogFotoSt" class="og2-st">Memuat foto…</small></span></div>' +
      '<div class="og2-apex">' + kartu(root, 'mgr') + '</div><div class="og2-row">';
    h += '<div class="og2-staf">' + sl.map(function (p) { return kartu(p, 'tl', root); }).join('') + '</div>';
    lanes.forEach(function (a) {
      var kids = anak(a).sort(urutAsli), tim = kids.filter(function (k) { return !/FUNGSIONAL/i.test(k.lvl) || anak(k).length; }), fung = kids.filter(function (k) { return tim.indexOf(k) < 0; });
      var bidang = judulNama(a.jab.replace(/^ASMAN\s+/i, '')).replace(/^/, 'Bidang ');
      h += '<section class="og2-lane" style="--k:' + Math.max(tim.length, fung.length, 1) + '"><span class="og2-lb">' + esc(bidang) + '</span>' +
        '<div class="og2-asman">' + kartu(a, 'asman', root) + '</div>' +
        (fung.length ? '<div class="og2-fung">' + fung.map(function (f) { return kartu(f, 'fung', a, true); }).join('') + '</div>' : '') +
        '<div class="og2-tims">' + tim.slice().sort(function (x, y) { return x.nama.localeCompare(y.nama, 'id'); }).map(function (t) {
          var m = anak(t).sort(urutAsli);
          return '<div class="og2-tim">' + kartu(t, 'tl', a) + (m.length ? '<div class="og2-mem">' + m.map(function (x) { return kartu(x, 'of', t); }).join('') + '</div>' : '') + '</div>';
        }).join('') + '</div></section>';
    });
    h += '<div class="og2-staf">' + sr.map(function (p) { return kartu(p, 'tl', root); }).join('') + '</div></div>' +
      '<svg class="og2-svg" aria-hidden="true"></svg></div></div>';
    return h + (yatim.length ? '<div class="warnbox">Atasan langsung tidak ditemukan untuk: ' + yatim.map(function (p) { return esc(judulNama(p.jab)) + ' (atasan tertulis "' + esc(p.atas) + '")'; }).join('; ') + '. Samakan isi kolom Atasan Langsung dengan kolom Jabatan atasannya.</div>' : '');
  }
  /* garis siku dari atasan ke bawahan; garis putus-putus untuk fungsional langsung di bawah Asman */
  function garisOrg() {
    var w = document.querySelector('#orgBody .og2'); if (!w) return;
    var inn = w.querySelector('.og2-in'), svg = w.querySelector('.og2-svg');
    // posisi dihitung dari offset (tidak terpengaruh animasi/zoom jendela), relatif ke .og2-in
    var pos = function (el) { var x = 0, y = 0, e = el; while (e && e !== inn) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight }; };
    var tl1 = inn.querySelector('.og2-tims .og2-c'), lane = inn.querySelector('.og2-lane');
    Array.prototype.forEach.call(inn.querySelectorAll('.og2-staf'), function (sf) { sf.style.paddingTop = tl1 && lane && getComputedStyle(svg).display !== 'none' ? Math.max(0, pos(tl1).y - pos(lane).y) + 'px' : ''; });
    // seluruh bagan diperkecil agar muat selebar jendela (paling kecil 55%, sisanya bisa digulir)
    inn.style.zoom = ''; var muat = w.clientWidth - 2, lebar = inn.scrollWidth;
    if (getComputedStyle(svg).display !== 'none' && lebar > muat) inn.style.zoom = Math.max(0.55, muat / lebar).toFixed(3);
    if (getComputedStyle(svg).display === 'none') return;
    var sw = inn.scrollWidth, sh = inn.scrollHeight;
    svg.setAttribute('width', sw); svg.setAttribute('height', sh); svg.setAttribute('viewBox', '0 0 ' + sw + ' ' + sh);
    var kotak = function (el) { var p = pos(el); return { x: p.x + p.w / 2, t: p.y, b: p.y + p.h }; };
    var kel = {};
    Array.prototype.forEach.call(inn.querySelectorAll('[data-up]'), function (c) { var k = c.getAttribute('data-up') + (c.hasAttribute('data-putus') ? 'p' : ''); (kel[k] = kel[k] || []).push(c); });
    var d1 = '', d2 = '';
    Object.keys(kel).forEach(function (k) {
      var up = inn.querySelector('[data-ogid="' + k.replace(/p$/, '') + '"]'); if (!up) return;
      var U = kotak(up), C = kel[k].map(kotak), putus = /p$/.test(k), d = '', xs = C.map(function (c) { return c.x; });
      var tAtas = Math.min.apply(null, C.map(function (c) { return c.t; }));
      var ym = up.classList.contains('mgr') ? U.b + 21 : putus ? U.b + (tAtas - U.b) / 2 : tAtas - 17;
      if (!putus) d += 'M' + U.x + ' ' + U.b + 'V' + ym;
      d += 'M' + Math.min.apply(null, putus ? xs : xs.concat(U.x)) + ' ' + ym + 'H' + Math.max.apply(null, putus ? xs : xs.concat(U.x));
      C.forEach(function (c) { d += 'M' + c.x + ' ' + ym + 'V' + c.t; });
      if (putus) d2 += d; else d1 += d;
    });
    svg.innerHTML = '<path d="' + d1 + '" class="og2-g"/><path d="' + d2 + '" class="og2-g putus"/>';
  }
  /* foto pegawai: diambil sekali setelah login lewat Apps Script (aksi "foto"), disimpan selama sesi.
     Dicocokkan lewat NIP; bila nama file tanpa NIP, lewat nama (cukup sebagian, mis. "Dadang Aris"). */
  function normNama(t) { return String(t || '').replace(/[^A-Za-z ]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase(); }
  function fotoDari(p) {
    var F = S.foto; if (!F) return '';
    var nip = String(p.nip || '').toUpperCase(); if (nip && F[nip]) return F[nip];
    var N = S.fotoNama || {}, nm = normNama(p.nama), k = Object.keys(N).filter(function (x) { return x && (nm === x || nm.indexOf(x + ' ') === 0 || x.indexOf(nm + ' ') === 0); })[0];
    return k ? F[N[k]] || '' : '';
  }
  function pasangFoto() {
    var ada = 0, total = 0;
    Array.prototype.forEach.call(document.querySelectorAll('#orgBody .og2-c[data-ogid]'), function (c) {
      total++;
      var f = fotoDari({ nip: c.getAttribute('data-nip'), nama: c.getAttribute('data-nama') }), w = c.querySelector('.og2-f'); if (!f || !w) return;
      ada++; var ini = w.querySelector('img') ? '<span class="og2-ini">' + esc(inisial(c.getAttribute('data-nama'))) + '</span>' : w.innerHTML;
      w.innerHTML = '<img src="' + f + '" alt="">';
      w.querySelector('img').onerror = function () { w.innerHTML = ini; };   // gambar rusak → kembali ke inisial, tidak kosong
    });
    var st = document.getElementById('ogFotoSt');
    if (st) st.textContent = S.fotoErr ? 'Foto belum bisa dimuat: ' + S.fotoErr : 'Foto ' + ada + ' dari ' + total + ' pegawai' + (S.fotoLewati && S.fotoLewati.length ? ' · dilewati: ' + S.fotoLewati.join(', ') : '');
  }
  function muatFoto() {
    if (S.foto || S.fotoMuat) { if (S.foto) pasangFoto(); return; }
    S.fotoMuat = true; var s0 = D.sesi();
    D.api({ aksi: 'foto', token: s0 ? s0.token : '' }).then(function (d) {
      S.foto = d.foto || {}; S.fotoNama = d.nama || {}; S.fotoLewati = d.lewati || []; S.fotoErr = '';
      pasangFoto(); garisOrg();
    }).catch(function (e) { S.foto = {}; S.fotoErr = e.message; pasangFoto(); });
  }
  window.addEventListener('resize', function () { if (document.querySelector('#orgBody .og2')) { clearTimeout(garisOrg.t); garisOrg.t = setTimeout(garisOrg, 120); } });
  function orgAlihDaya(AD) {
    if (!AD.length) return '<div class="empty">Tab Data - Alih Daya masih kosong.</div>';
    var KN = { CS: 'Cleaning Service', ADMIN: 'Administrasi', SATPAM: 'Keamanan (Satpam)', TEKNISI: 'Teknisi', DRIVER: 'Pengemudi', OPDIK: 'Operator Pendidikan' };
    var IC = { SATPAM: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/>', CS: '<path d="M4 20h16M7 20V10l5-6 5 6v10M10 20v-5h4v5"/>', TEKNISI: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>', DRIVER: '<rect x="3" y="11" width="18" height="6" rx="2"/><path d="M5 11l2-5h10l2 5M7 17v2M17 17v2"/>', ADMIN: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>', LAIN: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>' };
    function kat(b) { return String(b || 'Lainnya').trim().split(/[\s(]+/)[0].toUpperCase() || 'LAINNYA'; }
    function sub(b, k) { var r = String(b || '').trim().slice(k.length).trim().replace(/^\(|\)$/g, ''); return judulNama(r || b || 'Lainnya'); }
    function n(o) { return Object.keys(o).reduce(function (s, k) { return s + (Array.isArray(o[k]) ? o[k].length : n(o[k])); }, 0); }
    var T = {}; AD.forEach(function (r) { var c = String(r[1] || 'Lainnya').trim(), k = kat(r[2]), b = String(r[2] || 'Lainnya').trim(); T[c] = T[c] || {}; T[c][k] = T[c][k] || {}; (T[c][k][b] = T[c][k][b] || []).push(r); });
    var CW = ['--og-c1', '--og-c2', '--og-c3', '--og-c4'];
    var parts = Object.keys(T).sort(function (a, b) { return n(T[b]) - n(T[a]) || a.localeCompare(b, 'id'); }).map(function (c, ci) {
      var kk = Object.keys(T[c]).sort(function (a, b) { return n(T[c][b]) - n(T[c][a]) || a.localeCompare(b, 'id'); });
      return '<section class="og-co" style="--c:var(' + CW[ci % CW.length] + ')"><header class="og-coh"><span class="og-cdot"></span><h4>' + esc(judulNama(c)) + '</h4><b>' + n(T[c]) + ' orang</b><span class="og-cchips">' + kk.map(function (k) { return '<span>' + esc(KN[k] || judulNama(k)) + ' ' + n(T[c][k]) + '</span>'; }).join('') + '</span></header><div class="og-kats">' +
        kk.map(function (k) {
          var bag = T[c][k], bk = Object.keys(bag).sort(function (a, b) { return bag[b].length - bag[a].length || a.localeCompare(b, 'id'); });
          return '<div class="og-kat" style="--k:' + Math.min(bk.length, 4) + '"><div class="og-kh"><span class="og-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + (IC[k] || IC.LAIN) + '</svg></span><span>' + esc(KN[k] || judulNama(k)) + '</span><b>' + n(bag) + ' orang</b></div><div class="og-ad">' +
            bk.map(function (b) {
              var rows = bag[b].slice().sort(function (x, y) { return String(x[0]).localeCompare(String(y[0]), 'id'); }), lok = {};
              rows.forEach(function (r) { var l = String(r[3] || '').trim(); if (l) lok[l] = (lok[l] || 0) + 1; });
              return '<details class="og-adc" data-q="' + esc((b + ' ' + c + ' ' + rows.map(function (r) { return r[0]; }).join(' ')).toLowerCase()) + '"><summary><span><b>' + esc(sub(b, k)) + '</b><small>' + Object.keys(lok).map(function (l) { return esc(judulNama(l)) + ' ' + lok[l]; }).join(' · ') + '</small></span><span class="og-cnt num">' + rows.length + '</span></summary><ul>' +
                rows.map(function (r) { return '<li>' + esc(judulNama(r[0])) + '<span>' + esc(judulNama(r[3] || '')) + '</span></li>'; }).join('') + '</ul></details>';
            }).join('') + '</div></div>';
        }).join('') + '</div></section>';
    });
    return '<div class="og-adwrap' + (parts.length > 1 ? '' : ' one') + '">' + parts[0] + (parts.length > 1 ? '<div class="og-adside">' + parts.slice(1).join('') + '</div>' : '') + '</div>';
  }

  /* ---------- modals: kelas, HOP, rekap ---------- */
  function barChart(vals, labels, selIdx, unit) {
    var mx = Math.max.apply(null, vals.concat([1])), W = D.lebarSvg(600), H = D.sempit() ? 200 : 229, step = (W - 16) / vals.length, bw = step * 0.618, ih = H - 40;
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img">' + vals.map(function (v, i) {
      var cx = 8 + step * i + step / 2, h = v / mx * ih, y = 14 + ih - h;
      return (v ? '<path class="b' + (i === selIdx ? ' sel' : '') + '" d="M' + (cx - bw / 2) + ' ' + (14 + ih) + 'V' + (y + 4) + 'q0 -4 4 -4h' + (bw - 8) + 'q4 0 4 4V' + (14 + ih) + 'z"><title>' + labels[i] + ': ' + D.fmt(v, 0) + ' ' + unit + '</title></path>' : '') +
        (v ? '<text class="bl num' + (i === selIdx ? ' on' : '') + (v === mx ? ' pen' : '') + '" x="' + cx + '" y="' + (y - 5) + '" text-anchor="middle">' + D.fmt(v, 0) + '</text>' : '') +
        '<text class="ax" x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle">' + (D.sempit() && vals.length > 6 ? String(labels[i]).charAt(0) : labels[i]) + '</text>';
    }).join('') + '</svg>';
  }
  function openKelas() {
    var per = [];
    for (var m = 1; m <= 12; m++) { var a = D.hitungRendiklat(kelas(), S.tahun, m, set()), b = m > 1 ? D.hitungRendiklat(kelas(), S.tahun, m - 1, set()) : { kelas: 0 }; per.push(a.kelas - b.kelas); }
    var r = D.hitungRendiklat(kelas(), S.tahun, S.bulan, set());
    var link = S.data.meta.links && S.data.meta.links.rendiklat && S.data.meta.links.rendiklat[S.tahun];
    openModal('<div class="modal-h"><div><div class="desc">Rendiklat ' + S.tahun + ', status Selesai s.d. ' + namaBulan(S.bulan) + (link ? ' · <a href="' + esc(link) + '" target="_blank" rel="noopener">buka file</a>' : '') + '</div><h3>' + D.fmt(r.kelas, 0) + ' kelas · ' + D.fmt(r.peserta, 0) + ' peserta</h3></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="chart">' + barChart(per, D.BLN3, S.bulan - 1, 'kelas') + '</div>' +
      '<div class="meta"><div><span>Peserta dari Rendiklat</span>' + D.fmt(r.daftar.filter(function (x) { return x.sumber === 'Rendiklat'; }).reduce(function (s, x) { return s + x.peserta; }, 0), 0) + '</div>' +
      '<div><span>Dikoreksi</span>' + r.dikoreksi + ' kelas</div><div><span>Memakai rencana (perkiraan)</span>' + r.pakaiRencana + ' kelas</div><div><span>Tanpa angka peserta</span>' + r.tanpaPeserta + ' kelas</div></div>' +
      '<input class="search" id="kelasQ" type="search" placeholder="Cari judul pembelajaran…" aria-label="Cari judul">' +
      '<div class="tbl-wrap" style="max-height:340px;overflow:auto"><table class="tbl"><thead><tr><th>Judul</th><th>Metode</th><th class="r">Selesai</th><th class="r">Peserta</th><th class="r">Hari kerja</th><th>Sumber</th></tr></thead><tbody id="kelasT"></tbody></table></div><div class="note" id="kelasN"></div>' +
      '<div class="note">Koreksi angka peserta di ' + sheetLink('Google Sheets', 'Koreksi Rendiklat') + '.</div>');
    function fill() {
      var q = ($('kelasQ').value || '').toLowerCase();
      var f = r.daftar.filter(function (x) { return !q || String(x.k.judul).toLowerCase().indexOf(q) >= 0; }).sort(function (a, b) { return b.k.selesai - a.k.selesai; });
      var badge = { 'Rendiklat': '', 'koreksi': '<span class="pill good">koreksi</span>', 'perkiraan': '<span class="pill warn">perkiraan</span>', 'kosong': '<span class="pill bad">kosong</span>' };
      $('kelasT').innerHTML = f.slice(0, 200).map(function (x) {
        var t = x.k.selesai; return '<tr><td>' + esc(x.k.judul) + '</td><td>' + esc(x.k.metode) + '</td><td class="r">' + t.getDate() + ' ' + D.BLN3[t.getMonth()] + '</td><td class="r">' + D.fmt(x.peserta, 0) + '</td><td class="r">' + x.hari + (x.ikut ? '' : ' <span class="pill idle">tidak dihitung</span>') + '</td><td>' + badge[x.sumber] + '</td></tr>';
      }).join('');
      $('kelasN').textContent = f.length > 200 ? 'Menampilkan 200 dari ' + D.fmt(f.length, 0) + ' kelas.' : D.fmt(f.length, 0) + ' kelas';
    }
    $('kelasQ').addEventListener('input', fill); fill();
  }
  function openHop() {
    var p = set(), itH = find(/Tingkat Pelaksanaan Pembelajaran/i);
    var rowsH = '';
    for (var m = 1; m <= 12; m++) {
      var h = hop(S.tahun, m), Bn = D.BULAN[m - 1], kon = itH && konmanAda(Bn) && D.hasData(itH, Bn) ? D.num(itH.real[Bn].v) : null, tgt = itH && konmanAda(Bn) ? D.num(itH.target[Bn].v) : null;
      rowsH += '<tr' + (m === S.bulan ? ' class="cur"' : '') + '><td>' + namaBulan(m) + '</td><td class="r">' + D.fmt(h.orangHariAsli, 0) + '</td><td class="r">' + (h.adj.tambah ? D.fmt(h.adj.tambah, 0) : '–') + '</td><td class="r">' + D.fmt(h.pegawai, 0) + '</td>' +
        '<td class="r"><b>' + D.fmt(h.nilai, 3) + '</b>' + (h.adj.timpa !== null ? ' <span class="pill warn">timpa</span>' : '') + '</td><td class="r">' + D.fmt(tgt, 3) + '</td><td class="r">' + D.fmt(kon, 3) + '</td></tr>';
    }
    var H = hop(S.tahun, S.bulan);
    openModal('<div class="modal-h"><div><div class="desc">Σ (peserta × hari kerja), kelas Selesai, kumulatif ÷ jumlah pegawai</div><h3>Hari Orang Pelatihan ' + S.tahun + '</h3></div><button class="btn" data-close>Tutup</button></div>' +
      '<div class="meta"><div><span>Self Learning</span>' + (p.kecualikanSL ? 'tidak dihitung' : 'dihitung') + '</div><div><span>Hari sebelum 1 Januari</span>' + (p.hitungHariSebelumTahun ? 'dihitung' : 'tidak dihitung') + '</div><div><span>Kelas tanpa realisasi</span>' + (String(p.tanpaRealisasi).indexOf('RENCANA') >= 0 ? 'pakai rencana peserta' : 'diabaikan') + '</div><div><span>Kelas dikoreksi</span>' + H.r.dikoreksi + '</div></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Bulan</th><th class="r">Orang-hari Rendiklat</th><th class="r">Penyesuaian</th><th class="r">Pegawai</th><th class="r">HOP</th><th class="r">Target Konman</th><th class="r">Realisasi Konman</th></tr></thead><tbody>' + rowsH + '</tbody></table></div>' +
      (H.adj.alasan.length ? '<div class="note">Penyesuaian: ' + H.adj.alasan.map(esc).join(' · ') + '</div>' : '') +
      '<div class="note">Aturan diubah di ' + sheetLink('Google Sheets', 'Pengaturan') + '; jumlah pegawai di tab <b>Jumlah Pegawai</b>; penyesuaian di tab <b>Penyesuaian HOP</b>.</div>');
  }
  var REKAP = { l3: ['Rekap L3 Perilaku', 'l3', 'Tanggal Evaluasi'], l4: ['Rekap L4 Kinerja', 'l4', 'Tanggal Evaluasi'], roti: ['Rekap ROTI', 'roti', 'Tanggal'] };

  /* ---------- arti singkatan butir evaluasi (tab Master Evaluasi L1) ---------- */
  function kunciButir(x) { return String(x || '').toLowerCase().replace(/(\d)\s*0f\s*(\d)/, '$1of$2').replace(/[^a-z0-9]/g, ''); }
  var MASTER = null, MASTER_SRC = null;
  function arti(label) {
    var M = S.data && S.data.masterL1;
    if (MASTER_SRC !== M) { MASTER = {}; MASTER_SRC = M; (M || []).forEach(function (r) { MASTER[kunciButir(r[0])] = { singkat: r[0], objek: r[1], aspek: r[2], tanya: r[3] }; }); }
    return MASTER[kunciButir(label)] || null;
  }
  /* "Mat-Sat 1 of 2" + pertanyaannya (kecil di bawah) */
  function butirHtml(label) {
    var a = arti(label);
    return '<b>' + esc(label) + '</b>' + (a ? '<div class="tl-m">' + esc(a.tanya) + '</div>' : '');
  }

  /* ---------- rincian evaluasi dari data mentah ---------- */
  function tglPendek(iso) { var t = D.tgl(iso); return t ? t.getDate() + ' ' + D.BLN3[t.getMonth()] + ' ' + t.getFullYear() : ''; }
  function nilaiKls(v, t) { return v === null || v === undefined ? 'idle' : skala5(v, t).c; }
  function barH(label, v, maks, teksV, warna, judul) {
    return '<div class="r"' + (judul ? ' title="' + esc(judul) + '"' : '') + '><span>' + esc(label) + '</span><span class="t"><i style="width:' + (v === null ? 0 : Math.max(0, Math.min(1, v / maks)) * 100) + '%;background:var(--' + (warna || 'bar') + ')"></i></span><span class="num">' + teksV + '</span></div>';
  }
  function kosongEval(tab) { return '<div class="empty">Belum ada data s.d. ' + namaBulan(S.bulan) + ' ' + S.tahun + '. Tempel hasil tarikan di ' + sheetLink('Google Sheets', tab) + '.</div>'; }
  function judulEval(judul, desc) { return '<div class="modal-h"><div><h3>' + judul + '</h3><div class="desc">' + desc + '</div></div><button class="btn" data-close>Tutup</button></div>'; }
  function pasangTab() {
    Array.prototype.forEach.call($('modalC').querySelectorAll('[data-tab]'), function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call($('modalC').querySelectorAll('[data-tab]'), function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); $(x.getAttribute('data-tab')).hidden = x !== b; });
      });
    });
  }
  function urutPel(L) { return L.slice().sort(function (a, b) { return a.tg < b.tg ? 1 : a.tg > b.tg ? -1 : 0; }); }

  function openKepuasan() {
    var K = ev('kepuasan'), per = ' · s.d. ' + namaBulan(S.bulan) + ' ' + S.tahun;
    if (!K || !K.pelatihan) return openModal(judulEval('Kepuasan Peserta' + per, 'Evaluasi Level 1') + kosongEval('Data - Kepuasan EL1'));
    var t = set().targetL1;
    openModal(judulEval('Kepuasan Peserta' + per, 'Rata-rata ' + D.fmt(K.nilai, 2) + ' dari semua butir (kolom berakhiran -Val tidak dihitung) · ' + D.fmt(K.responden, 0) + ' responden · ' + K.pelatihan + ' pelatihan' + (t ? ' · target ' + D.fmt(t, 2) : '')) +
      '<div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-tab="kA">Per aspek</button><button type="button" role="tab" aria-selected="false" data-tab="kB">Per butir</button><button type="button" role="tab" aria-selected="false" data-tab="kC">Per pelatihan</button></div>' +
      '<div id="kA" class="bars">' + K.aspek.map(function (a) { return barH(a.nama, a.nilai, 5, D.fmt(a.nilai, 2), nilaiKls(a.nilai, t) === 'bad' ? 'bad' : 'bar', D.fmt(a.n, 0) + ' jawaban'); }).join('') + '</div>' +
      '<div id="kB" class="tbl-wrap scroll" hidden><table class="tbl"><thead><tr><th>Objek · aspek</th><th>Butir</th><th class="r">Rata-rata</th><th class="r">Jawaban</th></tr></thead><tbody>' +
        K.butir.map(function (b) { var a = arti(b.label); return '<tr><td>' + esc(a ? a.objek + ' · ' + a.aspek : b.aspek) + '</td><td>' + butirHtml(b.label) + '</td><td class="r ' + nilaiKls(b.nilai, t) + '"><b>' + D.fmt(b.nilai, 2) + '</b></td><td class="r">' + D.fmt(b.n, 0) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div id="kC" class="tbl-wrap scroll" hidden><table class="tbl"><thead><tr><th>Pelatihan</th><th>Selesai</th><th class="r">Responden</th><th class="r">Nilai</th></tr></thead><tbody>' +
        urutPel(K.pel).map(function (x) { return '<tr><td>' + esc(x.judul) + '</td><td>' + tglPendek(x.tg) + '</td><td class="r">' + D.fmt(x.n, 0) + '</td><td class="r ' + nilaiKls(x.nilai, t) + '"><b>' + D.fmt(x.nilai, 2) + '</b></td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="note">Sumber: <b>' + esc(((S.data.meta || {}).sumberEval || {}).kepuasan || 'Data - Kepuasan EL1') + '</b>; pertanyaannya dari tab <b>Master Evaluasi L1</b>. Data per jadwal dibobot jumlah pengisi (P.Isi), jadi "jawaban" = jumlah pengisi.</div>');
    pasangTab();
  }

  function openInstruktur() {
    var I = ev('instruktur'), per = ' · s.d. ' + namaBulan(S.bulan) + ' ' + S.tahun, t = set().targetInstruktur;
    if (!I || !I.instruktur.length) return openModal(judulEval('Penilaian Instruktur' + per, 'Evaluasi Level 1') + kosongEval('Data - Instruktur EL1'));
    var dUmum = I.instruktur.length + ' instruktur · ' + D.fmt(I.penilaian, 0) + ' penilaian · rata-rata ' + D.fmt(I.nilai, 2) + ' (kolom -Val, K. dan Durasi Mengajar tidak dihitung)';
    openModal(judulEval('<span id="insJ">Penilaian Instruktur' + per + '</span>', '<span id="insD">' + esc(dUmum) + '</span>') +
      '<div id="insList" style="display:grid;gap:10px"><div class="tools"><input class="inp" id="insQ" type="search" placeholder="Cari nama instruktur" aria-label="Cari nama instruktur">' +
      '<select class="inp" id="insSort" aria-label="Urutkan" style="max-width:200px"><option value="t">Nilai tertinggi</option><option value="r">Nilai terendah</option><option value="n">Nama A–Z</option><option value="p">Pelatihan terbanyak</option></select></div>' +
      '<div class="tbl-wrap scroll"><table class="tbl"><thead><tr><th>Instruktur</th><th>Tipe</th><th class="r">Pelatihan</th><th class="r">Penilaian</th><th class="r">Nilai</th></tr></thead><tbody id="insBody"></tbody></table></div><div class="note">Klik nama untuk melihat nilai per pelatihan.</div></div>' +
      '<div id="insDet" hidden style="display:grid;gap:10px"></div>');
    function daftar() {
      var q = $('insQ').value.toLowerCase(), so = $('insSort').value;
      var L = I.instruktur.filter(function (x) { return x.nama.toLowerCase().indexOf(q) >= 0; });
      L.sort(function (a, b) { return so === 't' ? (b.nilai || 0) - (a.nilai || 0) : so === 'r' ? (a.nilai || 0) - (b.nilai || 0) : so === 'p' ? b.pel.length - a.pel.length : a.nama.localeCompare(b.nama); });
      $('insBody').innerHTML = L.map(function (x) {
        return '<tr class="klik" tabindex="0" data-ins="' + x.i + '"><td><b>' + esc(x.nama) + '</b></td><td>' + esc(x.tipe) + '</td><td class="r">' + x.pel.length + '</td><td class="r">' + D.fmt(x.n, 0) + '</td><td class="r ' + nilaiKls(x.nilai, t) + '"><b>' + D.fmt(x.nilai, 2) + '</b></td></tr>';
      }).join('') || '<tr><td colspan="5" class="desc">Tidak ada nama yang cocok.</td></tr>';
    }
    function detail(i) {
      var x = I.instruktur.filter(function (o) { return o.i === i; })[0]; if (!x) return;
      $('insJ').textContent = x.nama; $('insD').textContent = (x.tipe ? x.tipe + ' · ' : '') + x.pel.length + ' pelatihan · ' + D.fmt(x.n, 0) + ' penilaian · rata-rata ' + D.fmt(x.nilai, 2);
      $('insDet').innerHTML = '<button class="back" type="button" id="insBack">← Semua instruktur</button>' +
        '<div class="tbl-wrap scroll"><table class="tbl"><thead><tr><th>Pelatihan</th><th>Angkatan</th><th>Selesai</th><th class="r">Penilaian</th><th class="r">Nilai</th></tr></thead><tbody>' +
        urutPel(x.pel).map(function (p) { return '<tr><td>' + esc(p.judul) + '</td><td>' + esc(p.angkatan) + '</td><td>' + tglPendek(p.tg) + '</td><td class="r">' + D.fmt(p.n, 0) + '</td><td class="r ' + nilaiKls(p.nilai, t) + '"><b>' + D.fmt(p.nilai, 2) + '</b></td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div class="sub-h">Rata-rata per butir</div><div class="tbl-wrap scroll"><table class="tbl"><thead><tr><th>Butir</th><th class="r">Rata-rata</th></tr></thead><tbody>' +
        x.butir.filter(function (b) { return b.nilai !== null; }).map(function (b) { return '<tr><td>' + butirHtml(b.label) + '</td><td class="r ' + nilaiKls(b.nilai, t) + '"><b>' + D.fmt(b.nilai, 2) + '</b></td></tr>'; }).join('') + '</tbody></table></div>';
      $('insList').hidden = true; $('insDet').hidden = false;
      $('insBack').addEventListener('click', function () { $('insJ').textContent = 'Penilaian Instruktur' + per; $('insD').textContent = dUmum; $('insDet').hidden = true; $('insList').hidden = false; });
      $('insBack').focus();
    }
    $('insQ').addEventListener('input', daftar); $('insSort').addEventListener('change', daftar); daftar();
    $('insBody').addEventListener('click', function (e) { var tr = e.target.closest('[data-ins]'); if (tr) detail(+tr.getAttribute('data-ins')); });
    $('insBody').addEventListener('keydown', function (e) { var tr = e.target.closest('[data-ins]'); if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); detail(+tr.getAttribute('data-ins')); } });
  }

  function openKsa() {
    var K = ev('ksa'), per = ' · s.d. ' + namaBulan(S.bulan) + ' ' + S.tahun;
    if (!K || !K.pel.length) return openModal(judulEval('Peningkatan KSA' + per, 'Evaluasi Level 2 formatif') + kosongEval('Data - KSA EL2'));
    openModal(judulEval('Peningkatan KSA' + per, 'Rata-rata nilai ' + D.fmt(K.nilai, 1) + ' · hanya peserta Kehadiran = Hadir dan Kelulusan = Lulus (' + D.fmt(K.peserta, 0) + ' dari ' + D.fmt(K.semua, 0) + ' baris)') +
      '<div class="tbl-wrap scroll"><table class="tbl"><thead><tr><th>Pelatihan</th><th>Selesai</th><th class="r">Hadir & Lulus</th><th class="r">Semua peserta</th><th class="r">Rata-rata</th></tr></thead><tbody>' +
      urutPel(K.pel).map(function (x) { return '<tr><td>' + esc(x.judul) + '</td><td>' + tglPendek(x.tg) + '</td><td class="r">' + D.fmt(x.n, 0) + '</td><td class="r">' + D.fmt(x.semua, 0) + '</td><td class="r"><b>' + D.fmt(x.nilai, 1) + '</b></td></tr>'; }).join('') + '</tbody></table></div>');
  }

  function openCc() {
    var C = ev('cc'), per = ' · s.d. ' + namaBulan(S.bulan) + ' ' + S.tahun;
    if (!C || !C.pel.length) return openModal(judulEval('Confidence & Commitment' + per, 'Evaluasi Level 2 sumatif') + kosongEval('Data - C&C EL2'));
    openModal(judulEval('Confidence & Commitment' + per, 'Confidence ' + D.fmt(C.conf, 2) + ' · Commitment ' + D.fmt(C.comm, 2) + ' · skala 1–' + (set().skalaCC || 4) + ' · ' + D.fmt(C.n, 0) + ' pengisian') +
      '<div class="tbl-wrap scroll"><table class="tbl"><thead><tr><th>Pelatihan</th><th>Selesai</th><th class="r">Pengisian</th><th class="r">Confidence</th><th class="r">Commitment</th></tr></thead><tbody>' +
      urutPel(C.pel).map(function (x) { return '<tr><td>' + esc(x.judul) + '</td><td>' + tglPendek(x.tg) + '</td><td class="r">' + D.fmt(x.n, 0) + '</td><td class="r"><b>' + D.fmt(x.conf, 2) + '</b></td><td class="r"><b>' + D.fmt(x.comm, 2) + '</b></td></tr>'; }).join('') + '</tbody></table></div>');
  }

  function openSert() {
    var Se = ev('sertifikat'), bl = namaBulan(S.bulan);
    if (!Se || !Se.total) return openModal(judulEval('Sertifikat · ' + S.tahun, 'Status penerbitan sertifikat') + kosongEval('Data - Sertifikat'));
    var mx = Math.max.apply(null, Se.cnt.concat([1]));
    var warna = function (i) { return i === 0 ? 'good' : i <= 4 ? 'warn' : i <= 6 ? 'bad' : 'idle'; };
    openModal(judulEval('Sertifikat · s.d. ' + bl + ' ' + S.tahun, 'Terbit = status Finish TTE GM, dihitung dari Tgl.Terbit. Yang belum terbit dihitung menurut tanggal selesai pelatihan.') +
      '<div class="tl-sum"><div><b class="num good">' + D.fmt(Se.terbit, 0) + '</b><span>Terbit s.d. ' + bl + '</span></div><div><b class="num">' + D.fmt(Se.bulan, 0) + '</b><span>Terbit di ' + bl + ' saja</span></div>' +
      '<div><b class="num">' + D.fmt(Se.pct * 100, 0) + '% / ' + D.fmt((1 - Se.pct) * 100, 0) + '%</b><span>Terbit / belum terbit (' + D.fmt(Se.total, 0) + ' sertifikat)</span></div></div>' +
      '<div class="sub-h">Jumlah per status</div><div class="bars">' + Se.status.map(function (st, i) { return barH(st, Se.cnt[i], mx, D.fmt(Se.cnt[i], 0), warna(i)); }).join('') + '</div>');
  }

  function openRekap(key) {
    var cfg = REKAP[key]; if (!cfg) return;
    var tbl = S.data[cfg[1]] || [], head = (tbl[0] || []).map(String), rows = D.rekapSampai(tbl, cfg[2], S.tahun, S.bulan);
    openModal('<div class="modal-h"><div><div class="desc">' + S.tahun + ' s.d. ' + namaBulan(S.bulan) + '</div><h3>' + esc(cfg[0]) + ' (' + rows.length + ')</h3></div><button class="btn" data-close>Tutup</button></div>' +
      (rows.length ? '<div class="tbl-wrap" style="max-height:420px;overflow:auto"><table class="tbl"><thead><tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        rows.map(function (r) { return '<tr>' + head.map(function (h) { var v = r[h]; if (h === cfg[2] && r._t) v = r._t.getDate() + ' ' + D.BLN3[r._t.getMonth()] + ' ' + r._t.getFullYear(); else if (typeof v === 'number' && v < 1 && /% Terbit/.test(h)) v = D.pct(v); return '<td>' + esc(typeof v === 'number' ? D.fmt(v) : v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'
        : '<div class="empty">Belum ada data. Isi di ' + sheetLink('Google Sheets', cfg[0]) + ', satu baris per ' + (key === 'l3' ? 'peserta' : 'pelatihan') + '.</div>'));
  }

  /* ---------- modal ---------- */
  var lastFocus = null;
  var G = window.Genie, modalAsal = null, menutup = 0;
  function openModal(html, kelas) {
    var baru = $('modal').hidden || !!menutup;
    menutup = 0; if (G) { G.bersih($('modal')); G.bersih($('modalC')); }
    if ($('modal').hidden) { lastFocus = document.activeElement; modalAsal = G ? G.catat() : null; }
    if (baru) dariMenu = Date.now() - ketukMenu < 1500;
    $('modalC').className = 'modal-c' + (kelas ? ' ' + kelas : ''); $('modalC').innerHTML = html; $('modal').hidden = false;
    hiasKepala(); $('modalC').scrollTop = 0; $('modalC').classList.remove('tergulir');
    var b = $('modalC').querySelector('[data-close]'); if (b) b.focus({ preventScroll: true });
    if (G && modalAsal && baru) { G.pudar($('modal'), true); G.jalan($('modalC'), modalAsal.r || G.balik(modalAsal), true); }
  }
  /* ---------- jendela berlapis: ✕ untuk menutup, ← Kembali ke jendela sebelumnya ---------- */
  var lapisan = [], bukaKini = null, fnKini = null, nHist = 0, abaikanPop = 0, dariMenu = false, ketukMenu = 0;
  // jendela yang dibuka dari menu ☰ adalah lapis kedua: "← Kembali" membuka menu itu lagi
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#mainMenu .mi')) ketukMenu = Date.now(); }, true);
  // garis tipis di bawah kepala jendela saat isinya digulir
  (function () { var mc = document.getElementById('modalC'); if (mc) mc.addEventListener('scroll', function () { mc.classList.toggle('tergulir', mc.scrollTop > 4); }, { passive: true }); })();
  function hiasKepala() {
    var mc = $('modalC'), h = mc.querySelector('.modal-h'); if (!h) return;
    var x = h.querySelector(':scope > [data-close]') || Array.prototype.filter.call(h.querySelectorAll('[data-close]'), function (q) { return /^\s*Tutup\s*$/.test(q.textContent); })[0];
    if (x && x.parentElement !== h) h.appendChild(x);   // tombol tutup yang terselip di baris lain dipindah ke pojok kanan atas
    if (x && !x.classList.contains('m-x')) { x.className = 'm-x'; x.setAttribute('aria-label', 'Tutup'); x.setAttribute('title', 'Tutup'); x.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'; }
    var lama = h.querySelector('.m-back'); if (lama) lama.remove();
    var adaBack = lapisan.length > 0 || dariMenu;
    mc.classList.toggle('ada-back', adaBack);
    if (adaBack) h.insertAdjacentHTML('beforeend', '<button type="button" class="m-back" data-mback aria-label="Kembali" title="Kembali"><span aria-hidden="true">←</span> Kembali</button>');
    aturGulir();
  }
  /* daftar/tabel terpanjang di jendela yang digulir sendiri; grafik & ringkasan di atasnya tetap diam */
  var tGulir = 0;
  function aturGulir() {
    var mc = $('modalC'); if (!mc || $('modal').hidden) return;
    Array.prototype.forEach.call(mc.querySelectorAll('.m-gulir'), function (el) { el.classList.remove('m-gulir'); el.style.maxHeight = ''; });
    if (mc.scrollHeight <= mc.clientHeight + 2) return;
    var cal = null, tg = 0;
    Array.prototype.forEach.call(mc.querySelectorAll('.tbl-wrap, .list, ul, ol, [data-gulir]'), function (el) {
      if (el.closest('.modal-h') || el.parentElement.closest('.m-gulir, .tbl-wrap')) return;
      var t = el.offsetHeight; if (t > tg) { tg = t; cal = el; }
    });
    if (!cal || tg < 200) return;
    var lebih = mc.scrollHeight - mc.clientHeight, sisa = tg - lebih - 4;
    if (sisa < 180) return;   // ruang terlalu sempit (mis. HP kecil): seluruh jendela tetap digulir
    cal.classList.add('m-gulir'); cal.style.maxHeight = sisa + 'px'; mc.scrollTop = 0;
  }
  function jadwalGulir() { clearTimeout(tGulir); tGulir = setTimeout(aturGulir, 60); }
  window.addEventListener('resize', jadwalGulir);
  // ikon di Panduan memakai set ikon yang sama dengan menu
  (function () { var mc = document.getElementById('modalC'); if (mc && window.MutationObserver) new MutationObserver(function () { Array.prototype.forEach.call(mc.querySelectorAll('[data-ik]:empty'), function (e) { e.innerHTML = ikon(e.getAttribute('data-ik')); }); }).observe(mc, { childList: true, subtree: true }); })();
  // grafik di HP digambar sesuai lebar layar: gambar ulang bila lebar layar berubah cukup jauh (mis. HP diputar)
  (function () { var lw = window.innerWidth, t = 0; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () {
    var w = window.innerWidth; if ((w <= 700 || lw <= 700) && Math.abs(w - lw) > 60 && !document.body.classList.contains('pres')) { lw = w; try { renderAll(); } catch (e) { /* abaikan */ } } }, 250); }); })();
  (function () { var mc = document.getElementById('modalC'); if (mc && window.MutationObserver) new MutationObserver(function (r) { if (r.some(function (x) { return x.type === 'childList'; })) jadwalGulir(); }).observe(mc, { childList: true, subtree: true }); })();
  function lapis(f) {
    return function () {
      var a = arguments, m = $('modal');
      if (!m.hidden && !menutup && bukaKini && fnKini !== f) {
        lapisan.push(bukaKini);
        try { history.pushState({ updlModal: 1 }, ''); nHist++; } catch (e) { /* abaikan */ }
      } else if (m.hidden || menutup) {
        lapisan = [];
        try { history.pushState({ updlModal: 1 }, ''); nHist++; } catch (e) { /* abaikan */ }
      }
      bukaKini = function () { f.apply(null, a); }; fnKini = f;
      return f.apply(this, a);
    };
  }
  function kembaliLapis() {
    var prev = lapisan.pop();
    if (!prev) { var keMenu = dariMenu; closeModal(); if (keMenu) setTimeout(function () { var mb = $('menuBtn'); if (mb) mb.click(); }, 280); return; }
    bukaKini = prev; fnKini = null; prev(); hiasKepala();
  }
  // tombol kembali bawaan HP / browser menutup satu lapis jendela
  window.addEventListener('popstate', function () {
    if (abaikanPop > 0) { abaikanPop--; return; }
    if (nHist > 0) nHist--;
    if ($('modal').hidden) return;
    if (lapisan.length || dariMenu) kembaliLapis(); else { nHist = 0; closeModal(true); }
  });
  document.addEventListener('click', function (e) { var ii = e.target.closest && e.target.closest('.info-i'); if (ii) { e.stopPropagation(); ii.classList.toggle('buka'); } }, true);
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-mback]'); if (!b) return;
    e.stopPropagation();
    if (nHist > 0) history.back(); else kembaliLapis();
  }, true);
  function closeModal(dariHistori) {
    if (!dariHistori && nHist > 0) { abaikanPop += 1; var n = nHist; nHist = 0; try { history.go(-n); } catch (e) { abaikanPop = 0; } }
    lapisan = []; bukaKini = null; fnKini = null; var dm = dariMenu; dariMenu = false;
    if ($('modal').hidden || menutup) return;
    var token = menutup = Date.now();
    function selesai() { if (menutup !== token) return; menutup = 0; $('modal').hidden = true; $('modalC').innerHTML = ''; if (G) { G.bersih($('modal')); } if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); }
    if (!G) return selesai();
    G.pudar($('modal'), false); G.jalan($('modalC'), G.balik(modalAsal), false).then(selesai);
  }

  /* ---------- state ---------- */
  function setPeriode(y, m) {
    S.tahun = y; S.bulan = m;
    $('tahunSel').value = String(y);
    $('bulanSel').value = String(m);
    Array.prototype.forEach.call(document.querySelectorAll('.per'), function (e) { e.textContent = namaBulan(m) + ' ' + y; });
    renderAll();
    if (!S.tabSiap) { S.tabSiap = true; pilihTab(S.vt || 'ringkasan'); }   // saat website dibuka selalu mulai dari Ringkasan
    document.dispatchEvent(new CustomEvent('dash:periode'));
  }
  /* Satu bagian yang gagal tidak menghentikan bagian lain */
  /* ---------- ikon garis untuk judul panel & kotak Ringkasan ---------- */
  var IKON = {
    pensil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    centang: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    kalender: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    bulan: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    org: '<rect x="9" y="3" width="6" height="5" rx="1.5"/><rect x="3" y="16" width="6" height="5" rx="1.5"/><rect x="15" y="16" width="6" height="5" rx="1.5"/><path d="M12 8v4M6 16v-2h12v2"/>',
    panah: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8M13 9l3 3-3 3"/>',
    grafik: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    tangga: '<path d="M4 20h16"/><path d="M6 20v-5h3v5"/><path d="M10.5 20v-9h3v9"/><path d="M15 20V6h3v14"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    lapis: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
    perisai: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    ulang: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    toga: '<path d="M2 9l10-5 10 5-10 5L2 9z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
    kelas: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    jam: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    senyum: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 1.5 2.4 2.2 4 2.2s3-.7 4-2.2"/><path d="M9 9.5h.01M15 9.5h.01"/>',
    orang: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    lampu: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    bumi: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    grup: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
    peta: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    meter: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/>',
    waspada: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z"/><path d="M12 8v5M12 16h.01"/>',
    sertifikat: '<circle cx="12" cy="9" r="5"/><path d="M9 13.5L7.5 21l4.5-2.5 4.5 2.5L15 13.5"/>',
    rumah: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    lonceng: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    gir: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    daftar: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8.5 8l1.5 1.5L13 6.5M8.5 14l1.5 1.5 3-3M15 8h1.5M15 14h1.5"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    petir: '<path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12L13 2z"/>'
  };
  function ikon(n) { return IKON[n] ? '<svg class="ik" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + IKON[n] + '</svg>' : ''; }
  var IKON_PANEL = [[/Capaian Kinerja per Bulan/, 'grafik'], [/^Indikator Kinerja/, 'target'], [/^Maturity/, 'lapis'], [/^Kepatuhan/, 'perisai'], [/^Perbaikan/, 'ulang'], [/^Audit Internal/, 'perisai'],
    [/^Pengembangan Pegawai/, 'orang'], [/^Pengembangan Inovasi/, 'lampu'], [/^Isu/, 'bumi'], [/^Pihak/, 'grup'], [/^Peta Risiko/, 'peta'], [/^Key Risk/, 'meter'], [/^Risiko Fraud/, 'waspada']];
  function pasangHoverKet(pn) {
    if (!pn || pn.dataset.kunciKet) return; pn.dataset.kunciKet = 1; {
        // saat disorot: keterangan muncul tanpa mengubah ukuran kartu. Bila ada ruang, isi kartu yang merapat; bila tidak, keterangan melayang di bawah judul
        // saat disorot: keterangan (1 baris) muncul di bawah judul; ruang diambil dari jarak atas & bawah kartu dan jarak antarbaris isi,
        // jadi ukuran kartu tetap, isi tidak tertutup dan tidak ikut turun
        pn.addEventListener('mouseenter', function () {
          var ds = pn.querySelector('.desc-lipat'); if (!ds) return; var tg = pn.offsetHeight;
          pn.style.boxSizing = 'border-box'; pn.style.height = tg + 'px'; pn.classList.add('ket-on'); ds.classList.add('tampil');
          if (pn.scrollHeight > tg + 1) pn.classList.add('rapat');
          var ov = pn.scrollHeight - tg; if (ov > 1) { var pb = parseFloat(getComputedStyle(pn).paddingBottom) || 0; pn.style.paddingBottom = Math.max(2, pb - ov) + 'px'; }
          if (pn.scrollHeight > tg + 1) pn.classList.add('tanpa-cat');   // terakhir: sembunyikan catatan kaki kecil (legenda/catatan) selama keterangan tampil
        });
        pn.addEventListener('mouseleave', function () { var ds = pn.querySelector('.desc-lipat'); pn.style.height = ''; pn.style.paddingBottom = ''; pn.classList.remove('rapat', 'ket-on', 'tanpa-cat'); if (ds) ds.classList.remove('tampil'); });
      }
  }
  function lipatKet() {
    return;   // keterangan kembali tampil di bawah judul (permintaan 18 Nov); tombol ⓘ tidak dipakai
    Array.prototype.forEach.call(document.querySelectorAll('main .card .hint'), function (hn) {
      if (hn.dataset.lipat) return; var h = hn.parentElement.querySelector('h3'); if (!h) return;
      var teks = Array.prototype.filter.call(hn.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
      if (!teks.length) return; hn.dataset.lipat = 1;
      var t = teks.map(function (n) { return n.textContent.trim(); }).join(' ').replace(/[·\s]+$/, '');
      teks.forEach(function (n) { n.remove(); });
      h.insertAdjacentHTML('afterend', '<div class="desc desc-lipat">' + esc(t) + '</div>'); pasangHoverKet(hn.closest('.card'));
      Array.prototype.forEach.call(hn.querySelectorAll('br'), function (x) { x.remove(); });
      if (!h.querySelector('.info-i')) h.insertAdjacentHTML('beforeend', '<button type="button" class="info-i" aria-label="Keterangan" title="' + esc(t) + '"></button>');
    });
    // keterangan di bawah judul dipindah ke tombol ⓘ (tampil saat diketuk/disorot), ala apple.com
    Array.prototype.forEach.call(document.querySelectorAll('main .panel-h .desc, main .gx-p .panel-h .desc'), function (d) {
      var h = d.parentElement && d.parentElement.querySelector('h2, h3'); if (!h || h.querySelector('.info-i')) return;
      h.insertAdjacentHTML('beforeend', '<button type="button" class="info-i" aria-label="Keterangan" title="' + esc(d.textContent.trim()) + '"></button>');
      d.classList.add('desc-lipat');
      pasangHoverKet(d.closest('.panel, .card'));
    });
  }
  (function () { var t = 0, mn = document.querySelector('main'); if (mn && window.MutationObserver) new MutationObserver(function () { clearTimeout(t); t = setTimeout(lipatKet, 80); }).observe(mn, { childList: true, subtree: true }); })();
  function pasangIkonPanel() {
    Array.prototype.forEach.call(document.querySelectorAll('main .panel h2'), function (h) {
      if (h.querySelector('.ik')) return;
      var m = IKON_PANEL.filter(function (x) { return x[0].test(h.textContent.trim()); })[0];
      if (m) { h.insertAdjacentHTML('afterbegin', '<span class="ikb">' + ikon(m[1]) + '</span>'); h.classList.add('ber-ikon'); }
    });
  }
  /* garis tren mini 12 bulan: titik terakhir = bulan terpilih */
  function spark(v, c) {
    var pts = v.map(function (x, i) { return { i: i, x: x }; }).filter(function (p) { return p.x !== null && p.x !== undefined && !isNaN(p.x); });
    if (pts.length < 2) return '';
    var mn = Math.min.apply(null, pts.map(function (p) { return p.x; })), mx = Math.max.apply(null, pts.map(function (p) { return p.x; })), rg = mx - mn || 1;
    var W = 120, H = 30, X = function (i) { return 3 + i / Math.max(1, v.length - 1) * (W - 6); }, Y = function (x) { return H - 4 - (x - mn) / rg * (H - 8); };
    var d = pts.map(function (p, k) { return (k ? 'L' : 'M') + X(p.i).toFixed(1) + ' ' + Y(p.x).toFixed(1); }).join(' ');
    var a = pts[pts.length - 1], area = d + ' L' + X(a.i).toFixed(1) + ' ' + H + ' L' + X(pts[0].i).toFixed(1) + ' ' + H + ' Z';
    return '<svg class="spark ' + c + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path class="sa" d="' + area + '"/><path class="sl" d="' + d + '"/><circle cx="' + X(a.i).toFixed(1) + '" cy="' + Y(a.x).toFixed(1) + '" r="2.6"/></svg>';
  }

  /* ---------- analisis di samping grafik bulanan ---------- */
  function renderCapSide() {
    var el = $('capSide'); if (!el) return;
    var Bn = B(), bl = namaBulan(S.bulan);
    var data = D.BULAN.slice(0, S.bulan).map(function (b, i) { return { m: i + 1, v: konmanAda(b) ? totalSkor(b) : null }; }).filter(function (x) { return x.v !== null; });
    if (!data.length) { el.innerHTML = '<div class="empty">Belum ada data Konman ' + S.tahun + '.</div>'; return; }
    var kini = data.filter(function (x) { return x.m === S.bulan; })[0], lalu = data.filter(function (x) { return x.m < S.bulan; }).pop();
    var rata = data.reduce(function (a, x) { return a + x.v; }, 0) / data.length, capai = data.filter(function (x) { return x.v >= 99.995; }).length;
    var hi = data.reduce(function (a, x) { return x.v > a.v ? x : a; }), lo = data.reduce(function (a, x) { return x.v < a.v ? x : a; });
    var st = status(kini ? kini.v / 100 : null), dl = kini && lalu ? kini.v - lalu.v : null;
    var pg = konmanAda(Bn) ? pengurang(Bn) : 0;
    var ind = konmanAda(Bn) ? K().items.filter(function (it) { return !it.isGroup && !it.pengurang && D.hasData(it, Bn); }).map(function (it) { return { it: it, v: D.capaianItem(it, Bn) }; }).filter(function (x) { return x.v !== null && x.v !== undefined; }) : [];
    var bawah = ind.filter(function (x) { return x.v < 0.9999; }).sort(function (a, b) { return a.v - b.v; }).slice(0, 3);
    var atas = ind.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, 5);
    var baris = function (x) { var s2 = status(x.v); return '<div class="cs-i"><span>' + esc(x.it.pendek) + '</span><b class="num ' + s2.c + '">' + D.fmt(x.v * 100, 0) + '%</b></div>'; };
    el.innerHTML = '<div class="cs-h"><div><span class="sub-h">' + bl + ' ' + S.tahun + '</span><b class="cs-big num ' + st.c + '">' + (kini ? D.fmt(kini.v, 2) : '–') + '</b></div>' +
      '<div class="cs-st"><span class="pill ' + st.c + '">' + st.t + '</span>' + (dl !== null ? '<span class="cs-d ' + (dl >= 0 ? 'good' : 'bad') + '">' + (dl >= 0 ? '▲ +' : '▼ ') + D.fmt(dl, 2) + ' poin vs ' + namaBulan(lalu.m).slice(0, 3) + '</span>' : '') + '</div></div>' +
      '<div class="cs-g">' +
        '<div><b class="num">' + D.fmt(rata, 2) + '</b><span>rata-rata s.d. ' + bl.slice(0, 3) + '</span></div>' +
        '<div><b class="num">' + capai + '<small> / ' + data.length + '</small></b><span>bulan mencapai target</span></div>' +
        '<div><b class="num">' + D.fmt(hi.v, 2) + '</b><span>tertinggi · ' + namaBulan(hi.m) + '</span></div>' +
        '<div><b class="num">' + D.fmt(lo.v, 2) + '</b><span>terendah · ' + namaBulan(lo.m) + '</span></div></div>' +
      '<div class="cs-pg ' + (pg ? 'bad' : 'good') + '">' + (pg ? 'Pengurang kepatuhan ' + bl + ': <b>−' + D.fmt(pg, 2) + ' poin</b>' : 'Tidak ada pengurang kepatuhan ' + bl) + '</div>' +
      '<div class="cs-ind"><div class="sub-h">' + (bawah.length ? 'Indikator di bawah 100%' : 'Indikator tertinggi') + '</div><div class="cs-l">' + (bawah.length ? bawah : atas).map(baris).join('') + '</div></div>' +
      // saat presentasi ada ruang lebih: tampilkan juga indikator tertinggi
      (bawah.length ? '<div class="cs-pres"><div class="sub-h">Indikator tertinggi</div><div class="cs-l">' + ind.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, 5).map(baris).join('') + '</div></div>' : '') +
      '<div class="cs-pres cs-ket">' + ind.filter(function (x) { return x.v >= 0.9999; }).length + ' dari ' + ind.length + ' indikator mencapai target ' + bl + '.</div>';
  }

  /* ---------- Tugas Tim EPMK: siapa perlu memperbarui data / menindaklanjuti apa ---------- */
  var PIC_EPMK = ['TL EPMK', 'OF EPMK', 'ADM EPMK'];
  var PIC_DEF = { KONMAN: 'TL EPMK', KEPATUHAN: 'TL EPMK', KRI: 'TL EPMK', INDIKATOR: 'TL EPMK', PERBAIKAN_TL: 'TL EPMK',
    PEGAWAI: 'ADM EPMK', EL1: 'ADM EPMK', INSTRUKTUR: 'ADM EPMK', KSA: 'ADM EPMK', CC: 'ADM EPMK', SERTIFIKAT: 'ADM EPMK', PERBAIKAN_ISI: 'ADM EPMK', PERBAIKAN_INPUT: 'ADM EPMK',
    RENDIKLAT: 'OF EPMK', L3: 'OF EPMK', L4: 'OF EPMK', ROTI: 'OF EPMK', IDP: 'OF EPMK', INOVASI: 'OF EPMK', PERBAIKAN: 'OF EPMK' };
  function tugasList() {
    var T = (S.data.meta && S.data.meta.tugas) || {}, pic = function (k) { var v = T.pic && T.pic[k]; if (typeof v === 'string') v = v.split(/\s*[,;\/&]\s*/); return v && v.length ? v : [PIC_DEF[k]]; };
    var kini = T.sekarang ? new Date(T.sekarang) : new Date(), hariIni = new Date(kini.getFullYear(), kini.getMonth(), kini.getDate());
    var batas = T.batasHari || 7, tglB = T.batasTanggal || 7, y = S.tahun, out = [];
    var fmtT = function (d) { return d ? d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'; };
    var umurH = function (d) { return d ? Math.max(0, Math.round((hariIni - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5)) : null; };
    // 1. data tarikan berkala: dianggap usang bila data terakhir lebih dari `batas` hari
    function segar(kode, judul, tab, iso, ket, bts) {
      var b = bts || batas, d = iso ? new Date(iso + 'T00:00:00') : null, u = umurH(d);
      var st = d === null ? 'bad' : u > b ? 'bad' : u > b - 2 ? 'warn' : 'good';
      out.push({ pic: pic(kode), jenis: 'Perbarui data', judul: judul, ket: ket, tab: tab, akhir: d, umur: u, st: st,
        status: !d ? 'Belum ada data' : st === 'bad' ? 'Usang ' + u + ' hari' : st === 'warn' ? 'Segera, ' + u + ' hari' : 'Terbaru',
        batas: 'maks. ' + b + ' hari' });
    }
    var E = S.data.eval || {}, SE = (S.data.meta && S.data.meta.sumberEval) || {};
    segar('EL1', 'Tarik data Evaluasi Level 1 (kepuasan)', SE.kepuasan || 'Data - Kepuasan EL1', isoMaks(E.kepuasan), 'Tarik laporan EL1 per jadwal, perbarui file DOC 1 / tab kepuasan.');
    segar('INSTRUKTUR', 'Tarik data penilaian instruktur EL1', 'Data - Instruktur EL1', isoMaks(E.instruktur), 'Tempel tarikan penilaian instruktur.');
    segar('CC', 'Tarik data Evaluasi Level 2 (C&C)', SE.cc || 'Data - C&C EL2', isoMaks(E.cc), 'Tarik laporan EL2 resume, perbarui file DOC 2 / tab C&C.');
    segar('KSA', 'Tarik data KSA Evaluasi Level 2', 'Data - KSA EL2', isoMaks(E.ksa), 'Tempel tarikan nilai pre/post test.');
    segar('SERTIFIKAT', 'Tarik data sertifikat', 'Data - Sertifikat', isoMaks(E.sertifikat), 'Tempel tarikan sertifikat terbit.');
    // masukan peserta (EL1/EL2) yang perlu disalin ke tab Perbaikan Berkelanjutan: patokan tanggal selesai pelatihan terbaru
    var tlTgl = null; D.rows(S.data.tindaklanjut).forEach(function (r) { var t = D.tgl(r['Tgl Selesai']); if (t && t <= kini && (!tlTgl || t > tlTgl)) tlTgl = t; });
    if (tlTgl) segar('PERBAIKAN_INPUT', 'Input masukan peserta ke Perbaikan Berkelanjutan', 'Perbaikan Berkelanjutan', tlTgl.getFullYear() + '-' + ('0' + (tlTgl.getMonth() + 1)).slice(-2) + '-' + ('0' + tlTgl.getDate()).slice(-2), 'Salin komentar/saran peserta EL1 & EL2 terbaru (semua kolom kecuali PIC, Status, Keterangan).', 14);
    else out.push({ pic: pic('PERBAIKAN_INPUT'), jenis: 'Perbarui data', judul: 'Input masukan peserta ke Perbaikan Berkelanjutan', ket: 'Kolom Tgl Selesai belum terisi, jadi kesegaran tidak bisa dihitung. Isi tanggal selesai pelatihan pada tiap masukan.', tab: 'Perbaikan Berkelanjutan', akhir: null, umur: null, st: 'idle', status: 'Tanggal belum diisi', batas: 'maks. 14 hari' });
    segar('L3', 'Perbarui rekap Evaluasi Level 3', 'Rekap L3 Perilaku', isoMaks(S.data.l3), 'Periodik: dicek tiap 30 hari.', 30);
    segar('L4', 'Perbarui rekap Evaluasi Level 4', 'Rekap L4 Kinerja', isoMaks(S.data.l4), 'Periodik: dicek tiap 30 hari.', 30);
    segar('ROTI', 'Perbarui rekap ROTI', 'Rekap ROTI', isoMaks(S.data.roti), 'Periodik: dicek tiap 30 hari.', 30);
    // 2. isian bulanan: bulan M wajib terisi paling lambat tanggal `tglB` bulan berikutnya
    var mWajib = kini.getMonth() + (kini.getDate() > tglB ? 0 : -1), mBerikut = mWajib + 1;   // 1-12 (0 = Desember tahun lalu)
    function bulanan(kode, judul, tab, terakhir, ket) {
      var ok = terakhir >= mWajib, segera = !ok ? false : terakhir < mBerikut && mBerikut <= kini.getMonth() + 1;
      var jatuh = mBerikut <= 12 ? new Date(kini.getFullYear(), mBerikut, tglB) : null, sisa = jatuh ? Math.round((jatuh - hariIni) / 864e5) : null;
      var st = !ok ? 'bad' : segera && sisa !== null && sisa <= 3 ? 'warn' : 'good';
      out.push({ pic: pic(kode), jenis: 'Isi bulanan', judul: judul, ket: ket, tab: tab, akhir: null, akhirTeks: terakhir ? 's.d. ' + namaBulan(terakhir) : 'belum ada', umur: null, st: st,
        status: !ok ? namaBulan(mWajib) + ' belum diisi' : st === 'warn' ? namaBulan(mBerikut) + ' jatuh tempo ' + sisa + ' hari lagi' : 'Lengkap',
        batas: 'tgl ' + tglB + ' bulan berikutnya' });
    }
    var leaves = K().items.filter(function (it) { return !it.isGroup && !it.pengurang; });
    if (kini.getFullYear() === y) {
      bulanan('KONMAN', 'Isi realisasi Kontrak Manajemen', 'Konman ' + y, bulanTerakhir(function (m) { var Bn = D.BULAN[m - 1]; if (!konmanAda(Bn)) return false; var f = leaves.filter(function (it) { return D.hasData(it, Bn); }).length; return f && f >= leaves.length * 0.5; }, 12), 'Kolom REALISASI dan KET bulan berjalan.');
      bulanan('KEPATUHAN', 'Isi nilai kepatuhan bulanan', 'Kepatuhan', bulanTerakhir(function (m) { var Bn = D.BULAN[m - 1]; return kepRows().some(function (x) { return kepVal(x, Bn) !== null; }); }, 12), '0 = patuh; isi pengurang bila ada.');
      bulanan('PEGAWAI', 'Isi jumlah pegawai bulanan', 'Jumlah Pegawai', bulanTerakhir(function (m) { return pegawai(y, m) !== null; }, 12), 'Dipakai untuk menghitung HOP.');
      if (kriRows().length) bulanan('KRI', 'Isi realisasi KRI bulanan', 'file Profil Risiko · tab KRI', bulanTerakhir(function (m) { return kriRows().some(function (k) { var v = k.bulan[m - 1]; return v !== null && v !== undefined && v !== ''; }); }, 12), 'Realisasi tiap Key Risk Indicator.');
    }
    // 3. tindak lanjut dari isi data
    function tindak(kode, judul, n, ket, tab, act, st) { out.push({ pic: pic(kode), jenis: 'Tindak lanjut', judul: judul, ket: ket, tab: tab, akhir: null, umur: null, st: n ? st || 'warn' : 'good', status: n ? D.fmt(n, 0) + ' perlu ditangani' : 'Beres', batas: '—', act: n ? act : null, n: n }); }
    var r = D.hitungRendiklat(kelas(), y, S.bulan, set()), nk = (r.pakaiRencana || 0) + (r.tanpaPeserta || 0);
    tindak('RENDIKLAT', 'Lengkapi realisasi peserta kelas selesai', nk, 'Kelas berstatus Selesai tanpa realisasi peserta. Isi di tab Koreksi Rendiklat atau minta perbaikan di file Rendiklat.', 'Koreksi Rendiklat', 'kelas', nk >= 10 ? 'bad' : 'warn');
    var TLr = tlRows(), tb = TLr.filter(function (x) { return tlStatus(x) === 'Belum Dimulai'; }).length, kos = TLr.filter(function (x) { return !String(x['PIC'] || '').trim() || !String(x['Status'] || '').trim(); }).length;
    tindak('PERBAIKAN_TL', 'Koordinasikan perbaikan berkelanjutan yang belum dimulai', tb, 'Masukan peserta yang perlu tindakan; pantau ke PIC unit terkait.', 'Perbaikan Berkelanjutan', 'tl', tb >= 5 ? 'bad' : 'warn');
    tindak('PERBAIKAN_ISI', 'Lengkapi PIC & Status perbaikan berkelanjutan', kos, 'Jalankan menu Perbaikan Berkelanjutan → Isi PIC & Status otomatis, lalu periksa.', 'Perbaikan Berkelanjutan', 'tl');
    var Bn = B(), bawah = konmanAda(Bn) ? leaves.filter(function (it) { var v = D.hasData(it, Bn) ? D.capaianItem(it, Bn) : null; return v !== null && v !== undefined && v < 0.95; }).length : 0;
    tindak('INDIKATOR', 'Tindak lanjuti indikator Konman di bawah 95%', bawah, 'Siapkan rencana perbaikan untuk indikator ' + namaBulan(S.bulan) + '.', 'Konman ' + y, 'capaian', 'bad');
    if (S.data.inovasi) { var lw = inoRows().filter(function (x) { return x.w[1] === 'bad'; }).length; tindak('INOVASI', 'Perbarui progres inovasi yang lewat target', lw, 'Isi tahap / tanggal realisasi terbaru.', 'Data - Inovasi', 'ino', 'warn'); }
    // 4. tab isian manual tanpa tanggal: pakai waktu ubah terakhir (tercatat sejak dashboard v6)
    function manual(kode, judul, tab, bts) {
      var w = T.ubah && T.ubah[tab] ? new Date(T.ubah[tab]) : null, u = umurH(w);
      out.push({ pic: pic(kode), jenis: 'Perbarui data', judul: judul, ket: 'Waktu ubah terakhir tab ini (tercatat otomatis saat sheet diedit).', tab: tab, akhir: w, umur: u, st: !w ? 'idle' : u > bts ? 'warn' : 'good',
        status: !w ? 'Belum tercatat' : u > bts ? 'Belum diubah ' + u + ' hari' : 'Terbaru', batas: 'maks. ' + bts + ' hari' });
    }
    manual('IDP', 'Perbarui data IDP pegawai', 'Data - IDP', 30);
    manual('INOVASI', 'Perbarui data inovasi', 'Data - Inovasi', 30);
    manual('PERBAIKAN', 'Perbarui status perbaikan berkelanjutan', 'Perbaikan Berkelanjutan', batas);
    out.forEach(function (x) { x.pics = x.pic; x.pic = x.pics.join(' · '); });
    out.forEach(function (x) { if (!x.akhirTeks) x.akhirTeks = x.akhir ? fmtT(x.akhir) + (x.umur !== null ? ' · ' + (x.umur === 0 ? 'hari ini' : x.umur + ' hari lalu') : '') : '—'; });
    var urut = { bad: 0, warn: 1, idle: 2, good: 3 };
    return out.sort(function (a, b) { return (urut[a.st] - urut[b.st]) || PIC_EPMK.indexOf(a.pics[0]) - PIC_EPMK.indexOf(b.pics[0]); });
  }
  function renderTugas() {
    var el = $('tugas'); if (!el || !admin() || !S.data) return;
    var L = tugasList(), f = S.tgF || { pic: '', st: 'perlu' }, T = (S.data.meta && S.data.meta.tugas) || {};
    var hit = function (p) { var X = L.filter(function (x) { return x.pics.indexOf(p) >= 0; }); return { bad: X.filter(function (x) { return x.st === 'bad'; }).length, warn: X.filter(function (x) { return x.st === 'warn'; }).length, ok: X.filter(function (x) { return x.st === 'good'; }).length, n: X.length }; };
    var cards = PIC_EPMK.map(function (p) {
      var h = hit(p), perlu = h.bad + h.warn, pct = h.n ? h.ok / h.n : 0;
      return '<button type="button" class="tg-pic' + (f.pic === p ? ' on' : '') + '" data-st="' + (h.bad ? 'bad' : h.warn ? 'warn' : 'good') + '" data-tgpic="' + p + '">' +
        '<span class="tg-av">' + p.split(' ')[0] + '</span><span class="tg-pn"><b>' + p + '</b><small>' + (perlu ? perlu + ' tugas belum beres' : 'Semua beres') + '</small></span>' +
        '<span class="tg-cnt"><span class="bad" title="Terlambat / usang">' + h.bad + '</span><span class="warn" title="Segera">' + h.warn + '</span><span class="good" title="Beres">' + h.ok + '</span></span>' +
        '<span class="tg-bar"><i style="width:' + (pct * 100).toFixed(0) + '%"></i></span></button>';
    }).join('');
    var tampil = L.filter(function (x) { return (!f.pic || x.pics.indexOf(f.pic) >= 0) && (f.st === 'semua' || (f.st === 'perlu' ? x.st === 'bad' || x.st === 'warn' : x.st === f.st)); });
    var chip = function (k, t, n) { return '<button type="button" class="chip' + (f.st === k ? ' on' : '') + '" data-tgst="' + k + '">' + t + (n !== undefined ? ' <b>' + n + '</b>' : '') + '</button>'; };
    var nBad = L.filter(function (x) { return x.st === 'bad'; }).length, nWarn = L.filter(function (x) { return x.st === 'warn'; }).length;
    el.innerHTML = '<div class="panel tg-head"><div class="panel-h"><div><h2 class="ber-ikon"><span class="ikb">' + ikon('daftar') + '</span>Tugas Tim EPMK</h2>' +
        '<div class="desc">Data yang perlu diperbarui dan hal yang perlu ditindaklanjuti, per PIC. Data tarikan dianggap usang bila lebih dari <b>' + (T.batasHari || 7) + ' hari</b>; isian bulanan jatuh tempo tanggal <b>' + (T.batasTanggal || 7) + '</b> bulan berikutnya.</div></div>' +
        '<span class="pill ' + (nBad ? 'bad' : nWarn ? 'warn' : 'good') + '">' + (nBad ? nBad + ' terlambat' : nWarn ? nWarn + ' segera' : 'Semua beres') + '</span></div>' +
      '<div class="tg-pics">' + cards + '</div></div>' +
      '<div class="panel"><div class="tg-fil"><div class="chips">' + chip('perlu', 'Perlu tindakan', nBad + nWarn) + chip('bad', 'Terlambat', nBad) + chip('good', 'Beres') + chip('semua', 'Semua', L.length) + '</div>' +
        (f.pic ? '<button type="button" class="chip on" data-tgpic="">' + esc(f.pic) + ' ✕</button>' : '') + '</div>' +
      '<div class="tg-list">' + (tampil.length ? tampil.map(function (x) {
        return '<div class="tg-row" data-st="' + x.st + '"><i class="tg-dot" aria-hidden="true"></i><div class="tg-main"><b>' + esc(x.judul) + '</b><span class="tg-ket">' + esc(x.ket) + '</span>' +
          '<span class="tg-meta"><span class="tg-tag">' + esc(x.jenis) + '</span>' + sheetLink(x.tab) + '</span></div>' +
          '<div class="tg-when"><span class="tg-pic-c">' + esc(x.pic) + '</span>' + (x.akhirTeks !== '—' ? '<span>' + esc(x.akhirTeks) + '</span>' : '') + (x.batas !== '—' ? '<small>' + esc(x.batas) + '</small>' : '') + '</div>' +
          '<div class="tg-st"><span class="pill ' + (x.st === 'idle' ? '' : x.st) + '">' + esc(x.status) + '</span>' + (x.act ? '<button type="button" class="btn sm" data-act="' + x.act + '">Lihat</button>' : '') + '</div></div>';
      }).join('') : '<div class="empty">Tidak ada tugas pada saringan ini.</div>') + '</div>' +
      '<div class="tg-leg" aria-label="Arti warna"><b>Arti warna</b><span data-st="bad"><i></i>Merah: terlambat, data usang, atau lewat tenggat</span><span data-st="warn"><i></i>Kuning: segera jatuh tempo atau sedang proses</span><span data-st="good"><i></i>Hijau: beres atau selesai</span><span data-st="idle"><i></i>Abu-abu: belum tercatat atau belum dimulai</span><span data-st="hold"><i></i>Ungu: ditunda (Hold)</span><span data-st="batal"><i></i>Abu-abu coret: dibatalkan</span></div>' +
      '<p class="note tg-cara">Tugas di atas disusun otomatis dari isi data. PIC tiap tugas dan batas waktu bisa diubah di halaman <button type="button" class="lnk" data-vt="pengaturan">Pengaturan</button>.</p></div>' +
      '<div class="panel" id="tgLain"></div>';
    if (window.DashTugasLain) window.DashTugasLain.render();
  }
  function hitungTugas() { if (!admin()) return 0; try { return tugasList().filter(function (x) { return x.st === 'bad'; }).length; } catch (e) { return 0; } }

  /* ---------- navigasi samping (laptop) ---------- */
  var NAV = [['ringkasan', 'Ringkasan', 'rumah', 'Gambaran bulan ini'], ['kinerja', 'Kinerja Unit', 'target', 'Konman, indikator, kepatuhan'], ['maturity', 'Maturity Level', 'tangga', 'Proses bisnis & key element'], ['pembelajaran', 'Rekap Pembelajaran', 'toga', 'Kelas, peserta, HOP'],
    ['evaluasi', 'Evaluasi', 'senyum', 'Level 1–4, ROTI, Sertifikat'], ['perbaikan', 'Perbaikan Berkelanjutan', 'ulang', 'Tindak lanjut & audit internal'], ['sdm', 'SDM & Inovasi', 'lampu', 'IDP dan inovasi'], ['risiko', 'Risiko & Mutu', 'perisai', 'Isu, risiko, KRI, FRA']];
  function renderSidenav() {
    var el = $('sidenav'); if (!el) return;
    el.hidden = false; document.body.classList.add('ada-side');
    var m = (S.data && S.data.meta) || { user: S.user, unit: 'UPDL Semarang' }, t = m.generatedAt ? new Date(m.generatedAt) : null, nT = S.data ? hitungTugas() : 0;
    var item = function (x) { return '<button type="button" class="sn-i" data-vt="' + x[0] + '" aria-selected="' + (S.vt === x[0]) + '"><span class="ikb">' + ikon(x[2]) + '</span><span class="sn-t"><b>' + esc(x[1]) + '</b><small>' + esc(x[3]) + '</small></span></button>'; };
    el.innerHTML = '<div class="sn-brand"><span class="pln-logo"><img src="assets/pln.png" alt="Logo PLN" width="30" height="44"></span><span><b>Dashboard Kinerja</b><small>' + esc(m.unit || 'UPDL Semarang') + '</small></span></div>' +
      '<div class="sn-cap">Menu</div><nav class="sn-nav">' + NAV.map(item).join('') + '</nav>' +
      (admin() ? '<div class="sn-cap">Pemantauan tim</div><nav class="sn-nav"><button type="button" class="sn-i" data-vt="tugas" aria-selected="' + (S.vt === 'tugas') + '"><span class="ikb">' + ikon('daftar') + '</span><span class="sn-t"><b>Tugas Tim EPMK</b><small>Update data &amp; tindak lanjut</small></span>' + (nT ? '<em class="sn-badge">' + nT + '</em>' : '') + '</button>' +
        '</nav>' : '') +
      '<nav class="sn-nav sn-bawah"><button type="button" class="sn-i" data-vt="semua" aria-selected="' + (S.vt === 'semua') + '"><span class="ikb">' + ikon('grid') + '</span><span class="sn-t"><b>Semua bagian</b><small>Tampilan lengkap</small></span></button></nav>' +
      '<div class="sn-nt"><div class="sn-cap">Notulensi</div><nav class="sn-ntg' + (admin() ? '' : ' satu') + '">' +
        (admin() ? '<button type="button" class="sn-i" data-nt="baru" title="Buat notulen rapat baru (format FR.SMT.019)"><span class="ikb">' + ikon('pensil') + '</span><b>Buat baru</b></button>' : '') +
        '<button type="button" class="sn-i" data-nt="riwayat" title="Riwayat notulen &amp; tindak lanjut rapat"><span class="ikb">' + ikon('file') + '</span><b>Riwayat</b></button></nav></div>' +
      '<div class="sn-foot"><button type="button" class="sn-st" data-act="segar"><i class="st ' + (m.source === 'live' ? 'live' : 'snap') + '"></i><span><b>' + (!S.data ? 'Memuat data…' : m.source === 'live' ? 'Data live' : 'Data contoh') + '</b><small>' + (function () { var pt = S.data && perubahanTerakhir(); return pt ? 'Data berubah ' + esc(jamTgl(pt.d)) + (admin() ? '<br>' + esc(pt.nama) + (pt.via ? ' · ' + esc(pt.via) : '') : '') : (t ? 'Diambil ' + esc(jamTgl(t)) : ''); })() + '</small></span></button>' +
      '<div class="sn-user"><span class="av">' + esc(String(m.user || 'U').charAt(0).toUpperCase()) + '</span><span><b>' + esc(m.user || '') + '</b><small>' + (admin() ? 'Admin' : 'Lihat') + '</small></span></div></div>';
    var b = $('vtTugasN'); if (b) { b.hidden = !nT; b.textContent = nT; }
  }

  /* ---------- tampilan bertab + halaman Ringkasan ---------- */
  var VT = { kinerja: ['bulanan', 'banding', 'indikator'], maturity: ['maturity'], pembelajaran: ['ringkasan', 'pemb-grafik', 'rendik-kat', 'rendik-kal', 'rendik-biaya', 'rendik-mutu'], evaluasi: ['evaluasi', 'eval-grafik'], perbaikan: ['perbaikan', 'masukan', 'audit'], sdm: ['pengembangan'], risiko: ['isu', 'risiko', 'kri', 'fraud'] };
  var VT_KEY = 'updl_tab';
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) { /* abaikan */ }
  function tabDari(bagian) { for (var k in VT) if (VT[k].indexOf(bagian) >= 0) return k; return null; }
  function pilihTab(t, gulir) {
    if ((t === 'tugas' || t === 'pengaturan') && !admin()) t = 'ringkasan';
    if (!t || (!VT[t] && t !== 'ringkasan' && t !== 'semua' && t !== 'tugas' && t !== 'pengaturan')) t = 'ringkasan';
    S.vt = t; try { localStorage.setItem(VT_KEY, t); } catch (e) { /* abaikan */ }
    document.body.setAttribute('data-vt', t);
    Array.prototype.forEach.call(document.querySelectorAll('[data-vt]'), function (b) { if (b.tagName === 'BUTTON') b.setAttribute('aria-selected', b.getAttribute('data-vt') === t); });
    Array.prototype.forEach.call(document.querySelectorAll('main [data-bagian]'), function (sec) {
      var bg = sec.getAttribute('data-bagian'); sec.hidden = !(t === 'semua' || (VT[t] && VT[t].indexOf(bg) >= 0));
    });
    $('rgk').hidden = t !== 'ringkasan'; $('tugas').hidden = t !== 'tugas'; if ($('pengaturan')) $('pengaturan').hidden = t !== 'pengaturan';
    if (t === 'tugas') renderTugas();
    if (t === 'pengaturan' && window.DashApp.renderPengaturan) window.DashApp.renderPengaturan();
    if (gulir) window.scrollTo(0, 0);   // tab baru selalu tampil dari data paling atas (HP & desktop)
    if (t === 'semua' || t === 'kinerja') { try { renderChart(); } catch (e) { /* abaikan */ } }
  }
  function renderRingkasan() {
    var el = $('rgk'); if (!el) return;
    var bl = namaBulan(S.bulan), Bn = B(), p = set();
    // 1. capaian kinerja + tren
    var tot = konmanAda(Bn) ? totalSkor(Bn) : null, tv = tot === null ? null : tot / 100, st = status(tv);
    var Bp = S.bulan > 1 ? D.BULAN[S.bulan - 2] : null, totP = Bp && konmanAda(Bp) ? totalSkor(Bp) : null;
    var tren = D.BULAN.map(function (b, i) { return { m: i + 1, v: konmanAda(b) ? totalSkor(b) : null }; });
    var mxT = Math.max.apply(null, [110].concat(tren.map(function (x) { return x.v || 0; })));
    var kalimat = tot === null ? 'Data Kontrak Manajemen ' + bl + ' belum diisi.' :
      (totP !== null ? (tot >= totP ? 'Naik ' : 'Turun ') + D.fmt(Math.abs(tot - totP), 2) + ' poin dari ' + namaBulan(S.bulan - 1) + '. ' : '') + (tot >= 100 ? 'Target 100% terpenuhi.' : 'Kurang ' + D.fmt(100 - tot, 2) + ' poin dari target 100%.');
    var hero = '<div class="rgk-hero ' + st.c + (tot === null ? '' : ' click" tabindex="0" role="button" data-act="capaian" title="Lihat rincian capaian kinerja') + '"><div class="rgk-k"><span class="rgk-lbl">Capaian kinerja · ' + bl + ' ' + S.tahun + '</span>' +
      '<b class="rgk-big num">' + (tot === null ? '–' : D.fmt(tot, 2) + '%') + '</b><span class="pill ' + st.c + '">' + st.t + '</span><p>' + kalimat + '</p></div>' +
      '<div class="rgk-tren" role="img" aria-label="Capaian kinerja per bulan">' + tren.map(function (x) {
        return '<span class="' + (x.m === S.bulan ? 'on ' : '') + (x.v === null ? 'nol' : status(x.v / 100).c) + '" title="' + esc(namaBulan(x.m) + ': ' + (x.v === null ? 'belum ada' : D.fmt(x.v, 2) + '%')) + '">' + (x.v === null ? '' : '<small class="rgk-pv">' + D.fmt(x.v, 0) + (x.m === S.bulan ? '%' : '') + '</small>') + '<i style="height:' + (x.v === null ? '6px' : 'calc((100% - 34px) * ' + Math.max(0.06, x.v / mxT).toFixed(4) + ')') + '"></i><em>' + D.BULAN[x.m - 1].slice(0, 1) + '</em></span>';
      }).join('') + '<b class="rgk-100" style="bottom:calc((100% - 34px) * ' + (100 / mxT).toFixed(4) + ' + 18px)"></b></div></div>';
    // 2. hal yang perlu perhatian (maksimal 3)
    var L = perhatian(), L3 = S.rgkSemua ? L : L.slice(0, 3);
    var ph = !admin() ? '' : '<div class="rgk-ph"><div class="sub-h">Perlu perhatian' + (L.length ? ' · ' + L.length : '') + '</div>' + (L.length ? L3.map(function (x) {
      return '<button type="button" class="ph-i ' + x.c + '"' + (x.act ? ' data-act="' + x.act + '"' : ' data-loncat="' + x.go + '"') + '><i aria-hidden="true"></i><span>' + x.t + '</span><em aria-hidden="true">→</em></button>';
    }).join('') + (L.length > 3 ? '<button type="button" class="rgk-more" data-rgksemua>' + (S.rgkSemua ? 'Ringkas' : 'Lihat semua (' + L.length + ') →') + '</button>' : '') : '<div class="rgk-ok">✓ Tidak ada yang perlu perhatian untuk ' + bl + '.</div>') + '</div>';
    // 3. enam angka kunci
    var T = [];
    var ind = konmanAda(Bn) ? K().items.filter(function (it) { return !it.isGroup && !it.pengurang && D.hasData(it, Bn); }) : [];
    var indOk = ind.filter(function (it) { var v = D.capaianItem(it, Bn); return v !== null && v >= 0.9999; }).length;
    T.push({ vt: 'kinerja', l: 'Indikator Konman', v: ind.length ? indOk + '<small> / ' + ind.length + '</small>' : '–', c: !ind.length ? 'idle' : indOk === ind.length ? 'good' : indOk / ind.length >= 0.8 ? 'warn' : 'bad', s: ind.length ? 'indikator mencapai target' : 'belum ada data' });
    var r = D.hitungRendiklat(kelas(), S.tahun, S.bulan, p), pctP = r.rencanaPeserta ? r.peserta / r.rencanaPeserta : null;
    var pctK = r.terjadwal ? r.kelas / r.terjadwal : null;
    T.push({ vt: 'pembelajaran', l: 'Kelas terlaksana', v: r.kelas ? D.fmt(r.kelas, 0) + '<small> / ' + D.fmt(r.terjadwal, 0) + '</small>' : '–', c: r.kelas ? status(pctK).c : 'idle', s: r.kelas ? D.pct(pctK) + ' dari jadwal · ' + D.fmt(r.peserta, 0) + ' peserta' + (r.pakaiRencana || r.tanpaPeserta ? ' (sebagian perkiraan)' : '') : 'belum ada kelas selesai' });
    var H = hop(S.tahun, S.bulan), itH = find(/Tingkat Pelaksanaan Pembelajaran/i), tgH = itH && konmanAda(Bn) ? D.num(itH.target[Bn].v) : null, hc = H.nilai !== null && tgH ? H.nilai / tgH : null;
    T.push({ vt: 'pembelajaran', l: 'Hari orang pelatihan', v: H.nilai !== null ? D.fmt(H.nilai, 2) : '–', c: status(hc).c, s: tgH ? D.pct(hc) + ' dari target ' + D.fmt(tgH, 2) : 'target belum ada' });
    var Kp = ev('kepuasan'), sk = skala5(Kp ? Kp.nilai : null, p.targetL1);
    T.push({ vt: 'pembelajaran', l: 'Kepuasan peserta', v: Kp ? D.fmt(Kp.nilai, 2) + '<small> / 5</small>' : '–', c: sk.c, s: Kp ? sk.t + ' · ' + D.fmt(Kp.responden, 0) + ' responden' : 'belum ada data' });
    var TLc = { 'Selesai': 0, 'Proses': 0, 'Belum Dimulai': 0, 'OFI': 0 }; tlRows().forEach(function (x) { TLc[tlStatus(x)]++; });
    var perluTL = TLc['Selesai'] + TLc['Proses'] + TLc['Belum Dimulai'], tuntas = perluTL ? TLc['Selesai'] / perluTL : null;
    T.push({ vt: 'kinerja', l: 'Perbaikan berkelanjutan', v: tuntas === null ? '–' : D.fmt(tuntas * 100, 0) + '<small>% tuntas</small>', c: tuntas === null ? 'idle' : TLc['Belum Dimulai'] >= 5 ? 'bad' : TLc['Belum Dimulai'] || TLc['Proses'] ? 'warn' : 'good',
      s: tuntas === null ? 'belum ada data' : D.fmt(TLc['Belum Dimulai'], 0) + ' belum dimulai · ' + D.fmt(TLc['Proses'], 0) + ' proses' });
    var In = ev('instruktur'), si = skala5(In ? In.nilai : null, p.targetInstruktur);
    T.push({ vt: 'pembelajaran', l: 'Penilaian instruktur', v: In ? D.fmt(In.nilai, 2) + '<small> / 5</small>' : '–', c: si.c, s: In ? si.t + ' · ' + D.fmt(In.instruktur.length, 0) + ' instruktur' : 'belum ada data' });
    var bln = []; for (var m = 1; m <= S.bulan; m++) bln.push(m);
    var tr = [
      bln.map(function (m) { var b = D.BULAN[m - 1]; if (!konmanAda(b)) return null; var L2 = K().items.filter(function (it) { return !it.isGroup && !it.pengurang && D.hasData(it, b); }); return L2.length ? L2.filter(function (it) { var v = D.capaianItem(it, b); return v !== null && v >= 0.9999; }).length / L2.length : null; }),
      bln.map(function (m) { var x = D.hitungRendiklat(kelas(), S.tahun, m, p); return x.kelas || null; }),
      bln.map(function (m) { return hop(S.tahun, m).nilai; }),
      bln.map(function (m) { var x = ev('kepuasan', S.tahun, m); return x ? x.nilai : null; }),
      null,
      bln.map(function (m) { var x = ev('instruktur', S.tahun, m); return x ? x.nilai : null; })
    ];
    var IK_T = ['target', 'kelas', 'jam', 'senyum', 'ulang', 'orang'];
    var tgtHop = bln.map(function (m) { var b = D.BULAN[m - 1]; return itH && konmanAda(b) ? D.num(itH.target[b].v) : null; });
    S.rgkInfo = [
      { judul: 'Indikator Konman mencapai target', ket: 'Jumlah indikator Kontrak Manajemen yang capaiannya ≥ 100% di tiap bulan.', satuan: 'indikator', des: 0,
        v: bln.map(function (m) { var b = D.BULAN[m - 1]; if (!konmanAda(b)) return null; return K().items.filter(function (it) { return !it.isGroup && !it.pengurang && D.hasData(it, b) && D.capaianItem(it, b) >= 0.9999; }).length; }),
        maks: ind.length || null, ke: ['indikator', '#indList'], keNama: 'Indikator Kinerja' },
      { judul: 'Kelas terlaksana (kumulatif)', ket: 'Jumlah kelas berstatus Selesai sejak Januari sampai akhir tiap bulan.', satuan: 'kelas', des: 0, v: tr[1], ke: ['ringkasan', '#kpis > .card:nth-child(3)'], keNama: 'Total Kelas (tab Pembelajaran)' },
      { judul: 'Hari Orang Pelatihan', ket: 'Rata-rata hari pelatihan per pegawai, kumulatif sejak Januari. Garis putus-putus = target Konman bulan itu.', satuan: '', des: 2, v: tr[2], target: tgtHop, ke: ['ringkasan', '#kpis [data-act=hop]'], keNama: 'Hari Orang Pelatihan (tab Pembelajaran)' },
      { judul: 'Kepuasan peserta (EL1)', ket: 'Rata-rata nilai kepuasan peserta skala 1–5, kumulatif sejak Januari.', satuan: '/ 5', des: 2, v: tr[3], target: p.targetL1 ? bln.map(function () { return p.targetL1; }) : null, ke: ['ringkasan', '#kpis [data-act=kepuasan]'], keNama: 'Kepuasan Peserta (tab Pembelajaran)' },
      { judul: 'Perbaikan berkelanjutan', ke: ['perbaikan', '#tlBody'], keNama: 'Perbaikan Berkelanjutan (tab Evaluasi)' },
      { judul: 'Penilaian instruktur (EL1)', ket: 'Rata-rata nilai penilaian instruktur skala 1–5, kumulatif sejak Januari.', satuan: '/ 5', des: 2, v: tr[5], target: p.targetInstruktur ? bln.map(function () { return p.targetInstruktur; }) : null, ke: ['ringkasan', '#kpis [data-act=instruktur]'], keNama: 'Penilaian Instruktur (tab Pembelajaran)' }
    ];
    var tiles = '<div class="rgk-t">' + T.map(function (x, i) {
      var sp = tr[i] ? spark(tr[i], x.c) : (i === 4 && perluTL ? '<span class="tl-mini" aria-hidden="true"><i class="good" style="flex:' + TLc['Selesai'] + '"></i><i class="warn" style="flex:' + TLc['Proses'] + '"></i><i class="bad" style="flex:' + TLc['Belum Dimulai'] + '"></i></span>' : '');
      return '<button type="button" class="rgk-tile ' + x.c + '" data-rgk="' + i + '"><span class="rgk-lbl"><span class="ikb">' + ikon(IK_T[i]) + '</span>' + x.l + '</span><span class="rgk-mid"><b class="num">' + x.v + '</b>' + sp + '</span><span class="rgk-s"><i></i>' + x.s + '</span></button>';
    }).join('') + '</div>';
    el.innerHTML = '<div class="rgk-top' + (ph ? '' : ' satu') + '">' + hero + ph + '</div>' + tiles;
  }

  /* detail tren: grafik garis per bulan yang mudah dibaca orang awam, lalu tombol menuju kartu rinciannya */
  function lompatKe(bagian, panel) {
    closeModal();
    var t = tabDari(bagian); if (t && S.vt !== 'semua') pilihTab(t);
    var sec = document.querySelector('main [data-bagian="' + bagian + '"]'); if (!sec) return;
    var el = panel ? document.querySelector(panel) : null, target = el ? (el.matches('.panel, .card') ? el : el.closest('.panel, .card') || el) : sec;
    setTimeout(function () {
      var h = $('top') ? $('top').getBoundingClientRect().height : 0;
      window.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - h - 14), behavior: 'smooth' });
      target.classList.remove('sorot-k'); void target.offsetWidth; target.classList.add('sorot-k');
      setTimeout(function () { target.classList.remove('sorot-k'); }, 2200);
    }, 60);
  }
  function grafikTren(o) {
    var d = o.v.map(function (v, i) { return { m: i + 1, v: v }; }), ada = d.filter(function (x) { return x.v !== null && x.v !== undefined; });
    var tg = (o.target || []).map(function (v, i) { return { m: i + 1, v: v }; }).filter(function (x) { return x.v !== null && x.v !== undefined; });
    var semua = ada.map(function (x) { return x.v; }).concat(tg.map(function (x) { return x.v; })).concat(o.maks ? [o.maks] : []);
    var mx = Math.max.apply(null, semua.concat([0])), mn = Math.min.apply(null, semua.concat([o.maks ? 0 : Infinity]));
    if (!isFinite(mn)) mn = 0;
    var pad = (mx - mn) * 0.15 || 1; mx += pad; mn = Math.max(0, mn - pad);
    if (!o.des) { mn = Math.floor(mn); var st = Math.max(1, Math.ceil((mx - mn) / 4)); mx = mn + st * 4; }   // sumbu bilangan bulat tanpa label kembar
    var W = D.lebarSvg(680), H = D.sempit() ? 220 : 260, L = 40, R = 16, T = 22, B = 30, n = 12, X = function (m) { return L + (m - 0.5) * (W - L - R) / n; }, Y = function (v) { return T + (1 - (v - mn) / (mx - mn || 1)) * (H - T - B); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="tren-svg" role="img" aria-label="' + esc(o.judul) + ' per bulan">';
    for (var g = 0; g <= 4; g++) { var gv = mn + (mx - mn) * g / 4; s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(gv) + '" y2="' + Y(gv) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (Y(gv) + 4) + '" text-anchor="end">' + D.fmt(gv, o.des ? 1 : 0) + '</text>'; }
    if (tg.length) s += '<path class="tgt" d="' + tg.map(function (x, k) { return (k ? 'L' : 'M') + X(x.m) + ' ' + Y(x.v); }).join(' ') + '"/><text class="tgt-l" x="' + (W - R) + '" y="' + (Y(tg[tg.length - 1].v) - 6) + '" text-anchor="end">Target</text>';
    if (o.maks) s += '<line class="tgt" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(o.maks) + '" y2="' + Y(o.maks) + '"/><text class="tgt-l" x="' + (W - R) + '" y="' + (Y(o.maks) - 6) + '" text-anchor="end">Semua (' + o.maks + ')</text>';
    if (ada.length > 1) s += '<path class="tl-a" d="' + ada.map(function (x, k) { return (k ? 'L' : 'M') + X(x.m) + ' ' + Y(x.v); }).join(' ') + ' L' + X(ada[ada.length - 1].m) + ' ' + (H - B) + ' L' + X(ada[0].m) + ' ' + (H - B) + ' Z"/>';
    if (ada.length > 1) s += '<path class="tl-l" d="' + ada.map(function (x, k) { return (k ? 'L' : 'M') + X(x.m) + ' ' + Y(x.v); }).join(' ') + '"/>';
    ada.forEach(function (x, k) {
      var naik = k ? x.v - ada[k - 1].v : 0, baik = o.turunBaik ? naik < 0 : naik > 0, kls = !k || !naik ? '' : baik ? 'up' : 'dn';
      s += '<circle class="tl-p ' + (x.m === S.bulan ? 'on ' : '') + kls + '" cx="' + X(x.m) + '" cy="' + Y(x.v) + '" r="' + (x.m === S.bulan ? 6 : 4.5) + '"><title>' + namaBulan(x.m) + ': ' + D.fmt(x.v, o.des) + '</title></circle>' +
        '<text class="tl-v' + (x.m === S.bulan ? ' on' : '') + (x.v === Math.max.apply(null, ada.map(function (q) { return q.v; })) || x.v === Math.min.apply(null, ada.map(function (q) { return q.v; })) ? ' pen' : '') + '" x="' + X(x.m) + '" y="' + (Y(x.v) - 11) + '" text-anchor="middle">' + D.fmt(x.v, o.des) + '</text>';
    });
    for (var m = 1; m <= 12; m++) s += '<text class="ax' + (m === S.bulan ? ' on' : '') + '" x="' + X(m) + '" y="' + (H - 9) + '" text-anchor="middle">' + (D.sempit() ? D.BLN3[m - 1].charAt(0) : D.BLN3[m - 1]) + '</text>';
    return s + '</svg>';
  }
  function openTren(i) {
    var o = (S.rgkInfo || [])[i]; if (!o) return;
    if (!o.v) return lompatKe(o.ke[0], o.ke[1]);
    var ada = o.v.map(function (v, k) { return { m: k + 1, v: v }; }).filter(function (x) { return x.v !== null && x.v !== undefined; });
    var kal = 'Belum ada data per bulan.';
    if (ada.length) {
      var a = ada[0], z = ada[ada.length - 1], hi = ada.reduce(function (p, x) { return (o.turunBaik ? x.v < p.v : x.v > p.v) ? x : p; }), lo = ada.reduce(function (p, x) { return (o.turunBaik ? x.v > p.v : x.v < p.v) ? x : p; });
      var lalu = ada.length > 1 ? ada[ada.length - 2] : null, dl = lalu ? z.v - lalu.v : 0, baik = o.turunBaik ? dl < 0 : dl > 0;
      kal = '<b>' + namaBulan(z.m) + ': ' + D.fmt(z.v, o.des) + (o.satuan ? ' ' + o.satuan : '') + '</b>' +
        (lalu ? (dl === 0 ? ', sama dengan ' : baik ? ', <span class="good">membaik</span> dari ' : ', <span class="bad">memburuk</span> dari ') + namaBulan(lalu.m) + ' (' + D.fmt(lalu.v, o.des) + ')' : '') + '. ' +
        (ada.length > 2 ? 'Terbaik di ' + namaBulan(hi.m) + ' (' + D.fmt(hi.v, o.des) + '), ' + (o.turunBaik ? 'terburuk' : 'terendah') + ' di ' + namaBulan(lo.m) + ' (' + D.fmt(lo.v, o.des) + ').' : '') +
        (a.m !== z.m ? ' Sejak ' + namaBulan(a.m) + ': ' + D.fmt(a.v, o.des) + ' → ' + D.fmt(z.v, o.des) + '.' : '');
    }
    openModal('<div class="modal-h"><div><div class="desc">Tren ' + S.tahun + ' · s.d. ' + namaBulan(S.bulan) + '</div><h3>' + esc(o.judul) + '</h3></div><button class="btn" data-close>Tutup</button></div>' +
      '<p class="tren-kal">' + kal + '</p><div class="tren-wrap">' + grafikTren(o) + '</div>' +
      '<div class="legend"><span><i class="lg-up"></i>membaik dari bulan sebelumnya</span><span><i class="lg-dn"></i>memburuk</span><span><i class="lg-on"></i>bulan terpilih</span></div>' +
      '<p class="note">' + esc(o.ket) + '</p>' +
      '<div><button class="btn btn-p" type="button" data-lompat="' + o.ke[0] + '|' + o.ke[1] + '">Lihat rincian di kartu ' + esc(o.keNama) + ' →</button></div>', 'tren');
  }

  window.addEventListener('beforeprint', function () {
    if (S.vtCetak) return; S.vtCetak = S.vt || 'semua';
    Array.prototype.forEach.call(document.querySelectorAll('main [data-bagian]'), function (sec) { sec.hidden = false; });
    try { renderChart(); } catch (e) { /* abaikan */ }
  });
  window.addEventListener('afterprint', function () { var t = S.vtCetak; S.vtCetak = null; if (t) pilihTab(t); });
  function renderAll() {
    if (!S.data) return;   // belum login / data belum dimuat (mis. layar diputar di halaman login)
    setTimeout(function () { if (window.innerWidth > 1000 && !document.body.classList.contains('pres')) try { renderChart(); } catch (e) { /* abaikan */ } }, 0);
    var gagal = [];
    try { pasangIkonPanel(); } catch (e) { /* abaikan */ }
    [['Navigasi', renderSidenav], ['Ringkasan', renderRingkasan], ['Tugas', function () { if (S.vt === 'tugas') renderTugas(); }], ['Perlu perhatian', renderPerhatian], ['Kartu utama', renderKpis], ['Evaluasi', renderMinis], ['Grafik bulanan', renderChart], ['Analisis capaian', renderCapSide], ['Indikator', renderInd], ['Kepatuhan', renderKep],
     ['Tindak lanjut', renderTL], ['Audit internal', function () { if (window.DashAudit) window.DashAudit.render(); }], ['Masukan peserta', function () { if (window.DashKomentar) window.DashKomentar.render(); }], ['Banding tahun lalu', function () { if (window.DashBanding) window.DashBanding.render(); }], ['Rendiklat rinci', function () { if (window.DashRendik) window.DashRendik.render(); }], ['Maturity', renderMl], ['IDP', renderIdp], ['Inovasi', renderIno], ['Peta risiko', renderRisk], ['KRI', renderKri], ['FRA', renderFra], ['Isu', renderIsu], ['Pihak berkepentingan', renderPihak], ['Struktur organisasi', renderOrg], ['Grafik tren', function () { if (window.DashApp.renderGrafik) window.DashApp.renderGrafik(); }]].forEach(function (x) {
      try { x[1](); } catch (e) { gagal.push(x[0]); if (window.console) console.error(x[0], e); }
    });
    var w = $('warn'), id = 'warnRender', ada = $(id);
    if (ada) ada.remove();
    if (!gagal.length && !w.textContent.trim()) w.hidden = true;
    if (gagal.length) {
      var d = document.createElement('div'); d.id = id;
      d.innerHTML = 'Bagian ' + gagal.map(esc).join(', ') + ' tidak bisa ditampilkan. Tekan <b>Muat ulang</b> di browser (Ctrl+Shift+R / Cmd+Shift+R) untuk memuat versi terbaru website.';
      w.hidden = false; w.className = 'warnbox'; w.appendChild(d);
    }
  }

  function tahunTersedia(d) {
    var ys = {};
    Object.keys(d.konman || {}).forEach(function (y) { ys[y] = 1; });
    Object.keys(d.rendiklat || {}).forEach(function (y) { ys[y] = 1; });
    D.rows(d.pegawai).forEach(function (r) { if (/^\d{4}$/.test(String(r['Tahun']).trim())) ys[String(r['Tahun']).trim()] = 1; });
    var out = Object.keys(ys).map(Number).sort(); return out.length ? out : [new Date().getFullYear()];
  }
  function bulanBawaan(y) {
    var kk = S.cache.konman[y], last = null;
    if (kk) {
      var leaves = kk.items.filter(function (it) { return !it.isGroup && !it.pengurang; });
      kk.months.forEach(function (Bn) { var f = leaves.filter(function (it) { return D.hasData(it, Bn); }).length; if (f && f >= leaves.length * 0.5) last = D.BULAN.indexOf(Bn) + 1; });
    }
    if (last) return last;
    var now = new Date(); return now.getFullYear() === y ? now.getMonth() + 1 : 12;
  }

  function boot(data) {
    S.data = data; document.body.classList.remove('memuat');
    S.cache = { konman: {}, kelas: {} };
    Object.keys(data.konman || {}).forEach(function (y) { S.cache.konman[y] = D.parseKonman(data.konman[y]); });
    Object.keys(data.rendiklat || {}).forEach(function (y) { S.cache.kelas[y] = D.parseRendiklat(data.rendiklat[y], data.koreksi); });
    var m = data.meta || {};
    if (m.peran) aturPeran(m.peran, m.user);
    if (m.judul) { $('judul').textContent = m.judul; document.title = m.judul; }
    if (m.links && m.links.data) $('sheetBtn').href = m.links.data;
    var badge = $('srcBadge');
    if (m.dariSimpanan && !m.stale) { badge.className = 'badge snap'; badge.textContent = 'Memperbarui data…'; }
    else if (m.source === 'live' && !m.stale) { badge.className = 'badge live'; badge.textContent = 'Terhubung ke database'; }
    else if (m.stale) { badge.className = 'badge err'; badge.textContent = 'Data tersimpan (gagal memuat ulang)'; }
    else { badge.className = 'badge snap'; badge.textContent = 'Data belum terhubung'; }
    var t = m.generatedAt ? new Date(m.generatedAt) : null;
    var pt0 = perubahanTerakhir(); $('srcInfo').textContent = (m.unit ? m.unit + ' · ' : '') + (pt0 ? 'data berubah ' + jamTgl(pt0.d) + (admin() ? ' (' + pt0.nama + ')' : '') : t ? 'diambil ' + jamTgl(t) : '');
    var w = [];
    if (m.source !== 'live') w.push(esc(m.reason || 'Data tidak terhubung ke Google Sheets.'));
    if (m.stale) w.push('Gagal memuat data terbaru: ' + esc(m.stale));
    (data.warnings || []).forEach(function (x) { w.push(esc(x)); });
    $('warn').hidden = !w.length; $('warn').className = 'warnbox'; $('warn').innerHTML = w.join('<br>');

    var years = tahunTersedia(data);
    $('tahunSel').innerHTML = years.map(function (y) { return '<option value="' + y + '">' + y + '</option>'; }).join('');
    var opts = D.BULAN.map(function (b, i) { return '<option value="' + (i + 1) + '">' + D.cap(b) + '</option>'; }).join('');
    $('bulanSel').innerHTML = opts;
    if (!S.tahun || years.indexOf(S.tahun) < 0) { S.tahun = years[years.length - 1]; S.bulan = bulanBawaan(S.tahun); }
    if (!S.riskView) S.riskView = /inheren/i.test(data.risiko && data.risiko.tampilan) ? 'inheren' : /residu/i.test(data.risiko && data.risiko.tampilan) ? 'residual' : 'target';
    setPeriode(S.tahun, S.bulan);
    $('footNote').textContent = 'Sumber: Konman, Rendiklat, MLI Probis, dan Profil Risiko';
    if (m.source === 'live' && !m.stale) setTimeout(pengingatAdmin, 350);
    if (!S.sudahAtas) { S.sudahAtas = true; window.scrollTo(0, 0); }
  }

  /* Pop-up pengingat untuk Admin: sekali tiap login, berisi tugas tim yang terlambat / segera jatuh tempo */
  function pengingatAdmin() {
    if (!admin() || !S.data) return;
    var s0 = D.sesi(), kunci = 'updl_ingat_' + (s0 ? s0.token : '');
    try { if (sessionStorage.getItem(kunci)) return; sessionStorage.setItem(kunci, '1'); } catch (e) { /* abaikan */ }
    try { if (localStorage.getItem('updl_ingat_off') === new Date().toDateString()) return; } catch (e) { /* abaikan */ }
    if (!$('modal').hidden) return;
    var L = tugasList().filter(function (x) { return x.st === 'bad' || x.st === 'warn'; });
    var jam = new Date().getHours(), sapa = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
    var nB = L.filter(function (x) { return x.st === 'bad'; }).length, nW = L.length - nB;
    var Q = cekKualitas().filter(function (q) { return q.rows.length; });
    var per = PIC_EPMK.map(function (p) {
      var X = L.filter(function (x) { return x.pics.indexOf(p) >= 0; }); if (!X.length) return '';
      return '<div class="ig-pic"><div class="ig-pic-h"><span class="tg-av">' + p.split(' ')[0] + '</span><b>' + p + '</b><small>' + X.length + ' tugas</small></div><ul class="ig-ul">' +
        X.map(function (x) { var u = linkTugas(x.tab); return '<li data-st="' + x.st + '"><i></i><span><b>' + esc(x.judul) + '</b><small>' + esc(x.status) + (x.tab ? ' · ' + esc(x.tab) : '') + '</small></span>' +
          (u ? '<a class="ig-go" href="' + esc(u) + '" target="_blank" rel="noopener" title="Buka ' + esc(x.tab) + '">Buka ↗</a>' : '') + '</li>'; }).join('') + '</ul></div>';
    }).join('');
    openModal('<div class="modal-h"><div><div class="desc">' + sapa + ', ' + esc(S.user || 'Admin') + ' · ' + new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }) + '</div><h3>' + (L.length || Q.length ? 'Yang perlu dikerjakan hari ini' : 'Semua tugas tim & data beres') + '</h3></div><button class="btn" data-close>Tutup</button></div>' +
      (L.length || Q.length ? '<div class="ig-sum"><span class="pill bad">' + nB + ' terlambat</span><span class="pill warn">' + nW + ' segera</span>' + (Q.length ? '<span class="pill bad">' + Q.length + ' masalah data</span>' : '') + '</div><div class="ig-list">' + per +
        (Q.length ? '<div class="ig-pic ig-q"><div class="ig-pic-h"><span class="tg-av">!</span><b>Kualitas data</b><small>' + Q.length + ' temuan · klik untuk lihat baris & perbaiki</small></div>' + daftarKualitasHtml(Q) + '</div>' : '') + '</div>' :
        '<p class="desc">Tidak ada data yang usang atau isian yang terlambat. Terima kasih!</p>') +
      '<div class="ig-aksi"><label class="ig-off"><input type="checkbox" id="igOff"> Jangan tampilkan lagi hari ini</label>' +
      (L.length ? '<button type="button" class="btn primary" id="igBuka">Buka Tugas Tim EPMK</button>' : '') + '<button type="button" class="btn" data-close>Nanti saja</button></div>', 'ingat');
  }
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'igOff') { try { if (e.target.checked) localStorage.setItem('updl_ingat_off', new Date().toDateString()); else localStorage.removeItem('updl_ingat_off'); } catch (x) { /* abaikan */ } } });
  document.addEventListener('click', function (e) { if (e.target && e.target.id === 'igBuka') { var c = document.querySelector('#modal [data-close]'); if (c) c.click(); S.tgF = { pic: '', st: 'perlu' }; pilihTab('tugas', true); } });

  /* ---------- login & peran ---------- */
  function aturPeran(peran, user) {
    S.user = user || S.user;
    S.peran = peran === 'admin' ? 'admin' : 'lihat';
    document.body.classList.toggle('peran-admin', S.peran === 'admin');
    $('who').textContent = (user ? user + ' · ' : '') + (S.peran === 'admin' ? 'Admin' : 'Akun Lihat');
    $('avatar').textContent = (user || 'U').charAt(0).toUpperCase();
  }
  function tampilLogin(pesan) {
    S.vt = null; if (window.DashApp && window.DashApp.resetPengaturan) window.DashApp.resetPengaturan();
    if ($('sidenav')) { $('sidenav').hidden = true; document.body.classList.remove('ada-side'); }
    S.data = null; S.cache = null; S.tahun = null; S.bulan = null; S.riskOn = null;
    document.body.classList.remove('peran-admin');
    Array.prototype.forEach.call(document.querySelectorAll('.modal'), function (m) { m.hidden = true; });
    $('app').hidden = true; $('loginGate').hidden = false;
    $('loginErr').hidden = !pesan; $('loginErr').textContent = pesan || '';
    $('uPass').value = ''; setTimeout(function () { ($('uName').value ? $('uPass') : $('uName')).focus(); }, 30);
  }
  document.addEventListener('click', function (e) {
    var m = e.target.closest && e.target.closest('#lgMata'); if (!m) return;
    var i = $('uPass'), lihat = i.type === 'password'; i.type = lihat ? 'text' : 'password';
    m.classList.toggle('on', lihat); m.setAttribute('aria-label', lihat ? 'Sembunyikan password' : 'Tampilkan password'); i.focus();
  });
  function tampilApp() { $('loginGate').hidden = true; $('app').hidden = false; window.scrollTo(0, 0); }
  /* label perangkat untuk tab Log Login (tanpa data pribadi): jenis perangkat + browser */
  function perangkat() {
    var ua = navigator.userAgent || '', jenis = /iPad|Tablet/i.test(ua) ? 'Tablet' : /Mobi|iPhone|Android/i.test(ua) ? 'HP' : 'Komputer';
    var br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser lain';
    return jenis + ' · ' + br;
  }
  function keluar(pesan) {
    var s0 = D.sesi(); if (s0) D.api({ aksi: 'keluar', token: s0.token }).catch(function () {});
    D.hapusSesi(); tampilLogin(pesan);
    if (!pesan) toast('Anda sudah keluar. Data dihapus dari browser ini.');
  }
  $('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var u = $('uName').value.trim(), pw = $('uPass').value;
    $('uName').classList.toggle('err', !u); $('uPass').classList.toggle('err', !pw);
    if (!u || !pw) { $('loginErr').hidden = false; $('loginErr').textContent = 'Isi username dan password.'; return; }
    var b = $('loginBtn'); b.disabled = true; b.textContent = 'Memeriksa…'; $('loginErr').hidden = true;
    D.api({ aksi: 'login', username: u, password: pw, perangkat: perangkat() }).then(function (d) {
      D.simpanSesi({ token: d.token, user: d.user, peran: d.peran, exp: Date.now() + (d.berlakuDetik || 21600) * 1000 - 60000 });
      $('uPass').value = ''; aturPeran(d.peran, d.user); tampilApp(); return load();
    }).catch(function (er) { $('loginErr').hidden = false; $('loginErr').textContent = er.message; $('uPass').select(); })
      .then(function () { b.disabled = false; b.textContent = 'Masuk'; });
  });
  $('logoutBtn').addEventListener('click', function () { keluar(); });

  /* selama data pertama belum datang: tampilkan kerangka tata letak baru, bukan panel kosong */
  /* layar memuat: sapaan + langkah proses */
  var SAPA_PANGGIL = { admin: '', lihat: '' };
  function sapaan() {
    var j = new Date().getHours(), w = j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 18 ? 'Selamat sore' : 'Selamat malam';
    var se = D.sesi(), p = se && se.peran === 'admin' ? SAPA_PANGGIL.admin : SAPA_PANGGIL.lihat;
    return w + (p ? ', ' + p : '') + '!';
  }
  var langkahT = null;
  function mulaiLangkah() {
    var el = $('skLangkah'), pr = $('skProg'), sp = $('skSapa'); if (!el) return;
    if (sp) sp.textContent = sapaan();
    el.textContent = 'Admin sedang menyusun data & grafik untukmu…';
    clearInterval(langkahT); var n = 12; if (pr) pr.style.width = n + '%';
    langkahT = setInterval(function () { n = Math.min(n + (92 - n) * 0.25, 92); if (pr) pr.style.width = n + '%'; if (n > 91) clearInterval(langkahT); }, 700);
  }
  function tampilMemuat() {
    document.body.classList.add('memuat'); mulaiLangkah();
    if (!S.vt) { S.vt = 'ringkasan'; document.body.setAttribute('data-vt', S.vt); }
    try { renderSidenav(); } catch (e) { /* abaikan */ }
  }
  function load() {
    $('srcBadge').className = 'badge snap'; $('srcBadge').textContent = 'Memuat data…';
    if (!S.data) tampilMemuat();
    var ambil = D.loadData();   // ambil data terbaru, sementara itu tampilkan simpanan terakhir di browser
    D.dataTersimpan().then(function (c) { if (c && !S.data) { try { boot(c); } catch (x) { /* abaikan */ } } });
    return ambil.then(boot).catch(function (e) {
      if (e.login) { D.hapusSesi(); return tampilLogin(e.message === 'Silakan masuk.' ? '' : e.message); }
      $('srcBadge').className = 'badge err'; $('srcBadge').textContent = 'Gagal memuat';
      $('warn').hidden = false; $('warn').className = 'warnbox'; $('warn').textContent = 'Data tidak bisa dimuat: ' + (e.message || e);
    });
  }
  /* ---------- events ---------- */
  $('tahunSel').addEventListener('change', function (e) { if (!S.data) return; var y = +e.target.value; setPeriode(y, S.cache.konman[y] ? bulanBawaan(y) : S.bulan); });
  $('bulanSel').addEventListener('change', function (e) { if (!S.data) return; setPeriode(S.tahun, +e.target.value); });
  function muatUlang() { D.hapusCache(); return load(); }
  $('refreshBtn').addEventListener('click', muatUlang);
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t.closest) return;
    var ind = t.closest('[data-ind]'); if (ind) return openInd(ind.getAttribute('data-ind'));
    var rkc = t.closest('[data-rk]'); if (rkc) { var no = rkc.getAttribute('data-rk'); if (!$('modal').hidden) closeModal(); return sorotRisiko(no); }
    var kb = t.closest('[data-kembali]'); if (kb) return kb.getAttribute('data-kembali') === 'isu' ? openIsu() : openPbList();
    var pbc = t.closest('[data-pb]'); if (pbc) return openPihak(pbc.getAttribute('data-pb'), pbc.closest('#pbT') ? 'pb' : pbc.closest('#kxT') ? 'isu' : '');
    if (t.closest('[data-buka-kinerja]')) { closeModal(); return pilihTab('kinerja', true); }
    var act = t.closest('[data-act]');
    if (act) {
      var a = act.getAttribute('data-act');
      if (a === 'kelas') return openKelas();
      if (a === 'capaian') return openCapaian();
      if (a === 'hop') return openHop();
      if (a === 'tl') return openTL();
      if (a === 'kepuasan') return openKepuasan();
      if (a === 'instruktur') return openInstruktur();
      if (a === 'ksa') return openKsa();
      if (a === 'cc') return openCc();
      if (a === 'sert') return openSert();
      if (a === 'org') return openOrg();
      if (a === 'isu') return openIsu();
      if (a === 'pb') return openPbList();
      if (a === 'segar') return openSegar();
      if (a === 'fra') return openFra();
      if (a === 'idp') return openIdp();
      if (a === 'ino') return openIno();
      if (a.indexOf('rekap:') === 0) return openRekap(a.split(':')[1]);
    }
    var kq = t.closest('[data-kq]'); if (kq) { var ci = +kq.getAttribute('data-kq'), Qa = cekKualitas(), Qs = kq.closest('.ig-q') ? Qa.filter(function (q) { return q.rows.length; }) : Qa; return openKualitas(Qa.indexOf(Qs[ci])); }
    var ko = t.closest('[data-korid]'); if (ko) { if (window.DashInput) window.DashInput.bukaKoreksi(ko.getAttribute('data-korid')); return; }
    var kr = t.closest('[data-kri]'); if (kr && !t.closest('#cetakWrap')) { modalKri(kr.getAttribute('data-kri')); return; }
    var tp = t.closest('[data-tgpic]'); if (tp) { S.tgF = S.tgF || { pic: '', st: 'perlu' }; var pv = tp.getAttribute('data-tgpic'); S.tgF.pic = S.tgF.pic === pv ? '' : pv; return renderTugas(); }
    var ts = t.closest('[data-tgst]'); if (ts) { S.tgF = S.tgF || { pic: '', st: 'perlu' }; S.tgF.st = ts.getAttribute('data-tgst'); return renderTugas(); }
    var rg = t.closest('[data-rgk]'); if (rg) return openTren(+rg.getAttribute('data-rgk'));
    var lp = t.closest('[data-lompat]'); if (lp) { var q = lp.getAttribute('data-lompat').split('|'); return lompatKe(q[0], q[1]); }
    var vtb = t.closest('[data-vt]'); if (vtb && vtb.tagName === 'BUTTON') { pilihTab(vtb.getAttribute('data-vt'), true); return; }
    if (t.closest('[data-rgksemua]')) { S.rgkSemua = !S.rgkSemua; return renderRingkasan(); }
    var phx = t.closest('[data-ph]');
    if (phx) { var pe = $('perhatian'); if (phx.getAttribute('data-ph') === 'tutup') { if (pe.classList.contains('ok')) pe.classList.remove('lihat'); else phMode('tutup'); } else phMode(pe.classList.contains('kecil') ? 'buka' : 'kecil'); return; }
    if (t.closest('#notifBtn') && S.vt !== 'semua') { S.rgkSemua = true; if (S.vt !== 'ringkasan') pilihTab('ringkasan'); renderRingkasan(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (t.closest('#notifBtn')) {
      var pn = $('perhatian'), tertutup = pn.classList.contains('tutup') || pn.classList.contains('kecil') || (pn.classList.contains('ok') && !pn.classList.contains('lihat'));
      phMode(tertutup ? 'buka' : 'tutup');
      if (tertutup) window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    var phm = t.closest('[data-phmore]'); if (phm) { var bk = $('perhatian').classList.toggle('buka'); phm.setAttribute('aria-expanded', bk); phm.textContent = bk ? 'Ringkas' : 'Tampilkan semua (' + $('perhatian').querySelectorAll('.ph-i').length + ')'; return; }
    var kl = t.closest('[data-kl]'); if (kl) { S.mlKlausul = kl.getAttribute('data-kl'); return renderMl(); }
    var ml = t.closest('[data-ml]'); if (ml) { S.mlMode = ml.getAttribute('data-ml'); Array.prototype.forEach.call(document.querySelectorAll('[data-ml]'), function (b) { b.setAttribute('aria-pressed', b === ml); }); return renderMl(); }
    var ov = t.closest('[data-ov]'); if (ov) { S.orgView = ov.getAttribute('data-ov'); return renderOrg(); }
    var rv = t.closest('[data-rv]'); if (rv) { S.riskView = rv.getAttribute('data-rv'); return renderRisk(); }
    var kv = t.closest('[data-kv]'); if (kv) { S.kriView = kv.getAttribute('data-kv'); return renderKri(); }
    var fv = t.closest('[data-fv]'); if (fv) { S.fraView = fv.getAttribute('data-fv'); return renderFra(); }
    var rs = t.closest('[data-rksel]'); if (rs) { e.preventDefault && e.preventDefault(); var v = rs.getAttribute('data-rksel'); S.riskSel = v && S.riskSel !== v ? v : null; S.riskOn = null; return renderRisk(); }
    var fs = t.closest('[data-frsel]'); if (fs) { e.preventDefault && e.preventDefault(); return openFra(null, fs.getAttribute('data-frsel') || null); }
    var fr = t.closest('[data-fr]'); if (fr) return openFr(fr.getAttribute('data-fr'), !!fr.closest('#frT'));
    var r = t.closest('[data-r]'); if (r) { var n = r.getAttribute('data-r'); S.riskOn = S.riskOn === n ? null : n; return renderRisk(); }
    if (t.closest('[data-close]') || t === $('modal')) return closeModal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('modal').hidden) return closeModal();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.card.click, tr.klik[data-pb]')) { e.preventDefault(); e.target.click(); }
  });

  /* dipakai input.js dan export.js */
  openKualitas = lapis(openKualitas); openSegar = lapis(openSegar); openCapaian = lapis(openCapaian); openInd = lapis(openInd); openTL = lapis(openTL); modalKri = lapis(modalKri); openFra = lapis(openFra); openFr = lapis(openFr); openIdp = lapis(openIdp); openIno = lapis(openIno); openIsu = lapis(openIsu); openPbList = lapis(openPbList); openPihak = lapis(openPihak); openOrg = lapis(openOrg); openKelas = lapis(openKelas); openHop = lapis(openHop); openKepuasan = lapis(openKepuasan); openInstruktur = lapis(openInstruktur); openKsa = lapis(openKsa); openCc = lapis(openCc); openSert = lapis(openSert); openRekap = lapis(openRekap); openTren = lapis(openTren);
  window.DashApp = {
    lompatKe: function (b, p) { return lompatKe(b, p); },
    S: S, K: K, kelas: kelas, set: set, find: find, konmanAda: konmanAda, totalSkor: totalSkor, pengurang: pengurang,
    kepRows: kepRows, kepVal: kepVal, pegawai: pegawai, hop: hop, status: status, labelNo: labelNo, namaBulan: namaBulan, B: B,
    perangkat: perangkat, tlRows: tlRows, tlStatus: tlStatus, tlAsli: tlAsli, ev: ev, admin: admin, keluar: keluar, reload: muatUlang, toast: toast, openModal: openModal,
    idpRows: idpRows, inoRows: inoRows, kIsu: kIsu, kPihak: kPihak, kSasaran: kSasaran, JALUR: JALUR, KEL_IDP: KEL_IDP, TAHAP: TAHAP, judulNama: judulNama,
    kesegaran: kesegaran, perhatian: perhatian, perubahanTerakhir: perubahanTerakhir, sheetLink: sheetLink, openKualitas: openKualitas, cekKualitas: cekKualitas, ikon: ikon, PIC_DEF: PIC_DEF, renderTugas: renderTugas, muatUlang: muatUlang,
    kriRows: kriRows, kriAkhir: kriAkhir, kriStatus: kriStatus, kriFmt: kriFmt,
    pilihTab: pilihTab, renderChart: renderChart, tabUntuk: function (n) { if (S.vt === 'semua' || S.vt === 'ringkasan' && n === 'ringkasan') return; var t = tabDari(n); if (t && t !== S.vt) pilihTab(t); }
  };
  function toast(t, ms) { var el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, ms || 4000); }

  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) { /* abaikan */ }
  window.scrollTo(0, 0);
  var s0 = D.sesi();
  if (s0) { aturPeran(s0.peran, s0.user); tampilApp(); load(); } else tampilLogin('');
  setInterval(function () {
    var bebas = Array.prototype.every.call(document.querySelectorAll('.modal'), function (m) { return m.hidden; });
    if (S.data && S.data.meta && S.data.meta.source === 'live' && document.visibilityState === 'visible' && bebas) { muatUlang(); }
  }, 5 * 60 * 1000);
})();
