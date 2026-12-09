/* Riwayat sebagai trace. */
(function () {
  'use strict';
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- riwayat ---------- */
  (function riwayat() {
    const ol = document.querySelector('.jejak');
    if (!ol) return;
    const kini = Date.now();
    const bulan = (s) => { const [y, m] = s.split('-').map(Number); return new Date(y, m - 1, 1).getTime(); };
    const AWAL = bulan('2020-06'), PATAH = bulan('2025-05'), HARI = 864e5;
    const AKHIR = kini + 20 * HARI;
    // lima tahun kuliah dimampatkan supaya sisanya terbaca
    const letak = (t) => (t < PATAH ? ((t - AWAL) / (PATAH - AWAL)) * 24 : 24 + ((t - PATAH) / (AKHIR - PATAH)) * 76);

    const sumbu = document.createElement('div');
    sumbu.className = 'sumbu';
    sumbu.setAttribute('aria-hidden', 'true');
    const tanda = [['2020-09', '2020'], ['2025-07', 'Jul 2025'], ['2026-01', 'Jan 2026'], ['2026-07', 'Jul 2026']];
    for (const [b, t] of tanda) {
      const s = document.createElement('span');
      s.style.left = letak(bulan(b)) + '%';
      s.textContent = t;
      sumbu.append(s);
    }
    const patah = document.createElement('em');
    patah.style.left = letak(PATAH) - 5 + '%';
    sumbu.append(patah);
    ol.before(sumbu);

    const T = bahasa.t;
    const lama = (a, b) => {
      const n = Math.max(1, Math.round((b - a) / (30.44 * HARI)));
      const th = Math.floor(n / 12), bl = n % 12;
      return [th ? T(`${th} yr`, `${th} thn`) : '', bl ? T(`${bl} mo`, `${bl} bln`) : ''].filter(Boolean).join(' ');
    };
    const tulis = (r) => { r.label.textContent = r.li.dataset.label || lama(r.dari, r.sampai) + (r.masih ? T(', ongoing', ', masih berjalan') : ''); };

    const baris = [...ol.children].map((li) => {
      const dari = bulan(li.dataset.dari);
      const masih = !li.dataset.sampai;
      const sampai = masih ? kini : bulan(li.dataset.sampai);
      const i = li.querySelector('i');
      const batang = document.createElement('span');
      batang.className = 'batang-jejak ' + li.dataset.warna + (masih ? ' masih' : '');
      batang.style.left = letak(dari) + '%';
      const label = document.createElement('small');
      i.append(batang, label);
      const r = { li, dari, sampai, masih, i, batang, label, a: letak(dari), b: letak(sampai) };
      tulis(r);
      return r;
    });

    // label di dalam batang kalau muat, kalau tidak di sisi yang masih lega
    function taruh() {
      for (const r of baris) {
        const W = r.i.clientWidth, w = r.label.offsetWidth;
        const x0 = (r.a / 100) * W, x1 = (r.b / 100) * W;
        const dalam = x1 - x0 > w + 4;
        r.label.classList.toggle('dalam', dalam);
        r.label.style.left = (dalam ? x0 : x1 + w < W ? x1 : x0 - w) + 'px';
      }
    }
    taruh();
    new ResizeObserver(taruh).observe(ol);
    if (document.fonts) document.fonts.ready.then(taruh);
    // data-label sudah diganti js/bahasa.js; labelnya ditulis ulang lalu ditata lagi
    bahasa.ikut(() => { baris.forEach(tulis); taruh(); });


    const jarum = document.createElement('div');
    jarum.className = 'jarum';
    jarum.setAttribute('aria-hidden', 'true');
    ol.append(jarum);
    const ujung = letak(kini);

    function tunjuk(x) {
      jarum.style.setProperty('--x', x / 100);
      for (const r of baris) {
        const w = Math.max(0, Math.min(x, r.b) - r.a);
        r.batang.style.width = w + '%';
        r.label.classList.toggle('muncul', x >= r.b - 0.01);
      }
    }
    if (tenang) { tunjuk(ujung); return; }
    tunjuk(0);
    new IntersectionObserver((e, o) => {
      if (!e[0].isIntersecting) return;
      o.disconnect();
      let mulai = 0;
      const gerak = (t) => {
        mulai = mulai || t;
        const u = Math.min(1, (t - mulai) / 2100);
        // jarumnya melambat waktu masuk masa kerja
        tunjuk(ujung * (1 - Math.pow(1 - u, 2.2)));
        if (u < 1) requestAnimationFrame(gerak);
      };
      requestAnimationFrame(gerak);
    }, { threshold: 0.5 }).observe(ol);
  })();
})();
