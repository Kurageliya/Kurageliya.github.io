(function () {
  'use strict';

  const $ = (s, e = document) => e.querySelector(s);
  const $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Kurage ---------- */
  (function kurage() {
    const pil = $('.pil');
    const semua = $$('.kurage [data-pil]');
    let detik = 300, denyut = 0, nyanyi = 0;

    // lagu contoh, ditulis sendiri untuk halaman ini
    const LIRIK = [
      ['夜の海に 灯りひとつ', 'Yoru no umi ni akari hitotsu'],
      ['ゆらり ゆらり 空へのぼる', 'Yurari yurari sora e noboru'],
      ['なくしたものは 何もない', 'Nakushita mono wa nani mo nai'],
      ['順番を 待っているだけ', 'Junban o matte iru dake'],
    ];
    function baris(i) {
      const kotak = $('.lirik');
      [$('[data-lirik]').textContent, $('[data-romaji]').textContent] = LIRIK[i % LIRIK.length];
      kotak.classList.remove('masuk');
      if (!tenang) { void kotak.offsetWidth; kotak.classList.add('masuk'); }
    }

    function jam() {
      const d = new Date();
      $('[data-jam]').textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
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
      clearInterval(nyanyi);
      if (k === 'musik') {
        let n = 0;
        baris(0);
        nyanyi = setInterval(() => baris(++n), 3200);
      }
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
          $('[data-timer]').textContent = `${Math.floor(detik / 60)}:${String(detik % 60).padStart(2, '0')}`;
          $('.cincin').style.strokeDashoffset = String(100 - (detik / 300) * 100);
        };
        gambar();
        denyut = setInterval(() => { detik = Math.max(0, detik - 1); gambar(); }, 1000);
      }
    }
    semua.forEach((b) => b.addEventListener('click', () => pilih(b.dataset.pil, b)));
    baris(0);
    pilih('jam');
  })();
})();
