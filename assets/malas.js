/* Modul besar yang jarang dipakai dimuat saat dibutuhkan (bukan saat dashboard dibuka):
   Notulensi, Laporan bulanan (+ PPT). Klik pertama memuat berkasnya lalu klik diulang otomatis. */
(function () {
  var V = (document.querySelector('script[src*="assets/malas.js"]') || {}).src || '', q = (V.split('?')[1] || '');
  var MALAS = [
    { sel: '[data-nt]', berkas: ['assets/notulen.js'], siap: function () { return window.DashNotulen; } },
    { sel: '#lapBulanBtn', berkas: ['assets/pptbulan.js', 'assets/lapbulan.js'], siap: function () { return window.DashLapBulan; } }
  ];
  var janji = {};
  function muat(src) {
    if (!janji[src]) janji[src] = new Promise(function (ok, gagal) {
      var s = document.createElement('script'); s.src = src + (q ? '?' + q : ''); s.onload = ok;
      s.onerror = function () { delete janji[src]; gagal(new Error(src)); }; document.body.appendChild(s);
    });
    return janji[src];
  }
  function urut(L) { return L.reduce(function (p, s) { return p.then(function () { return muat(s); }); }, Promise.resolve()); }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    MALAS.forEach(function (m) {
      var b = e.target.closest(m.sel); if (!b || m.siap()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var A = window.DashApp; if (A && A.toast) A.toast('Memuat…', 1200);
      urut(m.berkas).then(function () { b.click(); }).catch(function () { if (A && A.toast) A.toast('Gagal memuat. Periksa koneksi lalu coba lagi.', 5000); });
    });
  }, true);
  window.DashMalas = { muat: urut };
})();
