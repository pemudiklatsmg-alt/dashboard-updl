/* Unggah file tarikan HXMS (akun Admin, menu Input Data → Unggah file tarikan).
   Alur: pilih/seret file Excel/CSV → jenis data dikenali dari judul kolom → dibandingkan dengan isi tab
   (lewat kunci, bukan posisi) → tampil ringkasan baris baru / berubah / sama → simpan hanya yang baru & berubah. */
(function () {
  var D = window.Dash, A = function () { return window.DashApp; }, esc = D.esc, $ = function (id) { return document.getElementById(id); };
  // ciri: semua kolom ini harus ada di file untuk dikenali sebagai jenis tsb.
  var JENIS = [
    { k: 'instruktur', nama: 'Instruktur EL1', ciri: ['NIP', 'Kode Diklat', 'Durasi Mengajar'], judul: 'Judul Diklat', tgl: 'Tgl Mulai' },
    { k: 'kepuasan', nama: 'Kepuasan EL1 per jadwal', ciri: ['Kode Judul', 'P.Isi', 'Ins-Eng-1 of 2'], judul: 'Judul Pembelajaran', tgl: 'Tgl Mulai' },
    { k: 'ksa', nama: 'KSA EL2 (per peserta)', ciri: ['id_penjadwalan', 'NIP', 'Kelulusan'], judul: 'Nama Judul', tgl: 'R.Tgl_Mulai', orang: 'Nama' },
    { k: 'cc', nama: 'Confidence & Commitment EL2', ciri: ['Jadwal ID', 'Confidence Level'], judul: 'Judul', tgl: 'Tgl Mulai' },
    { k: 'sert', nama: 'Sertifikat', ciri: ['Jadwal ID', 'NIP', 'Nomor Sertifikat'], judul: 'Nama Diklat', tgl: 'Tgl.Mulai', orang: 'Nama' },
    { k: 'komentar', nama: 'Komentar EL1', ciri: ['Kode Diklat', 'Komentar', 'Kategori Komentar'], judul: 'Judul Diklat', tgl: 'Tgl Mulai', orang: 'Komentar' }
  ];
  var PAKET = 1500;   // baris per kiriman ke spreadsheet
  var berkas = [];    // hasil analisis per file

  function nKol(x) { return String(x || '').toLowerCase().replace(/0f/g, 'of').replace(/[^a-z0-9]/g, ''); }
  function nSel(v) {   // HARUS sama dengan nSel_ di Code.gs
    var t = String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
    if (/^-?\d+([.,]\d+)?$/.test(t) && !/^0\d/.test(t)) return String(Math.round(Number(t.replace(',', '.')) * 1e6) / 1e6);
    var m = t.match(/^(\d{4}-\d{2}-\d{2})([ T]00:00(:00)?(\.0+)?)?$/); if (m) return m[1];
    return t;
  }
  function kunciTambah(x) {   // HARUS sama dengan kunciTambah_ di Code.gs
    var t = nSel(x), m = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return t.toLowerCase();
  }
  function hashTeks(t) {   // HARUS sama dengan hashTeks_ di Code.gs
    var a = 0x811c9dc5, b = 5381;
    for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); a ^= c; a = Math.imul(a, 0x01000193) >>> 0; b = ((Math.imul(b, 33) >>> 0) ^ c) >>> 0; }
    return ('0000000' + a.toString(16)).slice(-8) + ('0000000' + b.toString(16)).slice(-8);
  }
  function muatXlsx() {
    if (window.XLSX) return Promise.resolve();
    return new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = 'assets/vendor/xlsx-0.18.5.full.min.js'; s.onload = ok; s.onerror = function () { gagal(new Error('Pembaca Excel gagal dimuat. Periksa koneksi.')); }; document.body.appendChild(s); });
  }
  function bacaFile(f) {
    return new Promise(function (ok, gagal) {
      var r = new FileReader();
      r.onload = function () {
        try {
          var wb = XLSX.read(new Uint8Array(r.result), { type: 'array', cellDates: true, dateNF: 'yyyy-mm-dd' });
          ok(wb.SheetNames.map(function (n) { return XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, dateNF: 'yyyy-mm-dd', defval: '', blankrows: false }); }));
        } catch (e) { gagal(new Error('File tidak bisa dibaca: ' + e.message)); }
      };
      r.onerror = function () { gagal(new Error('File tidak bisa dibaca.')); };
      r.readAsArrayBuffer(f);
    });
  }
  function kenali(sheets) {   // cari baris judul & jenis data di semua sheet
    var hasil = null;
    sheets.forEach(function (rows) {
      for (var i = 0; i < Math.min(rows.length, 12) && !hasil; i++) {
        var h = rows[i].map(function (x) { return String(x).trim(); }), nh = h.map(nKol);
        JENIS.forEach(function (j) { if (!hasil && j.ciri.every(function (c) { return nh.indexOf(nKol(c)) >= 0; })) hasil = { j: j, head: h, rows: rows.slice(i + 1) }; });
      }
    });
    return hasil;
  }
  function kol(head, nama) { return head.map(nKol).indexOf(nKol(nama)); }

  function analisis(f) {
    return bacaFile(f).then(function (sheets) {
      var K = kenali(sheets);
      if (!K) throw new Error('Jenis data tidak dikenali. Pastikan ini file tarikan HXMS (EL1 per jadwal, Komentar EL1, Instruktur EL1, KSA EL2, EL2 resume, atau Sertifikat) dan judul kolom tidak diubah.');
      var s = D.sesi(); if (!s) throw new Error('Sesi berakhir. Silakan masuk lagi.');
      return D.api({ aksi: 'imporCek', token: s.token, jenis: K.j.k, head: K.head }).then(function (c) {
        var kI = c.kunci.map(function (k) { return kol(K.head, k); }), cI = c.kolom.map(function (k) { return K.head.indexOf(k); });
        var tI = kol(K.head, K.j.tgl), jI = kol(K.head, K.j.judul), oI = K.j.orang ? kol(K.head, K.j.orang) : -1;
        var lihat = {}, baru = [], ubah = [], sama = 0, kosong = 0, dobelFile = 0, selipan = 0, ke = {};
        var tandai = function (x) { var t = kunciTambah(x.r[tI]); if (c.tglMaks && /^\d{4}-/.test(t) && t < c.tglMaks) { x.sel = 1; selipan++; } };
        if (c.mode === 'tambah') K.rows.forEach(function (r) {   // hanya menambah: kunci boleh kembar, dihitung kemunculannya
          if (!r.some(function (x) { return String(x).trim(); })) return;
          var key = kI.map(function (i) { return kunciTambah(r[i]); }).join('|');
          if (!key.replace(/\|/g, '')) { kosong++; return; }
          var n = ke[key] || 0; ke[key] = n + 1;
          if (n < (c.jml[key] || 0)) { sama++; return; }
          var x = { r: r.concat([n]), key: key }; baru.push(x); tandai(x);
        });
        else K.rows.forEach(function (r) {
          if (!r.some(function (x) { return String(x).trim(); })) return;
          var key = kI.map(function (i) { return nSel(r[i]); }).join('|');
          if (!key.replace(/\|/g, '')) { kosong++; return; }
          if (lihat[key]) { dobelFile++; lihat[key].r = r; return; }   // kunci sama di file: baris terakhir dipakai
          var h = hashTeks(cI.map(function (i) { return nSel(r[i]); }).join('␟')), x = { r: r, key: key };
          lihat[key] = x;
          if (!(key in c.sidik)) { baru.push(x); tandai(x); }
          else if (c.sidik[key] !== h) ubah.push(x); else sama++;
        });
        var info = function (x) { var t = nSel(x.r[tI]); return { j: String(x.r[jI] || '').trim(), t: t, o: oI >= 0 ? String(x.r[oI] || '').trim() : '', n: x.sel }; };
        return { nama: f.name, j: K.j, c: c, head: K.head, baru: baru, ubah: ubah, sama: sama, kosong: kosong, dobelFile: dobelFile, selipan: selipan,
          contohBaru: baru.slice().sort(function (a, b) { return (b.sel || 0) - (a.sel || 0); }).slice(0, 8).map(info), contohUbah: ubah.slice(0, 5).map(info) };
      });
    });
  }

  /* ---------- tampilan ---------- */
  function tgl(t) { return /^\d{4}-\d{2}-\d{2}$/.test(t) ? D.tglId ? D.tglId(t) : t.split('-').reverse().join('/') : t || '–'; }
  function kartu(b, i) {
    var c = b.c, jml = b.baru.length + b.ubah.length;
    return '<div class="tk-k" data-i="' + i + '"><div class="tk-h"><div><b>' + esc(b.nama) + '</b><small>' + esc(b.j.nama) + ' → tab <b>' + esc(c.tab) + '</b> · ' + D.fmt(c.n, 0) + ' baris tersimpan</small></div>' +
      '<button type="button" class="btn" data-tkhapus="' + i + '" aria-label="Hapus file ini dari daftar">✕</button></div>' +
      '<div class="tk-n"><span class="good"><b class="num">' + D.fmt(b.baru.length, 0) + '</b>baris baru</span>' + (c.mode === 'tambah' ? '' : '<span class="warn"><b class="num">' + D.fmt(b.ubah.length, 0) + '</b>berubah</span>') + '<span><b class="num">' + D.fmt(b.sama, 0) + '</b>sudah sama</span></div>' +
      (b.selipan ? '<p class="tk-cat"><b>' + D.fmt(b.selipan, 0) + ' baris selipan</b>: baris baru yang tanggalnya di tengah data lama (sebelum ' + esc(tgl(c.tglMaks)) + ') — ikut dimasukkan, tidak dobel.</p>' : '') +
      (c.mode === 'tambah' ? '<p class="tk-cat desc">Komentar hanya ditambahkan; PIC, Status, dan Keterangan yang sudah diisi tim tidak diubah. PIC & Status baris baru diisi otomatis (bisa diganti).</p>' : '') +
      (b.contohBaru.length ? '<details' + (b.baru.length <= 8 ? ' open' : '') + '><summary>Contoh baris baru</summary><ul>' + b.contohBaru.map(function (x) { return '<li>' + (x.n ? '<em class="tk-sl">selipan</em> ' : '') + esc(x.j || '–') + (x.o ? ' · ' + esc(x.o) : '') + ' <small>' + esc(tgl(x.t)) + '</small></li>'; }).join('') + (b.baru.length > 8 ? '<li class="desc">dan ' + D.fmt(b.baru.length - 8, 0) + ' baris lain</li>' : '') + '</ul></details>' : '') +
      (b.contohUbah.length ? '<details><summary>Contoh baris yang berubah (mis. jumlah pengisi / status bertambah)</summary><ul>' + b.contohUbah.map(function (x) { return '<li>' + esc(x.j || '–') + (x.o ? ' · ' + esc(x.o) : '') + ' <small>' + esc(tgl(x.t)) + '</small></li>'; }).join('') + (b.ubah.length > 5 ? '<li class="desc">dan ' + D.fmt(b.ubah.length - 5, 0) + ' baris lain</li>' : '') + '</ul></details>' : '') +
      ((b.dobelFile || b.kosong || c.dobel || c.kurang.length) ? '<p class="tk-cat desc">' + [
        b.dobelFile ? b.dobelFile + ' baris kembar di file (dipakai yang terakhir)' : '',
        b.kosong ? b.kosong + ' baris tanpa ' + c.kunci.join('/') + ' dilewati' : '',
        c.dobel ? c.dobel + ' baris kembar sudah ada di tab (biarkan, atau hapus manual)' : '',
        c.kurang.length ? 'Kolom tab yang tidak ada di file dibiarkan: ' + c.kurang.join(', ') : ''].filter(Boolean).map(esc).join(' · ') + '</p>' : '') +
      (!jml ? '<p class="tk-cat good">Tidak ada yang perlu dimasukkan — isi tab sudah sama dengan file ini.</p>' : '') + '</div>';
  }
  function gambar(el) {
    var total = berkas.reduce(function (t, b) { return t + b.baru.length + b.ubah.length; }, 0);
    el.querySelector('#tkDaftar').innerHTML = berkas.map(kartu).join('');
    var go = el.querySelector('#tkGo'); go.hidden = !berkas.length; go.disabled = !total;
    go.textContent = total ? '✓ Masukkan ' + D.fmt(total, 0) + ' baris ke spreadsheet' : 'Tidak ada baris baru';
  }
  function form(el, judul) {
    berkas = [];
    el.innerHTML = judul +
      '<label class="tk-drop" id="tkDrop"><input type="file" id="tkFile" accept=".xlsx,.xls,.csv" multiple hidden>' +
      '<b>Seret file tarikan HXMS ke sini</b><span>atau klik untuk memilih · Excel / CSV · boleh beberapa file sekaligus</span></label>' +
      '<div class="errmsg" id="tkErr" hidden></div><div id="tkDaftar" class="tk-list"></div>' +
      '<div class="actions"><button type="button" class="btn primary" id="tkGo" hidden>Masukkan</button></div>';
    var inp = el.querySelector('#tkFile'), drop = el.querySelector('#tkDrop');
    var olah = function (files) {
      var err = el.querySelector('#tkErr'); err.hidden = true;
      if (!files.length) return;
      drop.classList.add('sibuk'); drop.querySelector('b').textContent = 'Membaca & membandingkan dengan spreadsheet…';
      muatXlsx().then(function () {
        return Array.prototype.reduce.call(files, function (p, f) {
          return p.then(function () { return analisis(f).then(function (b) { berkas = berkas.filter(function (x) { return x.nama !== b.nama; }).concat([b]); gambar(el); }); })
            .catch(function (e) { if (e && e.login) throw e; err.hidden = false; err.textContent = f.name + ': ' + (e.message || e); });
        }, Promise.resolve());
      }).catch(function (e) { err.hidden = false; err.textContent = e.message || e; })
        .then(function () { drop.classList.remove('sibuk'); drop.querySelector('b').textContent = 'Tambah file lain'; inp.value = ''; });
    };
    inp.addEventListener('change', function () { olah(inp.files); });
    ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function (e) { olah(e.dataTransfer.files); });
    el.querySelector('#tkDaftar').addEventListener('click', function (e) { var b = e.target.closest('[data-tkhapus]'); if (b) { berkas.splice(+b.getAttribute('data-tkhapus'), 1); gambar(el); } });
    el.querySelector('#tkGo').addEventListener('click', function () { simpan(el, this); });
  }
  function simpan(el, btn) {
    var s = D.sesi(); if (!s) return A().keluar('Sesi sudah berakhir. Silakan masuk lagi.');
    var kerja = berkas.filter(function (b) { return b.baru.length + b.ubah.length; }), hasil = [], err = el.querySelector('#tkErr');
    btn.disabled = true; err.hidden = true;
    kerja.reduce(function (p, b) {
      return p.then(function () {
        var rows = b.baru.concat(b.ubah).map(function (x) { return x.r; }), bag = [];
        for (var i = 0; i < rows.length; i += PAKET) bag.push(rows.slice(i, i + PAKET));
        var tot = { baru: 0, ubah: 0, tambahan: '' }, ringkas = b.nama + ': ' + b.baru.length + ' baris baru, ' + b.ubah.length + ' berubah';
        return bag.reduce(function (q, part, k) {
          return q.then(function () {
            btn.textContent = 'Menyimpan ' + b.j.nama + (bag.length > 1 ? ' (' + (k + 1) + '/' + bag.length + ')' : '') + '…';
            return D.api({ aksi: 'impor', token: s.token, jenis: b.j.k, head: b.head, rows: part, akhir: k === bag.length - 1, ringkas: ringkas })
              .then(function (d) { tot.baru += d.baru; tot.ubah += d.ubah; if (d.tambahan) tot.tambahan = d.tambahan; tot.tab = d.tab; });
          });
        }, Promise.resolve()).then(function () { hasil.push({ b: b, t: tot }); });
      });
    }, Promise.resolve()).then(function () {
      el.innerHTML = '<div class="done"><div class="ic">✓</div><h3>Data tarikan tersimpan</h3><ul class="tk-hasil">' + hasil.map(function (h) {
        return '<li><b>' + esc(h.t.tab) + '</b>: ' + D.fmt(h.t.baru, 0) + ' baris baru, ' + D.fmt(h.t.ubah, 0) + ' diperbarui.' + (h.t.tambahan ? ' <span class="desc">' + esc(h.t.tambahan) + '</span>' : '') + '</li>';
      }).join('') + '</ul><p class="desc" style="max-width:480px;margin:0">Dashboard menghitung ulang data. Kolom di tab yang tidak ada di file tidak diubah.</p>' +
        '<div class="actions" style="justify-content:center"><button type="button" class="btn" id="tkLagi">Unggah file lain</button></div></div>';
      el.querySelector('#tkLagi').addEventListener('click', function () { form(el, el.getAttribute('data-judul') || ''); });
      A().reload();
    }).catch(function (e) {
      if (e && e.login) return A().keluar(e.message);
      err.hidden = false; err.textContent = 'Gagal menyimpan: ' + (e.message || e) + '. Baris yang sudah masuk tidak akan dobel bila diulang.';
      btn.disabled = false; btn.textContent = '✓ Coba simpan lagi';
    });
  }
  window.DashTarikan = { form: function (el, judul) { el.setAttribute('data-judul', judul); form(el, judul); }, _nSel: nSel, _hash: hashTeks };
})();
