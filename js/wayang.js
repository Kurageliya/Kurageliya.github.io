/* Wayang: tiga orang dapur yang digerakkan per bagian (badan, kepala, lengan, alat).
   Tiap bagian adalah jaring kecil yang dilenturkan tiap frame lalu digambar lewat WebGL;
   mata, alis, mulut, susu, dan butir nasi digambar langsung supaya gerakannya tidak putus.
   Semua angka letak memakai ruang gambar aslinya (2576 x 1438). */
(function () {
  'use strict';
  const ATLAS = [1024, 1142];
  // letak di atlas (x, y, lebar, tinggi) lalu letak di gambar asli
  const BAGIAN = {
    kBadan: [309, 388, 221, 271, 235, 800, 480, 590],
    kKepala: [4, 4, 382, 380, 20, 80, 830, 825],
    kKiri: [394, 689, 288, 184, 115, 900, 625, 400],
    kNasi: [543, 951, 131, 69, 425, 1095, 285, 150],
    kBibir: [678, 951, 156, 53, 400, 1185, 340, 115],
    kKanan: [760, 4, 182, 308, 595, 595, 395, 670],
    bBadan: [4, 689, 265, 258, 1005, 830, 575, 560],
    bKepala: [4, 388, 301, 297, 1000, 245, 655, 645],
    bKiri: [369, 951, 170, 133, 930, 905, 370, 290],
    bKanan: [4, 951, 205, 179, 1225, 895, 445, 390],
    sBadan: [534, 388, 239, 271, 1890, 800, 520, 590],
    sKepala: [390, 4, 366, 317, 1745, 185, 795, 690],
    sKertas: [273, 689, 117, 215, 1975, 970, 255, 468],
    sKiri: [213, 951, 152, 179, 1795, 920, 330, 390],
    sKanan: [686, 689, 156, 182, 2145, 915, 340, 395],
  };
  const DASAR = 1318; // garis meja di ruang gambar
  const GARIS = '#43081f';
  const PETAK = 44;   // kerapatan jaring

  const campur = (a, b, t) => a + (b - a) * t;
  const batas = (v, a, b) => Math.max(a, Math.min(b, v));
  const halus = (t) => { t = batas(t, 0, 1); return t * t * (3 - 2 * t); };
  /** nilai kunci [[waktu, nilai], ...] disambung mulus */
  function kunci(f, k) {
    if (f <= k[0][0]) return k[0][1];
    for (let i = 1; i < k.length; i++) if (f <= k[i][0]) return campur(k[i - 1][1], k[i][1], halus((f - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
    return k[k.length - 1][1];
  }
  class Pegas {
    constructor(k, d, x) { this.k = k; this.d = d; this.x = x || 0; this.v = 0; }
    ke(t, dt) { this.v += ((t - this.x) * this.k - this.v * this.d) * dt; this.x += this.v * dt; return this.x; }
  }

  /* ---------- rangka ----------
     tumpu: titik putar tangan. kaku: kapsul [x1,y1,x2,y2,r] yang ikut tangan sepenuhnya.
     jangkar: ruas yang tetap menempel di badan. Di antaranya lengan melentur. */
  const RIG = {
    koki: {
      cx: 470, leher: [470, 872], ubun: [85, 470], dagu: 860,
      lapis: [['kBadan', 'badan'], ['kKepala', 'kepala'], ['kKanan', 'kanan'], ['kKiri', 'kiri'], ['kNasi', 'nasi'], ['kBibir', 'kiri']],
      kiri: { tumpu: [300, 1190], kaku: [[290, 1185, 310, 1190, 66], [340, 1180, 720, 1200, 80]], jangkar: [[285, 925, 325, 1060]] },
      kanan: { tumpu: [785, 1080], kaku: [[785, 1070, 785, 1070, 74], [795, 1000, 900, 700, 80]], jangkar: [[610, 920, 655, 1090]] },
      mata: [[358, 705, 70, 1, 4, 0.02], [603, 704, 70, -1, -10, 0.02]], iris: 47,
      mulut: { diam: [430, 781, 480, 804, 526, 786], buka: [425, 776, 480, 782, 536, 772], dalam: 70 },
      alis: [[340, 585, 372, 598, 408, 612], [553, 608, 590, 592, 621, 578]], bulu: 0,
    },
    barista: {
      cx: 1308, leher: [1308, 880], ubun: [250, 430], dagu: 850,
      lapis: [['bBadan', 'badan'], ['bKepala', 'kepala'], ['bKanan', 'kanan'], ['bKiri', 'kiri']],
      kiri: { tumpu: [1105, 990], kaku: [[1100, 985, 1100, 985, 62], [1185, 1010, 1180, 1120, 100]], jangkar: [[950, 1040, 968, 1130], [968, 1130, 1040, 1182], [1040, 1182, 1105, 1160]] },
      kanan: { tumpu: [1490, 1190], kaku: [[1490, 1185, 1490, 1185, 62], [1310, 1195, 1430, 1180, 88]], jangkar: [[1505, 920, 1560, 950], [1490, 940, 1496, 1060]] },
      mata: [[1189, 700, 68, 1, 14, 0.06], [1437, 700, 70, -1, -12, -0.03]], iris: 46,
      mulut: { diam: [1287, 786, 1322, 804, 1366, 768], buka: [1283, 770, 1320, 778, 1357, 768], dalam: 46 },
      alis: [[1166, 580, 1200, 570, 1236, 582], [1374, 575, 1411, 564, 1448, 573]], bulu: 1,
    },
    kasir: {
      cx: 2138, leher: [2138, 852], ubun: [190, 520], dagu: 840,
      lapis: [['sBadan', 'badan'], ['sKepala', 'kepala'], ['sKertas', 'kertas'], ['sKiri', 'kiri'], ['sKanan', 'kanan']],
      kiri: { tumpu: [2045, 1135], kaku: [[2045, 1135, 2045, 1135, 72]], jangkar: [[1900, 985, 1960, 1060], [1960, 930, 1985, 1060]] },
      kanan: { tumpu: [2225, 1137], kaku: [[2225, 1137, 2225, 1137, 74]], jangkar: [[2390, 990, 2310, 1060], [2345, 925, 2302, 1060]] },
      mata: [[2006, 674, 70, 1, 14, -0.07], [2262, 674, 70, -1, -12, 0.04]], iris: 48,
      mulut: { diam: [2095, 758, 2130, 776, 2188, 742], buka: [2090, 754, 2135, 762, 2186, 746], dalam: 50 },
      alis: [[1965, 549, 2002, 531, 2045, 533], [2210, 526, 2256, 518, 2300, 546]], bulu: 0,
    },
  };

  const jarakRuas = (x, y, [x1, y1, x2, y2]) => {
    const dx = x2 - x1, dy = y2 - y1, n = dx * dx + dy * dy, t = n ? batas(((x - x1) * dx + (y - y1) * dy) / n, 0, 1) : 0;
    return Math.hypot(x - x1 - dx * t, y - y1 - dy * t);
  };
  function beratLengan(a, x, y) {
    let ke = 1e9, dari = 1e9;
    for (const k of a.kaku) ke = Math.min(ke, jarakRuas(x, y, k) - k[4]);
    if (ke <= 0) return 1;
    for (const j of a.jangkar) dari = Math.min(dari, jarakRuas(x, y, j));
    return halus(dari / (dari + ke));
  }

  // jaring semua bagian, sekali saja
  const JARING = [];
  let nTitik = 0, nSegi = 0;
  for (const nama of Object.keys(RIG)) {
    for (const [b, jenis] of RIG[nama].lapis) {
      const [ax, ay, aw, ah, x, y, w, h] = BAGIAN[b], nx = Math.max(2, Math.round(w / PETAK)), ny = Math.max(2, Math.round(h / PETAK));
      const t = { orang: nama, b, jenis, awal: nTitik, n: (nx + 1) * (ny + 1), x: [], y: [], u: [], v: [], w: [], nx, ny };
      for (let j = 0; j <= ny; j++) {
        for (let i = 0; i <= nx; i++) {
          const px = x + (w * i) / nx, py = y + (h * j) / ny;
          t.x.push(px); t.y.push(py);
          t.u.push((ax + (aw * i) / nx) / ATLAS[0]); t.v.push((ay + (ah * j) / ny) / ATLAS[1]);
          const a = RIG[nama][jenis];
          t.w.push(jenis === 'kiri' || jenis === 'kanan' ? (b === 'kBibir' ? 1 : beratLengan(a, px, py)) : jenis === 'kepala' ? Math.pow(batas((RIG[nama].ubun[1] - py) / (RIG[nama].ubun[1] - RIG[nama].ubun[0]), 0, 1), 1.4) : 0);
        }
      }
      nTitik += t.n; nSegi += nx * ny * 6;
      JARING.push(t);
    }
  }

  /* ---------- keadaan ---------- */
  const KERJA = { koki: 0.95, barista: 2.3, kasir: 1.05 }; // detik satu ayunan
  function baru(nama, i) {
    return {
      nama, i, rig: RIG[nama], f: 0, putar: 0, t: i * 1.7, kedip: 1 + i * 0.8, tutup: 0, sajian: 0, gulir: 0, kena: 0,
      kiri: { dx: 0, dy: 0, a: 0 }, kanan: { dx: 0, dy: 0, a: 0 }, kepala: { dx: 0, dy: 0, a: 0 },
      lompat: new Pegas(210, 12), condong: new Pegas(90, 13), px: new Pegas(150, 9), py: new Pegas(150, 9), nasi: new Pegas(320, 13),
      mx: 0, my: 0, buka: 0.5, mulut: 0, senang: 0, alis: 0, gx: 0, gy: 0, lirik: [0, 0, 1], napas: 0, angkat: 0, alir: [0, 0],
      X: 0, Y: 0, k: 1, turun: 0, sx: 1, sy: 1, sudut: 0, ekorX: 0, ekorY: 0, dulu: null,
    };
  }

  // gerak wajan dan teko menurut fase
  const wajan = (f) => ({
    dx: kunci(f, [[0, 0], [0.2, -12], [0.38, 16], [0.6, 0], [1, 0]]),
    dy: kunci(f, [[0, 0], [0.2, 20], [0.38, -52], [0.58, -8], [0.72, -10], [0.82, 22], [1, 0]]),
    a: kunci(f, [[0, 0], [0.2, 0.07], [0.38, -0.27], [0.6, -0.03], [0.72, -0.04], [0.82, 0.07], [1, 0]]),
  });
  const LEPAS = 0.37, TANGKAP = 0.79, TINGGI = 150;

  function maju(s, o, dt, tatap) {
    const r = s.rig, kerja = o.kerja;
    s.t += dt;
    const cepat = o.mengejar ? 1.45 : 1;
    if (kerja > 0.15 || s.f > 0) {
      s.f += (dt / KERJA[s.nama]) * cepat;
      if (s.f >= 1) { s.f = kerja > 0.3 ? s.f - 1 : 0; s.putar++; }
    }
    const f = s.f, sibuk = f > 0 ? 1 : 0;
    if (o.sajian.length > s.sajian) { s.lompat.v += 1.35; s.kena = 0.75; }
    s.sajian = o.sajian.length;
    s.kena = Math.max(0, s.kena - dt);
    s.lompat.ke(0, dt);
    s.napas = Math.sin(s.t * 1.9);
    const girang = s.kena > 0 ? Math.sin(Math.min(1, (0.75 - s.kena) / 0.45) * Math.PI) : 0;
    const K = s.kiri, N = s.kanan, H = s.kepala;
    let ayun = 0, gx = 0, gy = 0.25, buka = 0.5, mulut = 0, alis = 0, senang = 0, miring = 0;
    K.dx = K.dy = K.a = N.dx = N.dy = N.a = H.dx = H.dy = H.a = 0;

    if (s.nama === 'koki') {
      Object.assign(K, wajan(f));
      const u = (f - LEPAS) / (TANGKAP - LEPAS);
      s.angkat = u > 0 && u < 1 ? 4 * u * (1 - u) : 0;
      if (u >= 1 && s.terbang) s.nasi.v -= 4.2;
      s.terbang = u > 0 && u < 1;
      N.a = kunci(f, [[0, 0], [0.22, -0.1], [0.46, 0.2], [0.82, -0.07], [1, 0]]) + Math.sin(s.t * 1.3) * 0.02;
      N.dy = kunci(f, [[0, 0], [0.24, 16], [0.46, -32], [0.82, 10], [1, 0]]);
      ayun = kunci(f, [[0, 0], [0.2, 9], [0.38, -9], [0.62, 0], [0.83, 10], [1, 0]]);
      H.a = kunci(f, [[0, 0], [0.22, 0.03], [0.48, -0.055], [0.83, 0.025], [1, 0]]);
      miring = kunci(f, [[0, 0], [0.2, 0.022], [0.4, -0.026], [0.8, 0.012], [1, 0]]);
      if (sibuk) { gx = 0.35; gy = 0.75 - 1.25 * s.angkat; buka = 0.55 + 0.45 * s.angkat; mulut = s.angkat * 0.95; alis = s.angkat * 12; }
    } else if (s.nama === 'barista') {
      K.dy = kunci(f, [[0, 0], [0.2, -62], [0.36, -40], [0.5, -56], [0.62, -48], [0.8, 8], [1, 0]]);
      K.dx = kunci(f, [[0, 0], [0.2, 4], [0.34, -8], [0.46, 10], [0.58, -4], [0.75, 0], [1, 0]]);
      K.a = kunci(f, [[0, -0.34], [0.16, -0.3], [0.25, 0.03], [0.55, 0.1], [0.66, -0.4], [1, -0.34]]);
      N.dy = kunci(f, [[0, 0], [0.24, 10], [0.58, 2], [0.74, -22], [0.88, -14], [1, 0]]);
      N.a = kunci(f, [[0, 0], [0.26, 0.07], [0.58, 0.02], [0.76, -0.09], [1, 0]]);
      N.dx = kunci(f, [[0, 0], [0.7, 0], [0.78, 9], [0.86, -9], [0.93, 5], [1, 0]]);
      s.alir[0] = halus((f - 0.22) / 0.09); s.alir[1] = halus((f - 0.57) / 0.09);
      ayun = kunci(f, [[0, 0], [0.2, -6], [0.3, 3], [0.6, 3], [0.74, -4], [1, 0]]);
      H.a = kunci(f, [[0, 0], [0.26, 0.05], [0.58, 0.045], [0.8, -0.04], [1, 0]]);
      miring = kunci(f, [[0, 0], [0.26, 0.016], [0.6, 0.014], [0.8, -0.014], [1, 0]]);
      if (sibuk) { gx = 0.15; gy = 0.8; buka = 0.48; mulut = kunci(f, [[0, 0], [0.66, 0], [0.8, 0.55], [0.95, 0.2], [1, 0]]); alis = kunci(f, [[0, 0], [0.25, 7], [0.6, 7], [1, 0]]); }
    } else {
      const g = Math.sin(f * Math.PI * 2);
      K.dy = -30 * g; N.dy = 30 * g; K.dx = 5 * g; N.dx = 5 * g; K.a = -0.06 * g; N.a = -0.06 * g;
      s.gulir += dt * (sibuk ? 150 * cepat : 0);
      ayun = -Math.abs(g) * 4;
      H.a = g * 0.028; miring = g * 0.012;
      if (sibuk) { const b = (s.t * 0.9 * cepat) % 1; gx = campur(-0.9, 0.9, b < 0.82 ? b / 0.82 : 1 - (b - 0.82) / 0.18); gy = 0.75; buka = 0.56; alis = 4; }
    }

    // menganggur: melirik sana-sini, atau mengikuti penunjuk
    if (!sibuk) {
      s.lirik[2] -= dt;
      if (s.lirik[2] < 0) { s.lirik = [Math.random() * 1.6 - 0.8, Math.random() * 0.8 - 0.2, 1.2 + Math.random() * 2]; }
      gx = s.lirik[0]; gy = s.lirik[1];
      if (tatap) { const d = s.k * 260; gx = batas((tatap.x - s.X) / d, -1, 1); gy = batas((tatap.y - (s.Y - 600 * s.k)) / d, -1, 1); buka = 0.66; }
      if (s.nama === 'barista') { K.dy += Math.sin(s.t * 1.1) * 4; } else K.dy += Math.sin(s.t * 1.4) * 3;
      H.a += Math.sin(s.t * 0.8 + s.i) * 0.012;
    }
    // membaca kertas di atas
    if (o.lihat > 0) {
      const l = Math.sin(Math.min(1, (1 - o.lihat) * 2.6 + 0.02) * Math.PI * 0.5) * halus(o.lihat * 3);
      H.dy -= 16 * l; H.a += (s.i - 1 || 0.6) * 0.03 * l;
      gy = campur(gy, -1, l); gx = campur(gx, 0, l); buka = campur(buka, 1, l); alis += 9 * l; mulut = Math.max(mulut, 0.28 * l);
    }
    // selesai satu pesanan
    if (girang > 0) { K.dy -= 26 * girang; N.dy -= 34 * girang; N.a += 0.12 * girang; senang = girang; mulut = Math.max(mulut, 0.85 * girang); alis += 10 * girang; H.a += 0.03 * girang * (s.putar % 2 ? 1 : -1); }
    if (!o.ada) { buka = 0; mulut = 0; gx = 0; }
    else if (o.hadir < 0.9) { buka = 1; mulut = 0.5; alis += 8; }

    H.dy += ayun * 0.9 + s.napas * 2.2;
    s.condong.ke(miring, dt);
    s.sudut = s.condong.x + Math.sin(s.t * 0.9 + s.i) * 0.005;
    const rata = (v, t, laju) => v + (t - v) * (1 - Math.exp(-laju * dt));
    s.gx = rata(s.gx, gx, 13); s.gy = rata(s.gy, gy, 13); s.buka = rata(s.buka, buka, 15); s.mulut = rata(s.mulut, mulut, 16); s.alis = rata(s.alis, alis, 14); s.senang = rata(s.senang, senang, 20);
    s.mx = rata(s.mx, s.gx * 5, 8); s.my = rata(s.my, s.gy * 4, 8);
    s.kedip -= dt;
    if (s.kedip < -0.17) s.kedip = Math.random() < 0.18 ? 0.12 : 1.8 + Math.random() * 3.2;
    s.tutup = s.kedip < 0 ? Math.sin(Math.min(1, -s.kedip / 0.17) * Math.PI) : 0;
    s.nasi.ke(0, dt);
    s.sy = 1 - ayun * 0.0022 + s.lompat.x * 0.42;
    s.sx = 1 + ayun * 0.0014 - s.lompat.x * 0.3;

    // ekor: topi dan rambut tertinggal sedikit dari kepalanya
    const hx = r.cx + H.dx + Math.sin(s.sudut + H.a * 0.8) * 620, hy = DASAR - 900 * s.sy + H.dy + s.turun / Math.max(0.01, s.k);
    if (!s.dulu) { s.px.x = hx; s.py.x = hy; s.dulu = 1; }
    s.px.ke(hx, dt); s.py.ke(hy, dt);
    s.ekorX = batas((s.px.x - hx) * 1.5, -46, 46); s.ekorY = batas((s.py.x - hy) * 0.8, -46, 46);
  }

  /* ---------- lenturan titik ---------- */
  let Px = 0, Py = 0;
  function akar(s) {
    const x = (Px - s.rig.cx) * s.sx, y = (Py - DASAR) * s.sy, co = Math.cos(s.sudut), si = Math.sin(s.sudut);
    Px = s.X + (x * co - y * si) * s.k; Py = s.Y + s.turun + (x * si + y * co) * s.k;
  }
  function badan(s) {
    const t = batas((DASAR - Py) / 420, 0, 1);
    Px = s.rig.cx + (Px - s.rig.cx) * (1 + s.napas * 0.007 * Math.sin(t * Math.PI));
    Py -= s.napas * 2.4 * t;
  }
  function putar(a, tx, ty, dx, dy) {
    const x = Px - tx, y = Py - ty, co = Math.cos(a), si = Math.sin(a);
    Px = tx + x * co - y * si + dx; Py = ty + x * si + y * co + dy;
  }
  function lengan(s, sisi, w) {
    const p = s[sisi], t = s.rig[sisi].tumpu, x0 = Px, y0 = Py;
    // putarannya cepat habis ke arah badan, geserannya pelan-pelan
    putar(p.a * w, t[0], t[1], 0, 0);
    const q = w * w;
    Px = campur(x0, Px, q) + p.dx * w; Py = campur(y0, Py, q) + p.dy * w;
  }
  function kepala(s, w) {
    const H = s.kepala, l = s.rig.leher;
    Px += s.ekorX * w; Py += s.ekorY * 0.7 * w;
    putar(H.a, l[0], l[1], H.dx, H.dy - s.napas * 2.4);
  }
  function nasi(s) {
    const u = (s.f - LEPAS) / (TANGKAP - LEPAS), t = s.rig.kiri.tumpu;
    const cx = 568, cy = 1224, g = s.nasi.x;
    // menggembung saat jatuh, memanjang saat melayang
    const ry = 1 + g * 0.5 + s.angkat * 0.1, rx = 1 - g * 0.35 - s.angkat * 0.05;
    const sisiX = (Px - cx) / 130;
    Px = cx + (Px - cx) * rx; Py = cy + (Py - cy) * ry;
    let p = s.kiri;
    if (u > 0 && u < 1) {
      const a = wajan(LEPAS), b = wajan(TANGKAP);
      p = { dx: campur(a.dx, b.dx, u), dy: campur(a.dy, b.dy, u), a: campur(a.a, b.a, u) };
      putar(Math.sin(u * Math.PI * 2) * 0.16, cx, cy - 40, 0, 0);
      Py -= s.angkat * TINGGI * (1 + 0.15 * sisiX * sisiX + 0.1 * sisiX * Math.cos(u * Math.PI));
    }
    putar(p.a, t[0], t[1], p.dx, p.dy);
  }
  function kertas(s) {
    const t = (Py - 1000) / 440, amp = s.f > 0 ? 1 : 0.45;
    s.gel = s.gel === undefined ? amp : s.gel;
    Px += Math.sin(Py * 0.013 - s.t * 4.2) * 11 * s.gel * batas(t, 0, 1);
    if (Py < 1062) { // gulungan atasnya terayun
      const a = Math.sin(s.t * 5.1) * 0.035 * s.gel + s.ekorY * 0.0016;
      putar(a, 2130, 1066, 0, (s.kanan.dy + s.kiri.dy) * 0.2 - s.gel * 4 * (1 + Math.sin(s.t * 8)));
    }
  }
  function lentur(s, jenis, w) {
    if (jenis === 'kepala') kepala(s, w);
    else {
      if (jenis === 'kiri' || jenis === 'kanan') lengan(s, jenis, w);
      else if (jenis === 'nasi') nasi(s);
      else if (jenis === 'kertas') kertas(s);
      badan(s);
    }
    akar(s);
  }
  /** letak di layar untuk satu titik gambar */
  function titik(s, x, y, jenis, w) { Px = x; Py = y; lentur(s, jenis || 'badan', w === undefined ? 1 : w); return [Px, Py]; }

  /* ---------- WebGL ---------- */
  function penggambar(gambar) {
    const kanvas = document.createElement('canvas');
    kanvas.className = 'lapis';
    kanvas.setAttribute('aria-hidden', 'true');
    const gl = kanvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return null;
    let hidup = true;
    kanvas.addEventListener('webglcontextlost', () => { hidup = false; });
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, '#version 300 es\nlayout(location=0) in vec2 p; layout(location=1) in vec2 u; uniform vec2 z; out vec2 v; void main(){ v=u; gl_Position=vec4(p.x/z.x*2.-1., 1.-p.y/z.y*2., 0., 1.); }'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float; uniform sampler2D t; in vec2 v; out vec4 w; void main(){ w=texture(t, v, -0.6); }'));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const z = gl.getUniformLocation(prog, 'z');
    const letak = new Float32Array(nTitik * 2), uv = new Float32Array(nTitik * 2), urut = new Uint16Array(nSegi);
    let q = 0;
    for (const m of JARING) {
      for (let i = 0; i < m.n; i++) { uv[(m.awal + i) * 2] = m.u[i]; uv[(m.awal + i) * 2 + 1] = m.v[i]; }
      for (let j = 0; j < m.ny; j++) for (let i = 0; i < m.nx; i++) { const a = m.awal + j * (m.nx + 1) + i, b = a + 1, c = a + m.nx + 1, d = c + 1; urut.set([a, b, c, b, d, c], q); q += 6; }
    }
    const bufP = gl.createBuffer(), bufU = gl.createBuffer(), bufI = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufU); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufP); gl.bufferData(gl.ARRAY_BUFFER, letak, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, urut, gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !(window.ImageBitmap && gambar instanceof ImageBitmap));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gambar);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let letakCss = '';
    const lukis = function (kumpulan, W, atas, bawah, dpr) {
      if (!hidup) return false;
      const w = Math.round(W * dpr), h = Math.round((bawah - atas) * dpr);
      if (kanvas.width !== w || kanvas.height !== h) { kanvas.width = w; kanvas.height = h; }
      for (const m of JARING) {
        const s = kumpulan[m.orang];
        for (let i = 0; i < m.n; i++) {
          Px = m.x[i]; Py = m.y[i];
          lentur(s, m.jenis, m.w[i]);
          letak[(m.awal + i) * 2] = Px; letak[(m.awal + i) * 2 + 1] = Py - atas;
        }
      }
      const css = atas + 'px ' + (bawah - atas) + 'px';
      if (css !== letakCss) { letakCss = css; kanvas.style.top = atas + 'px'; kanvas.style.height = bawah - atas + 'px'; }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(z, W, bawah - atas);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, letak);
      gl.drawElements(gl.TRIANGLES, nSegi, gl.UNSIGNED_SHORT, 0);
      return true;
    };
    return { kanvas, lukis };
  }
  // tanpa WebGL: bagian-bagiannya ditempel apa adanya
  function tempel(c, gambar, kumpulan) {
    for (const m of JARING) {
      const s = kumpulan[m.orang], [ax, ay, aw, ah, x, y, w, h] = BAGIAN[m.b];
      c.drawImage(gambar, ax, ay, aw, ah, s.X + (x - s.rig.cx) * s.k, s.Y + s.turun + (y - DASAR) * s.k, w * s.k, h * s.k);
    }
  }

  /* ---------- wajah ---------- */
  function garis(c, p, tebal) { c.lineWidth = tebal; c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(2 * p[2] - (p[0] + p[4]) / 2, 2 * p[3] - (p[1] + p[5]) / 2, p[4], p[5]); c.stroke(); }
  function mata(c, s, [cx, cy, rx, m, geser, miring]) {
    const r = s.rig, b = s.buka * (1 - s.tutup), ser = halus((s.senang - 0.35) / 0.3);
    // kelopak: luar, tengah, dalam, untuk tertutup, sayu, terbuka
    const T = [10, 27, 12], Y = [-27, -29, -29], B = [-12, -60, -34], S = [12, -34, 10];
    const v = (i) => campur(b < 0.5 ? campur(T[i], Y[i], b / 0.5) : campur(Y[i], B[i], (b - 0.5) / 0.5), S[i], ser);
    const L = v(0), M = v(1), D = v(2), alas = campur(M + 2, 52, halus(b / 0.4) * (1 - ser));
    c.save();
    c.translate(cx + s.mx * 0.6, cy + s.my * 0.5); c.rotate(miring); c.scale(m, 1);
    const ctrl = (M - 0.125 * (L + D)) / 0.75, cx1 = rx * 0.58;
    if (alas > M + 8) {
      c.save();
      const bawah = (alas - 0.25 * (L + D) / 2) / 0.75;
      c.beginPath(); c.moveTo(-rx, L); c.bezierCurveTo(-cx1, ctrl, cx1, ctrl, rx, D); c.bezierCurveTo(rx * 0.96, bawah, -rx * 0.96, bawah, -rx, L); c.closePath();
      c.fillStyle = '#fffdfb'; c.fill(); c.clip();
      const R = r.iris, ix = (geser + s.gx * 17) * m, iy = 4 + s.gy * 17 - (b > 0.5 ? (b - 0.5) * 8 : 0);
      c.beginPath(); c.ellipse(ix, iy, R, R * 1.02, 0, 0, 7); c.fillStyle = '#5c3049'; c.fill();
      c.save(); c.clip();
      c.beginPath(); c.ellipse(ix, iy + R * 0.95, R * 0.82, R * 0.62, 0, 0, 7); c.fillStyle = '#94797a'; c.fill();
      c.restore();
      c.lineWidth = 7; c.strokeStyle = GARIS; c.beginPath(); c.ellipse(ix, iy, R, R * 1.02, 0, 0, 7); c.stroke();
      const kilau = halus((b - 0.6) / 0.25);
      if (kilau > 0) { c.globalAlpha = kilau; c.beginPath(); c.arc(ix - 14 * m, iy - 18, 11, 0, 7); c.fillStyle = '#fff'; c.fill(); }
      c.restore();
    }
    c.strokeStyle = GARIS; c.lineCap = 'round';
    c.lineWidth = campur(14, 12, b); c.beginPath(); c.moveTo(-rx - 4, L + 1); c.bezierCurveTo(-cx1, ctrl, cx1, ctrl, rx + 2, D); c.stroke();
    if (r.bulu) { c.lineWidth = 7; c.beginPath(); c.moveTo(-rx + 2, L - 2); c.lineTo(-rx - 10, L - 15); c.moveTo(-rx + 20, L - 8 - b * 8); c.lineTo(-rx + 12, L - 22 - b * 10); c.stroke(); }
    if (b > 0.25 && ser < 0.5) { c.globalAlpha = 0.6; c.lineWidth = 4; c.beginPath(); c.moveTo(-18, M - 22); c.quadraticCurveTo(6, M - 28, 28, M - 20); c.stroke(); }
    c.restore();
  }
  function mulut(c, s) {
    const { diam: a, buka: b, dalam } = s.rig.mulut, m = halus(s.mulut);
    c.save();
    c.translate(s.mx, s.my);
    const p = a.map((v, i) => campur(v, b[i], m)), cx = 2 * p[2] - (p[0] + p[4]) / 2, cy = 2 * p[3] - (p[1] + p[5]) / 2;
    c.strokeStyle = GARIS; c.lineJoin = 'round'; c.lineCap = 'round';
    if (m > 0.03) {
      const d = dalam * m, bawah = (p[1] + p[5]) / 2 + d * 1.5;
      c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(cx, cy, p[4], p[5]); c.bezierCurveTo(p[4] - 8, bawah, p[0] + 14, bawah, p[0], p[1]); c.closePath();
      c.save(); c.fillStyle = '#7c2534'; c.fill(); c.clip();
      c.beginPath(); c.ellipse((p[0] + p[4]) / 2, (p[1] + p[5]) / 2 + d * 1.15, (p[4] - p[0]) * 0.4, d * 0.62, 0, 0, 7); c.fillStyle = '#ff9587'; c.fill();
      c.restore();
    }
    if (m > 0.03) { c.lineWidth = 9; c.stroke(lingkar(p, cx, cy, dalam * m)); } else garis(c, p, 9);
    c.restore();
  }
  function lingkar(p, cx, cy, d) {
    const q = new Path2D(), bawah = (p[1] + p[5]) / 2 + d * 1.5;
    q.moveTo(p[0], p[1]); q.quadraticCurveTo(cx, cy, p[4], p[5]); q.bezierCurveTo(p[4] - 8, bawah, p[0] + 14, bawah, p[0], p[1]); q.closePath();
    return q;
  }
  function wajah(c, s) {
    const H = s.kepala, l = s.rig.leher;
    c.save();
    c.translate(s.X, s.Y + s.turun); c.scale(s.k, s.k); c.rotate(s.sudut); c.scale(s.sx, s.sy); c.translate(-s.rig.cx, -DASAR);
    c.translate(l[0] + H.dx, l[1] + H.dy - s.napas * 2.4); c.rotate(H.a); c.translate(-l[0], -l[1]);
    for (const e of s.rig.mata) mata(c, s, e);
    c.strokeStyle = GARIS; c.lineCap = 'round';
    for (const a of s.rig.alis) garis(c, [a[0] + s.mx, a[1] - s.alis + s.my, a[2] + s.mx, a[3] - s.alis * 1.3 + s.my, a[4] + s.mx, a[5] - s.alis + s.my], 8);
    mulut(c, s);
    c.restore();
  }

  /* ---------- pernak-pernik ---------- */
  const BUTIR = [[-0.9, 1.1, '#f6cf94'], [-0.45, 1.35, '#6fa653'], [0.1, 1.5, '#f6cf94'], [0.5, 1.28, '#e88746'], [0.95, 1.12, '#f6cf94'], [-0.2, 1.18, '#e88746'], [0.72, 1.45, '#f6cf94']];
  function butir(c, s) {
    const u = (s.f - LEPAS) / (TANGKAP - LEPAS);
    if (u <= 0 || u >= 1) return;
    const a = wajan(LEPAS), b = wajan(TANGKAP);
    c.strokeStyle = GARIS;
    BUTIR.forEach(([vx, h, w], i) => {
      const acak = ((s.putar * 37 + i * 53) % 17) / 17 - 0.5;
      Px = 570 + vx * (60 + 75 * u) + acak * 50; Py = 1150 + campur(a.dy, b.dy, u) - 4 * u * (1 - u) * TINGGI * (h + acak * 0.2);
      badan(s); akar(s);
      const uk = s.k * Math.min(1, u * 5, (1 - u) * 5);
      c.lineWidth = 4.5 * uk;
      c.beginPath(); c.ellipse(Px, Py, 10 * uk, 7.5 * uk, vx + u * 7, 0, 7); c.fillStyle = w; c.fill(); c.stroke();
    });
  }
  function susu(c, s) {
    const [kep, ek] = s.alir;
    if (s.f <= 0 || kep <= 0.01 || ek >= 0.99) return;
    const a = titik(s, 1276, 1086, 'kiri'), b = titik(s, 1312, 1156, 'kanan');
    const q = [a[0] + (b[0] - a[0]) * 0.75, a[1] - 2 * s.k], t0 = ek, t1 = kep, n = 12;
    const di = (t) => [(1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * q[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * q[1] + t * t * b[1]];
    c.lineCap = kep > 0.97 && ek < 0.03 ? 'butt' : 'round'; c.lineJoin = 'round';
    for (const [w, tebal] of [[GARIS, 34], ['#fffdf9', 20]]) {
      c.strokeStyle = w; c.lineWidth = tebal * s.k; c.beginPath();
      for (let i = 0; i <= n; i++) { const p = di(campur(t0, t1, i / n)); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }
      c.stroke();
    }
    c.lineCap = 'butt';
  }
  function tulisan(c, s) {
    c.strokeStyle = 'rgba(84,60,66,.55)'; c.lineCap = 'round'; c.lineWidth = 7 * s.k;
    const jarak = 46;
    for (let i = -1; i < 9; i++) {
      const y = 1080 + i * jarak + (s.gulir % jarak), no = i - Math.floor(s.gulir / jarak);
      if (y < 1084 || y > 1420) continue;
      const tengah = y < 1215 ? 2133 : y < 1290 ? 2142 : campur(2142, 2082, halus((y - 1280) / 140));
      const sempit = y > 1060 && y < 1222, lb = sempit ? 13 : 46, acak = Math.abs(Math.sin(no * 12.9)) * (sempit ? 4 : 26);
      const p = titik(s, tengah - lb, y, 'kertas'), q = titik(s, tengah + lb - acak, y, 'kertas');
      c.globalAlpha = batas((y - 1084) / 20, 0, 1);
      c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke();
    }
    c.globalAlpha = 1; c.lineCap = 'butt';
  }

  /* ---------- luar ---------- */
  window.Wayang = function (alamat, panggung, sebelum, siap) {
    const kumpulan = {};
    Object.keys(RIG).forEach((n, i) => { kumpulan[n] = baru(n, i); });
    let gambar = null, gl = null;
    const im = new Image();
    im.decoding = 'async';
    im.src = alamat;
    // diurai dulu di luar utas utama supaya gulirannya tidak tersendat
    im.decode()
      .then(() => (window.createImageBitmap ? createImageBitmap(im, { premultiplyAlpha: 'premultiply' }).catch(() => im) : im))
      .then((b) => {
        try { gl = penggambar(b); } catch (e) { gl = null; }
        if (gl) panggung.insertBefore(gl.kanvas, sebelum);
        gambar = im;
        siap();
      })
      .catch(() => {});
    return {
      siap: () => !!gambar,
      letak(nama, X, Y, k, turun) { const s = kumpulan[nama]; s.X = X; s.Y = Y; s.k = k; s.turun = turun; },
      maju(nama, o, dt, tatap) { const s = kumpulan[nama]; maju(s, o, dt, tatap); s.gel = campur(s.gel === undefined ? 0.45 : s.gel, s.f > 0 ? 1 : 0.45, Math.min(1, dt * 4)); },
      gambar(c, W, atas, bawah, dpr) {
        if (!gambar) return;
        c.save();
        c.beginPath(); c.rect(0, atas, W, bawah - atas); c.clip();
        if (!gl || !gl.lukis(kumpulan, W, atas, bawah, dpr)) { if (gl) { gl.kanvas.remove(); gl = null; } tempel(c, gambar, kumpulan); }
        for (const n of Object.keys(kumpulan)) wajah(c, kumpulan[n]);
        butir(c, kumpulan.koki);
        susu(c, kumpulan.barista);
        tulisan(c, kumpulan.kasir);
        c.restore();
      },
      titik: (nama, x, y, jenis) => titik(kumpulan[nama], x, y, jenis),
      keadaan: kumpulan,
    };
  };
})();
