/* Ban berjalan yang menempel pita cukai.
   Pitanya ditarik dari gulungan, menempel di atas kemasan, dipotong, lalu ujungnya terlipat.
   Kemasan tanpa pita menahan seluruh antrean, dan ngengat hinggap di atasnya sampai diperbaiki. */
(function () {
  'use strict';
  const wadah = document.querySelector('.lintasan');
  const kanvas = wadah && wadah.querySelector('canvas');
  if (!kanvas) return;
  const c = kanvas.getContext('2d');
  const tombol = document.querySelector('[data-bug]');
  const kabar = document.querySelector('[data-kabar]');
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const TINTA = '#0b0d0e', BESI = '#79847f', PITA = '#c2352a', PITA_GELAP = '#93241c', PITA_PUCAT = '#f0c0b8';
  const UKURAN = [[92, 76], [70, 108], [120, 58], [84, 92]];
  // [depan, atas, samping]
  const RUPA = [['#c79d6d', '#e3c295', '#8e6b46'], ['#d9d2c2', '#efe9dc', '#a39c8c'], ['#5d6f74', '#7a8d92', '#3f4d51']];
  const Z0 = 0.27, Z1 = 0.73;
  const SIKU = Math.PI / 2;

  let W = 0, H = 0, S = 1, DX = 0, DY = 0, LANTAI = 0, X = 0, G = 0, R = 0, r = 0, VMAX = 0, A = 0;
  let kotak = [], v = 0, jalan = 0, gulung = 0, umpan = 0, urut = 0, sisipan = 0, menujuBug = 0;
  let rol = { y: 0, v: 0 }, ekor = 0, ayun = { a: 0, v: 0 };
  let macet = null, sejakMacet = 0, nLolos = 0, nBeres = 0;
  let ngengat = { keadaan: 'tiada' };
  let tampak = false, raf = 0, lalu = 0, kini = 0;

  /* ---------- susunan ---------- */
  function baru() {
    const i = urut++;
    const [w, h] = UKURAN[(i * 3 + (i >> 2)) % UKURAN.length];
    const b = { id: 1040 + i, w: w * S, h: h * S, rupa: RUPA[[0, 1, 0, 2, 1, 0, 2][i % 7]], x: 0,
      jarak: (74 + ((i * 53) % 40)) * S, polos: false, potong: false, lipat: 0, vl: 0,
      miring: 0, vm: 0, tambal: null, sah: false };
    b.ujung = Math.min(34 * S, b.h * 0.44);
    if (sisipan > 0) { polosi(b); sisipan--; }
    else if (--menujuBug < 0) { polosi(b); menujuBug = 6 + Math.floor(Math.random() * 4); }
    return b;
  }

  function susun() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = kanvas.clientWidth; H = kanvas.clientHeight;
    if (!W) return;
    kanvas.width = W * dpr; kanvas.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = W < 700 ? 0.74 : Math.min(1.15, 0.86 + W / 5200);
    DX = -34 * S; DY = -25 * S;
    LANTAI = H - 46 * S;
    X = W * (W < 700 ? 0.36 : 0.31);
    G = W * (W < 700 ? 0.8 : 0.7);
    R = 40 * S; r = 13 * S;
    VMAX = 128 * S; A = 300 * S;
    kotak = []; macet = null; v = 0; urut = 0; sisipan = 0; menujuBug = 99;
    ngengat = { keadaan: 'tiada' };
    let x = W * 0.97;
    while (x > -260) { const b = baru(); x -= b.w; b.x = x; x -= b.jarak; kotak.push(b); }
    // yang sudah lewat rol dianggap sudah berpita
    for (const b of kotak) if (b.x > X + b.ujung) { b.potong = true; b.lipat = SIKU; }
    // yang sudah di kanan penjaga tidak ikut dihitung
    for (const b of kotak) if (b.x + b.w > G) b.hitung = true;
    const hulu = kotak.filter((b) => b.x + b.w < X - 60 * S);
    if (hulu[0]) polosi(hulu[0]);
    menujuBug = 6;
    const pas = kotak.find((b) => !b.potong);
    rol = { y: LANTAI - (pas ? pas.h : 80 * S) - r, v: 0 }; ekor = 24 * S;
    if (tenang) diamkan();
    tulis();
    lukis();
  }

  /* titik di kemasan: u ke kanan, t ke atas, z ke dalam (0 depan, 1 belakang) */
  const P = (b, u, t, z) => [b.x + u + b.miring * t + z * DX, LANTAI - t + z * DY];
  const melintang = (k) => Z0 + (Z1 - Z0) * k;

  function bidang(titik, isi, garis) {
    c.beginPath();
    titik.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.closePath();
    c.fillStyle = isi;
    c.fill();
    if (garis) { c.strokeStyle = TINTA; c.lineWidth = garis; c.lineJoin = 'round'; c.stroke(); }
  }

  /* selembar pita; f(u, k) memberi titik, u di sepanjang pita, k 0..1 melintang */
  function pita(f, dari, sampai, warna, geser) {
    if (sampai - dari < 0.6) return;
    const n = Math.max(1, Math.ceil((sampai - dari) / 6));
    const tepi = [];
    for (let i = 0; i <= n; i++) tepi.push(f(dari + ((sampai - dari) * i) / n, 0));
    for (let i = n; i >= 0; i--) tepi.push(f(dari + ((sampai - dari) * i) / n, 1));
    bidang(tepi, warna, 1.2);
    // ukiran: dua gelombang bersilang, seperti kertas berharga
    c.strokeStyle = PITA_PUCAT;
    c.lineWidth = Math.max(0.7, 0.9 * S);
    for (const tanda of [1, -1]) {
      c.beginPath();
      for (let u = dari; ; u += 3) {
        const q = Math.min(u, sampai);
        const p = f(q, 0.5 + tanda * 0.3 * Math.sin(((q + geser) * 0.27) / S));
        if (u === dari) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]);
        if (q >= sampai) break;
      }
      c.stroke();
    }
  }

  function gambarKotak(b) {
    const [depan, atas, samping] = b.rupa;
    const tb = b.tambal;
    const berpita = tb ? tb.y === 0 : (!b.polos && b.x + b.w > X);
    const lipat = tb ? tb.lipat : b.lipat;

    // ujung kanan tambalan hanya terlihat sebelum terlipat ke balik kemasan
    if (tb && tb.y === 0 && lipat < SIKU - 0.02) {
      pita((u, k) => { const p = P(b, b.w, b.h, melintang(k)); return [p[0] + u * Math.cos(lipat), p[1] + u * Math.sin(lipat)]; }, 0, b.ujung, PITA, b.w);
    }
    bidang([P(b, 0, 0, 0), P(b, 0, b.h, 0), P(b, 0, b.h, 1), P(b, 0, 0, 1)], samping, 2);
    bidang([P(b, 0, b.h, 0), P(b, b.w, b.h, 0), P(b, b.w, b.h, 1), P(b, 0, b.h, 1)], atas, 2);
    bidang([P(b, 0, 0, 0), P(b, b.w, 0, 0), P(b, b.w, b.h, 0), P(b, 0, b.h, 0)], depan, 2);
    const muka = P(b, b.w * 0.14, b.h * 0.2, 0);
    c.save();
    c.transform(1, 0, -b.miring, 1, muka[0], muka[1]);
    c.fillStyle = b.rupa === RUPA[2] ? '#e8eceb' : '#2a2018';
    c.font = `600 ${(15 * S).toFixed(1)}px "Mona Sans", sans-serif`;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillText(b.id, 0, 0);
    c.restore();

    if (!berpita) return;
    pita((u, k) => P(b, u, b.h, melintang(k)), tb ? 0 : Math.max(0, X - b.x), b.w, PITA, 0);
    const panjang = tb || b.potong ? b.ujung : Math.min(b.ujung, b.x - X);
    if (panjang > 0.6) {
      pita((u, k) => { const p = P(b, 0, b.h, melintang(k)); return [p[0] - u * Math.cos(lipat), p[1] + u * Math.sin(lipat)]; },
        0, panjang, lipat > 0.5 ? PITA_GELAP : PITA, 0);
    }
  }

  function gambarTambal(b) {
    const tb = b.tambal;
    if (!tb || tb.y === 0) return;
    pita((u, k) => {
      const p = P(b, u, b.h, melintang(k));
      const n = (u + b.ujung) / (b.w + 2 * b.ujung);
      // ujungnya tertinggal di udara waktu jatuh
      return [p[0], p[1] - tb.y - 10 * S * Math.pow(n * 2 - 1, 2) * Math.min(1, tb.y / 40)];
    }, -b.ujung, b.w + b.ujung, PITA, 0);
  }

  function gambarBan() {
    const y = LANTAI + 5 * S, yb = y + DY - 10 * S;
    bidang([[-5, y], [W + 5, y], [W + 5, yb], [-5, yb]], '#262d2f', 0);
    c.strokeStyle = '#3a4345';
    c.lineWidth = 1.5;
    c.beginPath();
    const jarak = 58 * S;
    for (let x = (jalan % jarak) - jarak; x < W + 80; x += jarak) { c.moveTo(x, y); c.lineTo(x + DX * 1.4, yb); }
    c.stroke();
    c.strokeStyle = '#4a5456';
    c.beginPath(); c.moveTo(0, yb); c.lineTo(W, yb); c.stroke();
    c.fillStyle = BESI;
    c.fillRect(0, y, W, 5 * S);
    c.strokeStyle = BESI;
    const rr = 9 * S, jr = 84 * S, ry = y + 5 * S + rr + 1, a = jalan / rr;
    c.lineWidth = 2;
    for (let x = jr * 0.5; x < W + jr; x += jr) {
      c.beginPath(); c.arc(x, ry, rr, 0, 7); c.stroke();
      c.beginPath();
      c.moveTo(x - Math.cos(a) * rr, ry - Math.sin(a) * rr);
      c.lineTo(x + Math.cos(a) * rr, ry + Math.sin(a) * rr);
      c.stroke();
    }
  }

  function silinder(x, y, jari, z0, z1, muka, badan) {
    const ax = x + z0 * DX, ay = y + z0 * DY, bx = x + z1 * DX, by = y + z1 * DY;
    const n = Math.atan2(DY, DX) + SIKU;
    const ox = Math.cos(n) * jari, oy = Math.sin(n) * jari;
    c.fillStyle = badan; c.strokeStyle = TINTA; c.lineWidth = 2;
    c.beginPath(); c.arc(bx, by, jari, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(ax + ox, ay + oy); c.lineTo(bx + ox, by + oy); c.lineTo(bx - ox, by - oy); c.lineTo(ax - ox, ay - oy); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(ax + ox, ay + oy); c.lineTo(bx + ox, by + oy); c.moveTo(ax - ox, ay - oy); c.lineTo(bx - ox, by - oy); c.stroke();
    c.beginPath(); c.arc(ax, ay, jari, 0, 7); c.fillStyle = muka; c.fill(); c.stroke();
    return [ax, ay];
  }

  const gulunganY = () => R + 22 * S;

  function gambarMesinBelakang() {
    const gx = X - r - R, gy = gulunganY();
    c.strokeStyle = BESI; c.lineWidth = 4 * S; c.lineJoin = 'round';
    c.beginPath();
    // satu tiang di belakang ban: lengan atas memegang gulungan, lengan bawah memegang rol
    const tx = X + 36 * S, ay = gy + 0.8 * DY, by = LANTAI - 150 * S;
    c.moveTo(tx, LANTAI + DY - 5 * S); c.lineTo(tx, ay); c.lineTo(gx + 0.8 * DX, ay);
    c.moveTo(tx, by); c.lineTo(X + 0.5 * DX, rol.y + 0.5 * DY);
    c.stroke();
    // pita tegak dari gulungan ke rol
    pita((u, k) => [X - r + melintang(k) * DX, gy + u + melintang(k) * DY], 0, Math.max(0, rol.y - gy), PITA, -umpan);
  }

  function gambarMesinDepan() {
    const [mx, my] = silinder(X - r - R, gulunganY(), R, Z0, Z1, PITA, PITA_GELAP);
    c.strokeStyle = PITA_PUCAT; c.lineWidth = 1;
    for (let i = 1; i < 5; i++) { c.beginPath(); c.arc(mx, my, R * (0.42 + i * 0.12), gulung + i, gulung + i + 4.6); c.stroke(); }
    c.fillStyle = '#f6f7f6'; c.strokeStyle = TINTA; c.lineWidth = 2;
    c.beginPath(); c.arc(mx, my, R * 0.4, 0, 7); c.fill(); c.stroke();
    c.beginPath();
    for (let i = 0; i < 3; i++) { const a = gulung + (i * Math.PI * 2) / 3; c.moveTo(mx, my); c.lineTo(mx + Math.cos(a) * R * 0.4, my + Math.sin(a) * R * 0.4); }
    c.stroke();
    const [kx, ky] = silinder(X, rol.y, r, Z0 - 0.05, Z1 + 0.05, '#f6f7f6', '#c2ccc8');
    const a = -umpan / r;
    c.beginPath(); c.moveTo(kx - Math.cos(a) * r, ky - Math.sin(a) * r); c.lineTo(kx + Math.cos(a) * r, ky + Math.sin(a) * r); c.stroke();
  }

  function gambarEkor() {
    if (ekor < 1) return;
    const sn = Math.sin(ayun.a), cs = Math.cos(ayun.a);
    pita((u, k) => [X - r * 0.2 + u * sn + melintang(k) * DX, rol.y + r * 0.6 + u * cs + melintang(k) * DY], 0, ekor, PITA, -umpan);
  }

  function gambarPenjaga() {
    const x = G + 22 * S, ya = LANTAI - 176 * S;
    c.strokeStyle = BESI; c.lineWidth = 4 * S; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x, LANTAI + DY - 5 * S); c.lineTo(x, ya); c.lineTo(x - 26 * S, ya); c.stroke();
    c.fillStyle = macet && !macet.sah ? '#e2503f' : '#58b487';
    c.lineWidth = 2;
    c.beginPath(); c.arc(x - 34 * S, ya, 9 * S, 0, 7); c.fill(); c.stroke();
  }

  const tenggeran = (b) => P(b, b.w * 0.5, b.h, 0.5);

  // ngengat dilihat dari atas; buka 1 = sayap terentang, 0 = terlipat
  function bentukNgengat(s, buka) {
    c.lineJoin = 'round';
    c.lineWidth = 1.4;
    c.strokeStyle = TINTA;
    for (const sisi of [-1, 1]) {
      c.save();
      c.scale(sisi * (0.34 + 0.66 * buka), 1);
      c.rotate(0.5 * (1 - buka));
      c.fillStyle = '#d9cfbb';
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(s * 0.3, s * 0.02, s * 0.44, s * 0.2, s * 0.32, s * 0.4);
      c.bezierCurveTo(s * 0.2, s * 0.46, s * 0.08, s * 0.34, 0, s * 0.14);
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#a3937a';
      c.beginPath();
      c.moveTo(0, -s * 0.12);
      c.bezierCurveTo(s * 0.18, -s * 0.4, s * 0.46, -s * 0.42, s * 0.56, -s * 0.3);
      c.bezierCurveTo(s * 0.56, -s * 0.06, s * 0.36, s * 0.1, 0, s * 0.06);
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#5d5040';
      c.beginPath(); c.arc(s * 0.35, -s * 0.2, s * 0.055, 0, 7); c.fill();
      c.strokeStyle = '#5d5040';
      c.beginPath();
      c.moveTo(s * 0.2, -s * 0.34); c.quadraticCurveTo(s * 0.24, -s * 0.12, s * 0.16, s * 0.02);
      c.moveTo(s * 0.48, -s * 0.36); c.quadraticCurveTo(s * 0.5, -s * 0.16, s * 0.42, -s * 0.04);
      c.stroke();
      c.strokeStyle = TINTA;
      c.restore();
    }
    c.fillStyle = '#4a4034';
    c.beginPath(); c.ellipse(0, s * 0.04, s * 0.07, s * 0.24, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(0, -s * 0.2, s * 0.075, 0, 7); c.fill();
    c.beginPath();
    c.moveTo(-s * 0.03, -s * 0.26); c.quadraticCurveTo(-s * 0.08, -s * 0.4, -s * 0.2, -s * 0.44);
    c.moveTo(s * 0.03, -s * 0.26); c.quadraticCurveTo(s * 0.08, -s * 0.4, s * 0.2, -s * 0.44);
    c.stroke();
  }

  function gambarNgengat() {
    if (ngengat.keadaan === 'tiada') return;
    const s = 50 * S;
    c.save();
    if (ngengat.keadaan === 'hinggap') {
      const p = tenggeran(macet);
      c.translate(p[0], p[1]);
      c.scale(1, 0.72); // rebah di bidang atas kemasan
      c.rotate(ngengat.hadap * 0.5);
      bentukNgengat(s, 0.55 + 0.45 * Math.cos(ngengat.lompat * Math.PI * 2));
    } else {
      // terbangnya tidak lurus, seperti ngengat di dekat lampu
      const g = kini * 0.001;
      const liar = ngengat.keadaan === 'datang' ? 1 - ngengat.t : Math.min(1, ngengat.t * 3);
      const gx = (Math.sin(g * 9.1) + Math.sin(g * 14.3 + 1)) * 11 * S * liar;
      const gy = (Math.sin(g * 11.7 + 2) + Math.sin(g * 17.9)) * 9 * S * liar;
      c.translate(ngengat.x + gx, ngengat.y + gy);
      c.rotate((ngengat.sx < 0 ? -0.5 : 0.5) + gx * 0.02);
      bentukNgengat(s, 0.5 + 0.5 * Math.sin(kini * 0.05));
    }
    c.restore();
  }

  function lukis() {
    c.clearRect(0, 0, W, H);
    gambarBan();
    gambarPenjaga();
    gambarMesinBelakang();
    const dibawah = kotak.some((b) => !b.polos && !b.potong && b.x + b.w > X);
    if (!dibawah) gambarEkor();
    // dari kanan ke kiri: sisi kiri kemasan yang terlihat, jadi yang kiri menutupi
    for (const b of kotak) gambarKotak(b);
    gambarMesinDepan();
    for (const b of kotak) gambarTambal(b);
    gambarNgengat();
  }

  /* ---------- ngengat ---------- */
  const bez = (p, t) => {
    const q = 1 - t;
    return [0, 1].map((i) => q * q * q * p[0][i] + 3 * q * q * t * p[1][i] + 3 * q * t * t * p[2][i] + t * t * t * p[3][i]);
  };
  function datang(b) {
    const p = tenggeran(b);
    ngengat = { keadaan: 'datang', t: 0, lama: 1.7, lompat: 0, hadap: -1, x: W + 80, y: -40, sx: -1, sy: 0.2,
      jalur: [[W + 90, -50], [p[0] + (W - p[0]) * 0.55, 10], [p[0] + 120 * S, p[1] - 70 * S], p] };
  }
  function kabur() {
    if (ngengat.keadaan === 'tiada' || ngengat.keadaan === 'pergi') return;
    const a = ngengat.keadaan === 'hinggap' ? tenggeran(macet) : [ngengat.x, ngengat.y];
    Object.assign(ngengat, { keadaan: 'pergi', t: 0, lama: 1.5, x: a[0], y: a[1], sx: 1, sy: -1,
      jalur: [a, [a[0] + 50, a[1] - 90], [a[0] + 190, a[1] - 60], [W + 140, -110]] });
  }

  /* ---------- gerak ---------- */
  function perbaiki() {
    if (!macet || macet.tambal) return;
    kabur();
    macet.tambal = { y: LANTAI - macet.h + 30 * S, v: 0, lipat: 0, vl: 0, tunda: 0.2 };
    nBeres++;
    tulis();
  }

  // pegas lipatan: berhenti di sisi kemasan, dengan satu pantulan kecil
  function lipatkan(o, dt) {
    o.vl += (46 * (SIKU - o.lipat) + 14) * dt;
    o.vl *= Math.exp(-5 * dt);
    o.lipat += o.vl * dt;
    if (o.lipat > SIKU) { o.lipat = SIKU; o.vl = o.vl < 0.6 ? 0 : o.vl * -0.28; }
  }

  function maju(dt) {
    const v0 = v;
    v = Math.min(VMAX, v + A * 0.6 * dt);
    let dx = v * dt;
    const depan = kotak.find((b) => b.polos && !b.sah && b.x + b.w <= G + 1);
    if (depan) {
      const sisa = Math.max(0, G - depan.x - depan.w);
      v = Math.min(v, Math.sqrt(2 * A * sisa));
      dx = Math.min(v * dt, sisa);
      if (sisa < 0.6) {
        v = 0; dx = 0;
        if (macet !== depan) { macet = depan; sejakMacet = kini; datang(depan); tulis(); }
      }
    }
    const gaya = dt ? (v - v0) / dt : 0;
    jalan += dx;

    const dibawah = kotak.find((b) => !b.polos && !b.potong && b.x + b.w > X);
    for (const b of kotak) {
      b.x += dx;
      // goyang karena rem dan gas; yang tinggi lebih goyang
      b.vm += (-150 * b.miring - 7 * b.vm - gaya * 0.006 * (b.h / (80 * S)) / S) * dt;
      b.miring += b.vm * dt;
      if (b.potong && (b.lipat < SIKU || b.vl)) lipatkan(b, dt);
      if (!b.polos && !b.potong && b.x - X >= b.ujung) { b.potong = true; ekor = 0; }
      if (!b.hitung && b.x + b.w > G + 2) { b.hitung = true; nLolos++; tulis(); }
      const tb = b.tambal;
      if (!tb) continue;
      if (tb.tunda > 0) tb.tunda -= dt;
      else if (tb.y > 0) {
        tb.v += 1500 * S * dt;
        tb.y = Math.max(0, tb.y - tb.v * dt);
        if (tb.y === 0) b.vm += 0.25;
      } else if (tb.lipat < SIKU || tb.vl) {
        lipatkan(tb, dt);
        if (!b.sah && tb.lipat > 1.5) {
          b.sah = true;
          macet = null;
          tulis();
        }
      }
    }

    // rol naik turun mengikuti tinggi kemasan; diangkat kalau kemasannya terlewat
    const berikut = dibawah || kotak.find((b) => b.x + b.w <= X + 2);
    const lewati = kotak.find((b) => b.polos && b.x + b.w > X - 50 * S && b.x < X + 20 * S);
    let tuju = berikut ? LANTAI - berikut.h - r : LANTAI - 100 * S;
    if (lewati) tuju = Math.min(tuju, LANTAI - lewati.h - r - 20 * S);
    if (dibawah) { rol.y += (tuju - rol.y) * Math.min(1, dt * 30); rol.v = 0; }
    else { rol.v += (190 * (tuju - rol.y) - 24 * rol.v) * dt; rol.y += rol.v * dt; }

    if (dibawah) { umpan += dx; gulung += dx / R; }
    else if (berikut && !lewati) {
      const p = Math.min(berikut.ujung - ekor, 120 * S * dt);
      if (p > 0) { ekor += p; umpan += p; gulung += p / R; ayun.v += p * 0.012; }
    }
    ayun.v += (-60 * ayun.a - 5 * ayun.v - rol.v * 0.01) * dt;
    ayun.a += ayun.v * dt;

    // keluar di kanan, masuk di kiri
    while (kotak.length && kotak[0].x + DX > W + 10) kotak.shift();
    const akhir = kotak[kotak.length - 1];
    if (!akhir || akhir.x - akhir.jarak > -150 * S) {
      const b = baru();
      b.x = (akhir ? akhir.x - akhir.jarak : 0) - b.w;
      kotak.push(b);
    }

    if (ngengat.keadaan === 'datang' || ngengat.keadaan === 'pergi') {
      ngengat.t = Math.min(1, ngengat.t + dt / ngengat.lama);
      const u = ngengat.keadaan === 'pergi' ? Math.pow(ngengat.t, 1.3) : 1 - Math.pow(1 - ngengat.t, 1.7);
      const a = bez(ngengat.jalur, u), z = bez(ngengat.jalur, Math.min(1, u + 0.01));
      ngengat.x = a[0]; ngengat.y = a[1];
      if (u < 0.99) { ngengat.sx = z[0] - a[0]; ngengat.sy = z[1] - a[1]; }
      if (ngengat.t >= 1) {
        if (ngengat.keadaan === 'datang' && macet) { ngengat.keadaan = 'hinggap'; ngengat.lompat = 0.6; macet.vm -= 0.2; }
        else ngengat.keadaan = 'tiada';
      }
    } else if (ngengat.keadaan === 'hinggap') {
      ngengat.lompat = Math.max(0, ngengat.lompat - dt * 1.6);
      if (Math.random() < dt * 0.5) { ngengat.lompat = 1; if (Math.random() < 0.5) ngengat.hadap *= -1; }
    }
    // kalau tidak ada yang menolong, jangan macet selamanya
    if (macet && !macet.tambal && kini - sejakMacet > 11000) perbaiki();
  }

  function tulis() {
    const butuh = !!macet && !macet.tambal;
    tombol.textContent = butuh ? 'Perbaiki' : 'Selipkan bug';
    tombol.classList.toggle('genting', butuh);
    kabar.textContent = butuh
      ? `Antrean berhenti. Kemasan ${macet.id} tidak ada pita cukainya.`
      : `${nLolos} lolos, ${nBeres} diperbaiki.`;
  }

  // supaya ngengatnya jelas, kemasan polos selalu yang terang
  function polosi(b) { b.polos = true; if (b.rupa === RUPA[2]) b.rupa = RUPA[0]; }

  function selipkan() {
    const calon = kotak.find((b) => !b.polos && b.x + b.w < X - 60 * S);
    if (calon) polosi(calon); else sisipan = Math.min(2, sisipan + 1);
  }

  /* gerak dikurangi: satu gambar diam, tombolnya tetap mengubah isinya */
  function diamkan() {
    const b = kotak.find((q) => q.x + q.w < G);
    if (!b) return;
    polosi(b);
    Object.assign(b, { potong: false, tambal: null, sah: false });
    macet = b;
    ngengat = { keadaan: 'hinggap', lompat: 0, hadap: -1 };
  }

  tombol.addEventListener('click', () => {
    if (!tenang) { if (macet && !macet.tambal) perbaiki(); else selipkan(); return; }
    if (!macet) return;
    if (!macet.tambal) { ngengat.keadaan = 'tiada'; macet.tambal = { y: 0, lipat: SIKU }; macet.sah = true; nBeres++; }
    else { macet.tambal = null; macet.sah = false; ngengat.keadaan = 'hinggap'; }
    tulis();
    lukis();
  });

  const kena = (e) => {
    if (!macet || macet.tambal) return false;
    const q = kanvas.getBoundingClientRect();
    const x = e.clientX - q.left, y = e.clientY - q.top;
    return x > macet.x + DX - 14 && x < macet.x + macet.w + 14 && y > LANTAI - macet.h + DY - 60 * S && y < LANTAI + 14;
  };
  kanvas.addEventListener('pointermove', (e) => { kanvas.style.cursor = kena(e) ? 'pointer' : ''; });
  kanvas.addEventListener('click', (e) => { if (kena(e)) tombol.click(); });

  function langkah(t) {
    raf = 0;
    if (!tampak) return;
    const dt = Math.min(0.04, Math.max(0, (t - lalu) / 1000));
    lalu = t;
    kini += dt * 1000;
    maju(dt);
    lukis();
    raf = requestAnimationFrame(langkah);
  }

  susun();
  new ResizeObserver(() => { if (kanvas.clientWidth !== W) susun(); }).observe(kanvas);
  if (!tenang) {
    new IntersectionObserver((e) => {
      tampak = e[0].isIntersecting;
      if (tampak && !raf) { lalu = performance.now(); raf = requestAnimationFrame(langkah); }
    }).observe(kanvas);
  }
})();
