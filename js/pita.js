/* Ban berjalan yang menempel pita cukai.
   Satu pesanan berisi enam kemasan, dan gulungannya pas untuk jumlah pita yang dipesan.
   Kalau jumlah pitanya salah, gulungannya habis dan ban berhenti sampai jumlahnya dibetulkan. */
(function () {
  'use strict';
  const wadah = document.querySelector('.lintasan');
  const kanvas = wadah && wadah.querySelector('canvas');
  if (!kanvas) return;
  const c = kanvas.getContext('2d');
  const tombol = document.querySelector('[data-bug]');
  const kabar = document.querySelector('[data-kabar]');
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = bahasa.t;

  const TINTA = '#0b0d0e', BESI = '#79847f', PITA = '#c2352a', PITA_GELAP = '#93241c', PITA_PUCAT = '#f0c0b8';
  const PAKET = 6, KURANG = 4;
  const UKURAN = [[92, 76], [70, 108], [120, 58], [84, 92]];
  // [depan, atas, samping]
  const RUPA = [['#c79d6d', '#e3c295', '#8e6b46'], ['#d9d2c2', '#efe9dc', '#a39c8c'], ['#5d6f74', '#7a8d92', '#3f4d51']];
  const Z0 = 0.27, Z1 = 0.73;
  const SIKU = Math.PI / 2;

  let W = 0, H = 0, S = 1, DX = 0, DY = 0, LANTAI = 0, X = 0, HENTI = 0, R = 0, r = 0, VMAX = 0, A = 0;
  let kotak = [], v = 0, jalan = 0, gulung = 0, umpan = 0, urut = 0;
  let rol = { y: 0, v: 0 }, ekor = 0, ayun = { a: 0, v: 0 };
  // isi: sisa gulungan 0..1. Pita tegak tergambar dari lepas sampai turun (0 di gulungan, 1 di rol)
  let isi = 1, turun = 1, lepas = 0, kilat = 0;
  let pesanan = null, sasaran = null, salahBerikut = false;
  let macet = null, sejakMacet = 0, selesai = null;
  let tampak = false, raf = 0, lalu = 0, kini = 0;

  /* ---------- susunan ---------- */
  function baru() {
    const i = urut++, ke = (i % PAKET) + 1;
    if (ke === 1) {
      const n = i / PAKET;
      // sesekali jumlahnya salah sendiri, supaya ceritanya kelihatan tanpa diklik
      pesanan = { no: 12 + n, pita: n % 3 === 1 || salahBerikut ? KURANG : PAKET, pakai: 0, sudah: 0, tambah: 0 };
      if (salahBerikut) { sasaran = pesanan; salahBerikut = false; }
    }
    const [w, h] = UKURAN[(i * 3 + (i >> 2)) % UKURAN.length];
    const b = { o: pesanan, id: pesanan.no + '-' + ke, w: w * S, h: h * S, rupa: RUPA[[0, 1, 0, 2, 1, 0, 2][i % 7]], x: 0,
      // antar pesanan renggang, waktu untuk memasang gulungan baru
      jarak: (74 + ((i * 53) % 40) + (ke === PAKET ? 60 : 0)) * S,
      mulai: false, potong: false, lipat: 0, vl: 0, miring: 0, vm: 0 };
    b.ujung = Math.min(34 * S, b.h * 0.44);
    return b;
  }

  // pesanan yang sedang dikerjakan mesin
  const kerja = () => (kotak.find((b) => !b.potong) || { o: pesanan }).o;
  const salahnya = () => {
    const o = kerja();
    if (o.pita < PAKET) return o;
    return sasaran && sasaran.pita < PAKET ? sasaran : null;
  };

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
    HENTI = X - 12 * S;
    R = 40 * S; r = 13 * S;
    VMAX = 128 * S; A = 300 * S;
    kotak = []; v = 0; urut = 0; pesanan = null; sasaran = null; salahBerikut = false;
    macet = null; selesai = null; turun = 1; lepas = 0; kilat = 0;
    let x = W * 0.97;
    while (x > -260) { const b = baru(); x -= b.w; b.x = x; x -= b.jarak; kotak.push(b); }
    if (tenang) {
      const depan = kotak.find((b) => b.x + b.w <= HENTI);
      const geser = depan ? HENTI - depan.x - depan.w : 0;
      for (const b of kotak) b.x += geser;
    }
    // yang sudah lewat rol dianggap sudah berpita
    for (const b of kotak) {
      if (b.x + b.w > X) { b.mulai = true; b.o.pakai++; }
      if (b.x >= X + b.ujung) { b.potong = true; b.lipat = SIKU; b.o.sudah++; }
    }
    for (const b of kotak) if (b.o.pakai > b.o.pita) b.o.pita = PAKET;
    const o = kerja(), pas = kotak.find((b) => !b.potong);
    isi = (o.pita - o.pakai) / PAKET;
    rol = { y: LANTAI - (pas ? pas.h : 80 * S) - r, v: 0 }; ekor = 24 * S;
    if (tenang) kosongkan(o);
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

    if (b.x + b.w <= X) return;
    pita((u, k) => P(b, u, b.h, melintang(k)), Math.max(0, X - b.x), b.w, PITA, 0);
    const panjang = b.potong ? b.ujung : Math.min(b.ujung, b.x - X);
    if (panjang > 0.6) {
      pita((u, k) => { const p = P(b, 0, b.h, melintang(k)); return [p[0] - u * Math.cos(b.lipat), p[1] + u * Math.sin(b.lipat)]; },
        0, panjang, b.lipat > 0.5 ? PITA_GELAP : PITA, 0);
    }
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

  const gulunganX = () => X - r - R;
  const gulunganY = () => R + 22 * S;
  const jari = () => R * (0.44 + 0.56 * Math.max(0, Math.min(1, isi)));

  function gambarMesinBelakang() {
    const gx = gulunganX(), gy = gulunganY();
    c.strokeStyle = BESI; c.lineWidth = 4 * S; c.lineJoin = 'round';
    c.beginPath();
    // satu tiang di belakang ban: lengan atas memegang gulungan, lengan bawah memegang rol
    const tx = X + 36 * S, ay = gy + 0.8 * DY, by = LANTAI - 150 * S;
    c.moveTo(tx, LANTAI + DY - 5 * S); c.lineTo(tx, ay); c.lineTo(gx + 0.8 * DX, ay);
    c.moveTo(tx, by); c.lineTo(X + 0.5 * DX, rol.y + 0.5 * DY);
    c.stroke();
    // pita dari tepi gulungan ke rol; gulungannya mengecil, jadi pitanya makin miring
    const t = Math.max(1, rol.y - gy), xa = gx + jari(), xb = X - r;
    pita((u, k) => [xa + (xb - xa) * (u / t) + melintang(k) * DX, gy + u + melintang(k) * DY], t * lepas, t * turun, PITA, -umpan);
  }

  function gambarMesinDepan() {
    const rd = jari(), ada = isi > 0.015;
    const [mx, my] = silinder(gulunganX(), gulunganY(), rd, Z0, Z1, ada ? PITA : '#b9a58a', ada ? PITA_GELAP : '#8b785d');
    c.strokeStyle = PITA_PUCAT; c.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const q = R * (0.42 + i * 0.12);
      if (ada && q < rd - 2) { c.beginPath(); c.arc(mx, my, q, gulung + i, gulung + i + 4.6); c.stroke(); }
    }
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

  /* papan pesanan: satu petak per kemasan dan per pita */
  function gambarPapan() {
    const o = kerja(), kurang = o.pita < PAKET;
    const f = Math.max(12.5, 14 * S), baris = f * 1.42, tepi = 11 * S;
    const pw = 9 * S, pj = 4 * S;
    c.textBaseline = 'alphabetic';
    c.font = `500 ${f}px "Mona Sans", sans-serif`;
    const label = [T('Packages', 'Kemasan'), T('Stamps', 'Pita')];
    const lw = Math.max(...label.map((t) => c.measureText(t).width)) + 11 * S, nw = c.measureText('6').width;
    const w = tepi * 2 + lw + PAKET * (pw + pj) + 7 * S + nw, h = tepi * 2 + baris * 2 + f;
    const tx = X + 36 * S, x = Math.min(tx + 16 * S, W - w - 4), y = 12 * S;
    c.strokeStyle = BESI; c.lineWidth = 4 * S;
    c.beginPath(); c.moveTo(tx, y + h * 0.55); c.lineTo(x, y + h * 0.55); c.stroke();
    c.fillStyle = '#0e1112'; c.lineWidth = 2; c.strokeStyle = macet ? '#e2503f' : BESI;
    c.beginPath(); c.rect(x, y, w, h); c.fill(); c.stroke();

    let ty = y + tepi + f * 0.82;
    c.textAlign = 'left';
    c.fillStyle = '#ebe7dd';
    c.font = `600 ${f}px "Mona Sans", sans-serif`;
    c.fillText(T('Order ', 'Pesanan ') + o.no, x + tepi, ty);
    c.textAlign = 'right';
    c.fillStyle = macet ? '#ef8371' : '#a7aca5';
    c.fillText(macet ? T('stopped', 'berhenti') : `${o.sudah}/${PAKET}`, x + w - tepi, ty);
    for (const [nama, jumlah, pita] of [[label[0], PAKET, false], [label[1], o.pita, true]]) {
      ty += baris;
      c.textAlign = 'left';
      c.font = `500 ${f}px "Mona Sans", sans-serif`;
      c.fillStyle = '#a7aca5';
      c.fillText(nama, x + tepi, ty);
      for (let i = 0; i < PAKET; i++) {
        const px = x + tepi + lw + i * (pw + pj), py = ty - f * 0.72, ph = f * 0.72;
        if (pita && i >= o.pita) {
          c.strokeStyle = '#ef8371'; c.lineWidth = 1.2; c.setLineDash([2, 2]);
          c.strokeRect(px + 0.6, py + 0.6, pw - 1.2, ph - 1.2);
          c.setLineDash([]);
          continue;
        }
        c.fillStyle = pita ? (i < o.pakai ? '#5c2420' : '#d8463a') : (i < o.sudah ? '#e3c295' : '#5a503f');
        c.fillRect(px, py, pw, ph);
      }
      c.textAlign = 'right';
      c.font = `600 ${f}px "Mona Sans", sans-serif`;
      c.fillStyle = pita && kilat > 0 ? '#f2ab4e' : pita && kurang ? '#ef8371' : '#ebe7dd';
      c.fillText(String(jumlah), x + w - tepi, ty);
    }
  }

  function lukis() {
    c.clearRect(0, 0, W, H);
    gambarBan();
    gambarMesinBelakang();
    if (!kotak.some((b) => b.mulai && !b.potong)) gambarEkor();
    // dari kanan ke kiri: sisi kiri kemasan yang terlihat, jadi yang kiri menutupi
    for (const b of kotak) gambarKotak(b);
    gambarMesinDepan();
    gambarPapan();
  }

  /* ---------- jumlah pita ---------- */
  function salahkan() {
    const o = kerja();
    selesai = null; kilat = 1;
    if (o.pakai < PAKET) { o.pita = Math.max(KURANG, o.pakai); o.tambah = 0; return; }
    // pesanan ini sudah terlanjur lengkap, jadi yang salah pesanan berikutnya
    const b = kotak.find((q) => q.o !== o && !q.mulai);
    if (b) { b.o.pita = KURANG; sasaran = b.o; } else salahBerikut = true;
  }

  function betulkan() {
    const o = macet || salahnya();
    if (!o) return;
    o.tambah = PAKET - o.pita;
    o.pita = PAKET;
    macet = null; selesai = null; kilat = 1;
    if (o !== kerja()) o.tambah = 0;
  }

  // gambar diam: gulungan habis tepat di depan mesin
  function kosongkan(o) {
    o.pita = o.pakai; o.tambah = 0;
    macet = o; isi = 0; turun = 0; lepas = 0; ekor = 0;
  }

  /* ---------- gerak ---------- */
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
    const depan = kotak.find((b) => !b.mulai);
    const habis = !!depan && depan.o.pakai >= depan.o.pita;
    if (depan && (habis || turun < 1)) {
      const sisa = Math.max(0, HENTI - depan.x - depan.w);
      v = Math.min(v, Math.sqrt(2 * A * sisa));
      dx = Math.min(v * dt, sisa);
      if (sisa < 0.6) {
        v = 0; dx = 0;
        if (habis && macet !== depan.o) { macet = depan.o; sejakMacet = kini; tulis(); }
      }
    }
    const gaya = dt ? (v - v0) / dt : 0;
    jalan += dx;

    for (const b of kotak) {
      b.x += dx;
      // goyang karena rem dan gas; yang tinggi lebih goyang
      b.vm += (-150 * b.miring - 7 * b.vm - gaya * 0.006 * (b.h / (80 * S)) / S) * dt;
      b.miring += b.vm * dt;
      if (b.potong && (b.lipat < SIKU || b.vl)) lipatkan(b, dt);
      if (!b.mulai && b.x + b.w > X) { b.mulai = true; b.o.pakai++; tulis(); }
      if (!b.potong && b.x - X >= b.ujung) {
        b.potong = true; ekor = 0; b.o.sudah++;
        if (b.o.pakai >= b.o.pita) { turun = 0; lepas = 0; }
        if (b.o.sudah === PAKET) selesai = { no: b.o.no, sampai: kini + 1300 };
        tulis();
      }
    }

    // gulungan dan pita tegak
    const dibawah = kotak.find((b) => b.mulai && !b.potong);
    const o = kerja(), stok = o.pita - o.pakai;
    const tujuIsi = Math.max(0, stok / PAKET);
    isi += (tujuIsi - isi) * Math.min(1, dt * (tujuIsi > isi ? 7 : 2.2));
    if (dibawah && stok <= 0) {
      // pita terakhir: ujungnya lepas dari gulungan dan tertarik turun
      const t = (dibawah.x + dibawah.w - X) / (dibawah.w + dibawah.ujung);
      lepas = Math.max(lepas, Math.min(1, Math.max(0, (t - 0.35) / 0.65)));
    } else {
      lepas = Math.max(0, lepas - dt * 5);
      if (!dibawah && stok <= 0) { turun = 0; ekor = 0; isi = Math.min(isi, 0.01); }
      else if (turun < 1 && isi > 0.12) turun = Math.min(1, turun + dt * 2.6);
    }

    // rol naik turun mengikuti tinggi kemasan
    const berikut = dibawah || kotak.find((b) => !b.mulai);
    const tuju = berikut ? LANTAI - berikut.h - r : LANTAI - 100 * S;
    if (dibawah) { rol.y += (tuju - rol.y) * Math.min(1, dt * 30); rol.v = 0; }
    else { rol.v += (190 * (tuju - rol.y) - 24 * rol.v) * dt; rol.y += rol.v * dt; }

    if (dibawah) { umpan += dx; gulung += dx / Math.max(1, jari()); }
    else if (berikut && turun >= 1 && stok > 0) {
      const p = Math.min(berikut.ujung - ekor, 120 * S * dt);
      if (p > 0) { ekor += p; umpan += p; gulung += p / Math.max(1, jari()); ayun.v += p * 0.012; }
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

    kilat = Math.max(0, kilat - dt * 0.8);
    if (selesai && kini > selesai.sampai) { selesai = null; tulis(); }
    // kalau tidak ada yang menolong, jangan macet selamanya
    if (macet && kini - sejakMacet > 11000) { betulkan(); tulis(); }
  }

  // bahasa Indonesia tidak perlu bentuk jamak
  const jamak = (n, satu, banyak) => `${n} ${n === 1 ? satu : banyak}`;
  function tulis() {
    const s = salahnya(), o = kerja();
    let t = T(`Order ${o.no}: ${o.sudah} of ${PAKET} stamped.`, `Pesanan ${o.no}: ${o.sudah} dari ${PAKET} sudah berpita.`);
    if (macet) t = T(`Out of stamps: ${macet.pita} for ${PAKET} packages, ${jamak(PAKET - macet.pakai, 'is', 'are')} waiting.`, `Pita habis: ${macet.pita} untuk ${PAKET} kemasan, ${PAKET - macet.pakai} masih menunggu.`);
    else if (selesai) t = T(`Order ${selesai.no} done: ${PAKET} of ${PAKET} stamped.`, `Pesanan ${selesai.no} selesai: ${PAKET} dari ${PAKET} sudah berpita.`);
    else if (s) t = T(`Order ${s.no} has ${PAKET} packages but only ${jamak(s.pita, 'stamp', 'stamps')}.`, `Pesanan ${s.no} berisi ${PAKET} kemasan, tapi pitanya hanya ${s.pita}.`);
    else if (o.tambah) t = T(`Count corrected, ${jamak(o.tambah, 'stamp', 'stamps')} added.`, `Jumlah dibetulkan, ${o.tambah} pita ditambahkan.`);
    const n = s || salahBerikut ? T('Correct the count', 'Betulkan jumlahnya') : T('Miscount the order', 'Salah hitung pesanan');
    if (kabar.textContent !== t) kabar.textContent = t;
    if (tombol.textContent !== n) tombol.textContent = n;
    tombol.classList.toggle('genting', !!macet);
  }

  tombol.addEventListener('click', () => {
    if (tenang) {
      if (macet) {
        betulkan();
        isi = (kerja().pita - kerja().pakai) / PAKET; turun = 1; ekor = 24 * S;
      } else kosongkan(kerja());
      kilat = 0;
      lukis();
    } else if (salahBerikut) salahBerikut = false;
    else if (salahnya()) betulkan();
    else salahkan();
    tulis();
  });

  // waktu macet, mesinnya juga bisa diklik
  const kena = (e) => {
    if (!macet) return false;
    const q = kanvas.getBoundingClientRect();
    const x = e.clientX - q.left, y = e.clientY - q.top;
    return x > gulunganX() - R + DX && x < X + 250 * S && y < LANTAI;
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
  bahasa.ikut(() => { if (W) { tulis(); lukis(); } });
  if (!tenang) {
    new IntersectionObserver((e) => {
      tampak = e[0].isIntersecting;
      if (tampak && !raf) { lalu = performance.now(); raf = requestAnimationFrame(langkah); }
    }).observe(kanvas);
  }
})();
