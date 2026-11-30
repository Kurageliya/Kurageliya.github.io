(function () {
  'use strict';

  const $ = (s, e = document) => e.querySelector(s);
  const $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Kurage ---------- */
  (function kurage() {
    const pil = $('.pil');
    const semua = $$('.kurage [data-pil]');
    let detik = 300, denyut = 0;

    function jam() {
      const d = new Date();
      $('[data-jam]').textContent = `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
    }
    jam();
    setInterval(jam, 15000);

    function pilih(k, tombol) {
      if (k === 'volume') {
        const v = 20 + Math.round(Math.random() * 75);
        $('.batang i').style.width = v + '%';
        $('[data-vol]').textContent = v;
      }
      if (k === 'timer') detik = 300;
      pil.dataset.keadaan = k;
      semua.forEach((b) => b.setAttribute('aria-pressed', String(tombol ? b === tombol : b.dataset.pil === k)));
      clearInterval(denyut);
      const eq = $$('.eq i');
      if (k === 'musik' && !tenang) {
        // batangnya digerakkan campuran gelombang, bukan animasi ulang-alik
        let n = 0;
        denyut = setInterval(() => {
          n += 0.11;
          eq.forEach((b, i) => {
            const v = 0.3 + 0.35 * Math.abs(Math.sin(n * (2.1 + i * 0.7) + i)) + 0.35 * Math.abs(Math.sin(n * (3.7 - i * 0.4) + i * 2));
            b.style.transform = `scaleY(${v.toFixed(2)})`;
          });
        }, 70);
      } else if (k === 'timer') {
        const gambar = () => {
          $('[data-timer]').textContent = `${Math.floor(detik / 60)}.${String(detik % 60).padStart(2, '0')}`;
          $('.cincin').style.strokeDashoffset = String(100 - (detik / 300) * 100);
        };
        gambar();
        denyut = setInterval(() => { detik = Math.max(0, detik - 1); gambar(); }, 1000);
      }
    }
    semua.forEach((b) => b.addEventListener('click', () => pilih(b.dataset.pil, b)));
    new IntersectionObserver((e, o) => {
      if (!e[0].isIntersecting) return;
      o.disconnect();
      setTimeout(() => { if (pil.dataset.keadaan === 'jam') pilih('musik'); }, 900);
    }, { threshold: 1 }).observe(pil);
  })();
})();
