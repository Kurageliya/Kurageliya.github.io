/* Balon kontak di langit fajar: mengambang pelan, terdorong angin dari kursor,
   naik sedikit waktu ditunjuk. Plus logo keahlian yang menyala satu-satu. */
(function () {
  'use strict';
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- logo ---------- */
  for (const ul of document.querySelectorAll('.logo')) {
    if (tenang) continue;
    ul.classList.add('padam');
    new IntersectionObserver((e, o) => {
      if (!e[0].isIntersecting) return;
      o.disconnect();
      const li = [...ul.children];
      // acak, seperti orang menyalakan lampu rumahnya masing-masing
      const urut = li.map((_, i) => i).sort((a, b) => ((a * 5 + 2) % 7) - ((b * 5 + 2) % 7));
      urut.forEach((i, n) => setTimeout(() => li[i].classList.add('nyala'), 260 + n * 190 + (n % 3) * 70));
    }, { threshold: 0.5 }).observe(ul);
  }

  /* ---------- salin email ---------- */
  const salin = document.querySelector('[data-salin]');
  salin.addEventListener('click', () => {
    navigator.clipboard.writeText(salin.dataset.salin).then(() => {
      salin.textContent = bahasa.t('Copied', 'Tersalin');
      setTimeout(() => { salin.textContent = bahasa.t('Copy', 'Salin'); }, 1800);
    }).catch(() => {});
  });

  /* ---------- balon ---------- */
  const wadah = document.querySelector('.balon-balon');
  const fajar = document.querySelector('.fajar');
  if (!wadah) return;

  // balon kecil di kejauhan
  for (const [x, y, s, w] of [[27, 24, 1, '#5a4552'], [61, 49, 1.3, '#6b4a4c'], [88, 19, 0.8, '#4b4557'], [33, 57, 0.9, '#7a5450'], [7, 22, 0.7, '#48445a']]) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 40 56');
    svg.setAttribute('class', 'jauh');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = `left:${x}%;top:${y}%;width:${24 * s}px`;
    svg.innerHTML = `<path fill="${w}" d="M20 1c13 0 19 9 19 19S29 36 26 42H14C11 36 1 30 1 20S7 1 20 1Zm-5 46h10v7H15Z"/>`;
    wadah.prepend(svg);
  }
  if (tenang) return;

  const semua = [...wadah.children].map((el, i) => ({
    el, i, link: el.classList.contains('balon'), x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, naik: 0,
    besar: el.classList.contains('balon') ? 1 : 0.35, ax: 0,
  }));
  for (const b of semua) {
    if (!b.link) continue;
    b.el.addEventListener('pointerenter', () => { b.naik = 1; });
    b.el.addEventListener('pointerleave', () => { b.naik = 0; });
    b.el.addEventListener('focus', () => { b.naik = 1; });
    b.el.addEventListener('blur', () => { b.naik = 0; });
  }

  let raf = 0, lalu = 0, t = 0, tampak = false, px = 0, py = 0, pt = 0;
  fajar.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const dt = Math.max(8, e.timeStamp - pt);
    const vx = pt ? (e.clientX - px) / dt : 0, vy = pt ? (e.clientY - py) / dt : 0;
    px = e.clientX; py = e.clientY; pt = e.timeStamp;
    for (const b of semua) {
      if (b.naik) continue; // yang sedang ditunjuk jangan kabur
      const r = b.el.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 - px, r.top + r.height / 2 - py);
      const k = Math.max(0, 1 - d / 330);
      b.vx += Math.max(-3, Math.min(3, vx)) * k * 9;
      b.vy += Math.max(-3, Math.min(3, vy)) * k * 5;
    }
  });

  function langkah(w) {
    raf = 0;
    if (!tampak) return;
    const dt = Math.min(0.04, (w - lalu) / 1000);
    lalu = w;
    t += dt;
    for (const b of semua) {
      const n = b.i * 2.4;
      const tx = (Math.sin(t * 0.31 + n) * 16 + Math.sin(t * 0.53 + n * 1.7) * 7) * b.besar;
      const ty = (Math.sin(t * 0.43 + n * 1.3) * 12 + Math.sin(t * 0.71 + n) * 4) * b.besar - b.naik * 26;
      const v0 = b.vx;
      b.vx += ((tx - b.x) * 5 - b.vx * 2.1) * dt;
      b.vy += ((ty - b.y) * 6 - b.vy * 2.6) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // keranjangnya tertinggal sedikit, jadi badannya miring seperti bandul
      b.vr += (-(b.vx - v0) / Math.max(dt, 0.001) * 0.012 - b.r * 9 - b.vr * 2.4) * dt;
      b.r += b.vr * dt;
      const miring = Math.max(-7, Math.min(7, b.r * 6 + b.vx * 0.05));
      b.el.style.transform = `translate(${b.x.toFixed(2)}px, ${b.y.toFixed(2)}px) rotate(${miring.toFixed(2)}deg)`;
    }
    raf = requestAnimationFrame(langkah);
  }
  new IntersectionObserver((e) => {
    tampak = e[0].isIntersecting;
    if (tampak && !raf) raf = requestAnimationFrame((w) => { lalu = w; langkah(w); });
  }).observe(fajar);
})();
