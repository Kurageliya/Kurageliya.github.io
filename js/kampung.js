/* Contoh alur back end sebagai kampung malam:
   REST API -> Spring Boot -> Kafka (tiga partisi) -> consumer -> MyBatis -> PostgreSQL.
   Pemrosesnya bisa dimatikan: pesannya menumpuk di Kafka, lalu dihabiskan waktu hidup lagi. */
(function () {
  'use strict';
  const wadah = document.querySelector('.kampung');
  if (!wadah) return;
  const gulir = wadah.querySelector('.gulir');
  const kanvas = wadah.querySelector('canvas');
  const c = kanvas.getContext('2d');
  const tblKirim = wadah.querySelector('[data-kirim]');
  const tblMati = wadah.querySelector('[data-mati]');
  const angka = wadah.querySelector('[data-angka]');
  const cerita = wadah.querySelector('[data-cerita]');
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const LAMPU = '#f2ab4e';
  let W = 0, H = 0, a = 24, ox = 0, oy = 0, dpr = 1, latar = null;
  let raf = 0, lalu = 0, tampak = false, waktu = 0;

  const p = (x, y, z = 0) => [ox + (x - y) * a, oy + (x + y) * a * 0.5 - z * a];

  /* ---------- bangunan ---------- */
  // kunci, peran, alat, ujung label (x, y, z), keterangan
  const INFO = {
    rest: ['Pintu masuk', 'REST API', [0, -0.4, 4.5], 'Permintaan langsung dijawab di sini, kerja beratnya menyusul di belakang.'],
    spring: ['Pengolah', 'Spring Boot', [5.2, -4.2, 6.5], 'Memeriksa permintaan, lalu menaruh pesannya di antrean.'],
    kafka: ['Antrean', 'Kafka', [10.6, -10.4, 3.5], 'Pesannya menunggu giliran di tiga jalur.'],
    consumer: ['Pemroses', 'Consumer', [15.3, -13, 5.4], 'Mengambil pesan satu per satu dari antrean. Klik untuk mematikan.'],
    mybatis: ['Jembatan ke SQL', 'MyBatis', [21.3, -12.9, 0.5], 'Mengubah pemanggilan di kode Java jadi SQL.'],
    postgres: ['Penyimpanan', 'PostgreSQL', [17, -22.2, 6.1], 'Datanya berakhir di sini.'],
  };
  const KOTAK = [
    // x0,y0,x1,y1,tinggi, warna [atas,kiri,kanan], jendela [kolom,baris] kiri & kanan
    { k: 'spring', x0: 3.4, y0: -6, x1: 7.2, y1: -2.4, z: 4.2, w: ['#4a6a55', '#2f4a3a', '#22372b'], j: [5, 5, 5, 5] },
    { k: 'spring', x0: 4.2, y0: -5.2, x1: 6, y1: -3.6, z: 5, dari: 4.2, w: ['#55785f', '#38563f', '#283f30'], j: [0, 0, 0, 0] },
    { k: 'consumer', x0: 13.6, y0: -14.4, x1: 17, y1: -11.6, z: 3.1, w: ['#71503f', '#573c2f', '#402b22'], j: [4, 3, 4, 3] },
  ];
  const RUMAH = [
    { k: 'node', x: 10.4, y: -4.6, w: 1.7, d: 1.5, z: 1.1, at: '#7a4a3a', di: ['#4b4640', '#37332f'] },
    { k: 'node', x: 12.6, y: -3.1, w: 1.5, d: 1.5, z: 1, at: '#5f5148', di: ['#45433f', '#33312e'] },
    { k: 'prisma', x: 14, y: -5.6, w: 1.6, d: 1.5, z: 1.1, at: '#49606e', di: ['#3f474b', '#2e3437'] },
    { k: 'csharp', x: -2.6, y: -7, w: 1.9, d: 1.6, z: 1.2, at: '#6a5a45', di: ['#4a463f', '#36332e'] },
    { k: 'git', x: 23.4, y: -15.6, w: 1.6, d: 1.5, z: 1.1, at: '#84503a', di: ['#4a443f', '#37322e'] },
  ];
  const SILO = [[16, -21.2, 1.3, 4.3], [17.2, -24, 1.15, 3.6], [20.6, -21, 1.15, 3]];
  const POHON = [[-4.6, -3], [-5.4, -5.5], [1.8, -5.2], [9.4, -6.4], [8.4, -8.4], [16.8, -5], [12.2, -14.4], [11.2, -16], [17.4, -17.4], [22, -11.6], [25.4, -13], [24.6, -18.2], [14.2, -18.4], [-1.2, 2.6], [4.2, 2.8], [2.8, -11], [6, -10.4], [20.4, -6.6], [17.6, -3.6], [26.6, -16.6]];
  const TIANG = [[-4, 1.2], [3.4, 1.2], [10.2, -2.4], [10.2, -6.6], [13, -7.1], [19.2, -10.6], [19.2, -17]];
  const LADANG = [[-7, -11, 4, 3], [0, -14.6, 5, 3.2], [7.6, -19.4, 4.4, 3], [19.6, -9.6, 5, 3.4], [-4, 1.8, 5.4, 2.6], [14, -2.2, 5, 2.8]];

  function poli(t, isi, garis, tebal) {
    c.beginPath();
    t.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
    c.closePath();
    if (isi) { c.fillStyle = isi; c.fill(); }
    if (garis) { c.strokeStyle = garis; c.lineWidth = tebal || 1; c.stroke(); }
  }
  function kotak(x0, y0, x1, y1, z0, z1, w) {
    poli([p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1)], w[1]);
    poli([p(x1, y1, z0), p(x1, y0, z0), p(x1, y0, z1), p(x1, y1, z1)], w[2]);
    poli([p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], w[0]);
  }
  const acak = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  function isiLatar() {
      // petak ladang bergaris
      for (const [x, y, w, d] of LADANG) {
        poli([p(x, y), p(x + w, y), p(x + w, y + d), p(x, y + d)], '#14191a');
        c.strokeStyle = '#20282a'; c.lineWidth = 1;
        for (let i = 0; i <= d; i += 0.5) { const s = p(x, y + i), e = p(x + w, y + i); c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(e[0], e[1]); c.stroke(); }
      }
      // kanal di bawah jembatan
      poli([p(14.6, -15), p(32, -15), p(32, -13.4), p(14.6, -13.4)], '#12222c');
      c.strokeStyle = '#21394a'; c.lineWidth = 1;
      for (let i = 0; i < 9; i++) { const x = 15 + i * 1.9 + acak(i) * 0.8, y = -14.7 + acak(i + 3) * 1; const s = p(x, y), e = p(x + 0.9, y); c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(e[0], e[1]); c.stroke(); }
      // jalan
      const jalan = (x0, y0, x1, y1) => poli([p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)], '#262d2f');
      jalan(-14, -0.95, 9.95, 0.95);
      jalan(8.05, -9.95, 9.95, 0.95);
      jalan(17.05, -22.4, 18.95, -7.2);
      // peron Kafka: tiga jalur
      kotak(8, -11, 17.2, -7.1, 0, 0.32, ['#31383a', '#1f2527', '#191e20']);
      for (let i = 0; i < 3; i++) {
        const y = -10.3 + i * 1.2;
        poli([p(9, y - 0.42, 0.33), p(16.9, y - 0.42, 0.33), p(16.9, y + 0.42, 0.33), p(9, y + 0.42, 0.33)], '#1c2224');
      }
      c.setLineDash([a * 0.36, a * 0.4]);
      c.strokeStyle = '#555e5c'; c.lineWidth = 1.2;
      for (const [s, e] of [[p(-14, 0), p(7.4, 0)], [p(9, -1), p(9, -6.6)], [p(18, -9.6), p(18, -12.8)], [p(18, -15.6), p(18, -21.8)]]) { c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(e[0], e[1]); c.stroke(); }
      c.setLineDash([]);
      // jembatan
      kotak(16.9, -15.3, 19.1, -13.1, 0, 0.3, ['#4a4b46', '#363833', '#292b27']);
      // genangan cahaya lampu jalan
      for (const [x, y] of TIANG) {
        const g = p(x, y);
        c.save();
        c.translate(g[0], g[1]); c.scale(1, 0.5);
        const r = c.createRadialGradient(0, 0, 0, 0, 0, a * 2.3);
        r.addColorStop(0, 'rgba(242,171,78,.24)'); r.addColorStop(1, 'rgba(242,171,78,0)');
        c.fillStyle = r; c.beginPath(); c.arc(0, 0, a * 2.3, 0, 7); c.fill();
        c.restore();
      }
      // urut dari belakang ke depan
      const benda = [];
      for (const b of KOTAK) benda.push([b.x0 + b.y0 + (b.dari ? 0.2 : 0), () => kotak(b.x0, b.y0, b.x1, b.y1, b.dari || 0, b.z, b.w)]);
      for (const r of RUMAH) benda.push([r.x + r.y, () => rumah(r)]);
      for (const [x, y, r, z] of SILO) benda.push([x + y, () => silo(x, y, r, z)]);
      POHON.forEach(([x, y], i) => benda.push([x + y, () => pohon(x, y, 0.8 + acak(i) * 0.5)]));
      for (const [x, y] of TIANG) benda.push([x + y, () => tiang(x, y)]);
      benda.push([-40, () => { kotak(-0.35, -1.5, 0.35, -1, 0, 2.7, ['#5d625c', '#454a45', '#353936']); }]);
      benda.sort((m, n) => m[0] - n[0]).forEach((b) => b[1]());
  }

  function rumah(r) {
    const { x, y, w, d, z } = r;
    const x1 = x + w, y1 = y + d, ym = y + d / 2, t = z + 0.75;
    poli([p(x, y1), p(x1, y1), p(x1, y1, z), p(x, y1, z)], r.di[0]);
    poli([p(x1, y1), p(x1, y), p(x1, y, z), p(x1, ym, t), p(x1, y1, z)], r.di[1]);
    poli([p(x - 0.12, y1 + 0.14, z - 0.08), p(x1 + 0.12, y1 + 0.14, z - 0.08), p(x1 + 0.12, ym, t), p(x - 0.12, ym, t)], r.at);
    jendela([x + w * 0.2, y1], [x + w * 0.42, y1], z * 0.3, z * 0.72, 0.9);
    jendela([x + w * 0.6, y1], [x + w * 0.82, y1], z * 0.3, z * 0.72, acak(x + y) > 0.4 ? 0.9 : 0);
    jendela([x1, y1 - d * 0.36], [x1, y1 - d * 0.64], z * 0.3, z * 0.75, acak(x) > 0.5 ? 0.75 : 0);
  }
  function jendela(s, e, z0, z1, nyala) {
    poli([p(s[0], s[1], z0), p(e[0], e[1], z0), p(e[0], e[1], z1), p(s[0], s[1], z1)], nyala > 0 ? `rgba(246,186,100,${nyala})` : '#12171a');
  }
  function silo(x, y, r, z) {
    const s = p(x, y, 0), t = p(x, y, z), rx = r * a * 1.22, ry = rx * 0.5;
    const g = c.createLinearGradient(s[0] - rx, 0, s[0] + rx, 0);
    g.addColorStop(0, '#49677f'); g.addColorStop(0.42, '#385268'); g.addColorStop(1, '#213342');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(s[0], s[1], rx, ry, 0, 0, Math.PI); c.lineTo(t[0] - rx, t[1]); c.lineTo(t[0] + rx, t[1]); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(s[0], s[1], rx, ry, 0, 0, Math.PI); c.fill();
    c.strokeStyle = '#1a2833'; c.lineWidth = 2;
    for (let i = 1; i < 3; i++) { const m = p(x, y, (z * i) / 3); c.beginPath(); c.ellipse(m[0], m[1], rx, ry, 0, 0, Math.PI); c.stroke(); }
    c.fillStyle = '#5f83a0'; c.beginPath(); c.ellipse(t[0], t[1], rx, ry, 0, 0, 7); c.fill();
  }
  function pohon(x, y, s) {
    const b = p(x, y), h = a * 1.9 * s, w = a * 0.62 * s;
    poli([[b[0], b[1] - h], [b[0] + w, b[1] - a * 0.15], [b[0] - w, b[1] - a * 0.15]], '#1c2a25');
    poli([[b[0], b[1] - h], [b[0], b[1] - a * 0.02], [b[0] - w, b[1] - a * 0.15]], '#263a32');
  }
  function tiang(x, y) {
    const b = p(x, y), t = p(x, y, 2.1);
    c.strokeStyle = '#5c6462'; c.lineWidth = Math.max(1.2, a * 0.07);
    c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(t[0], t[1]); c.stroke();
    c.fillStyle = '#ffd69a'; c.beginPath(); c.arc(t[0], t[1], a * 0.13, 0, 7); c.fill();
  }

  /* ---------- alur ---------- */
  const JALUR_Y = [-10.3, -9.1, -7.9];
  const UJUNG = 16.1, JARAK = 0.74, LAPIS = 9;
  let benda = [], jalur = [[], [], []], hidup = true, proses = null, giliran = 0;
  let nAntre = 0, simpan = 0, kirimSisa = 0, kirimTunda = 0, otomatis = 1.4, sibuk = { spring: 0, consumer: 0, postgres: 0, rest: 0 };

  function minta() { benda.push({ jenis: 'minta', x: -12, y: 0.42, z: 0, t: 0 }); }

  function maju(dt) {
    otomatis -= dt;
    if (otomatis < 0) { otomatis = 0.5 + Math.random() * 0.75; minta(); }
    if (kirimSisa > 0) { kirimTunda -= dt; if (kirimTunda < 0) { kirimTunda = 0.11; kirimSisa--; minta(); } }
    for (const k in sibuk) sibuk[k] = Math.max(0, sibuk[k] - dt * 1.4);

    const V = 5.6;
    for (const b of benda) {
      if (b.jenis === 'minta') {
        b.x += V * dt;
        if (b.x > 0 && !b.lewat) { b.lewat = true; sibuk.rest = 1; }
        if (b.x >= 5.4) {
          b.x = 5.4; b.t += dt; sibuk.spring = 1;
          if (b.t > 0.22) {
            b.mati = true;
            benda.push({ jenis: 'jawab', x: 5.4, y: -0.42, z: 0 });
            benda.push({ jenis: 'pesan', x: 5.4, y: 0.42, z: 0, bagian: Math.floor(Math.random() * 3), tahap: 0 });
          }
        }
      } else if (b.jenis === 'jawab') {
        b.x -= V * 1.15 * dt;
        if (b.x < -13) b.mati = true;
      } else if (b.jenis === 'pesan') {
        if (b.tahap === 0) { b.x += V * dt; if (b.x >= 9) { b.x = 9; b.tahap = 1; } }
        else if (b.tahap === 1) {
          b.y -= V * dt;
          if (b.y <= JALUR_Y[b.bagian]) { b.y = JALUR_Y[b.bagian]; b.z = 0.34; b.tahap = 2; jalur[b.bagian].push(b); }
        } else if (b.tahap === 2) {
          const n = jalur[b.bagian].indexOf(b);
          const tx = UJUNG - (n % LAPIS) * JARAK, tz = 0.34 + Math.floor(n / LAPIS) * 0.56;
          b.x += Math.max(-V * dt, Math.min(V * dt, tx - b.x));
          b.z += (tz - b.z) * Math.min(1, dt * 9);
          b.siap = n === 0 && Math.abs(tx - b.x) < 0.02;
        } else if (b.tahap === 3) { // ke consumer lalu ke jalan
          b.x += V * dt;
          if (b.x >= 18) { b.x = 18; b.tahap = 4; }
        } else {
          b.y -= V * dt;
          b.z = b.y < -13 && b.y > -15.4 ? 0.32 : 0;
          if (b.y < -21.8) { b.mati = true; simpan++; sibuk.postgres = 1; }
        }
      }
    }
    benda = benda.filter((b) => !b.mati);

    if (hidup) {
      if (proses) {
        proses.t -= dt;
        sibuk.consumer = 1;
        if (proses.t <= 0) { const b = proses.b; b.tahap = 3; b.z = 0.1; proses = null; }
      } else {
        for (let i = 0; i < 3 && !proses; i++) {
          const j = (giliran + i) % 3;
          if (jalur[j][0] && jalur[j][0].siap) {
            const b = jalur[j].shift();
            b.tahap = -1;
            proses = { b, t: 0.5 };
            giliran = j + 1;
          }
        }
      }
    }
    nAntre = jalur[0].length + jalur[1].length + jalur[2].length;
  }

  /* ---------- gambar tiap bingkai ---------- */
  function kubus(b) {
    const s = 0.23, w = b.jenis === 'jawab' ? ['#e8f3ea', '#9fc6ad', '#78a78a'] : b.jenis === 'minta' ? ['#f7f1e4', '#cfc6b2', '#a89f8c'] : ['#ffd08a', '#e79a3e', '#b87326'];
    kotak(b.x - s, b.y - s, b.x + s, b.y + s, b.z, b.z + s * 2, w);
  }
  function jendelaHidup() {
    KOTAK.forEach((b, n) => {
      const [k1, r1, k2, r2] = b.j;
      const kuat = b.k === 'consumer' && !hidup ? 0 : 0.34 + 0.6 * (sibuk[b.k] || 0);
      const z0 = b.dari || 0, tinggi = b.z - z0;
      for (let i = 0; i < k1; i++) for (let j = 0; j < r1; j++) {
        const id = n * 97 + i * 13 + j * 7;
        const on = acak(id + Math.floor(waktu * 0.12 + acak(id) * 9)) < 0.5 + kuat * 0.4;
        const u0 = b.x0 + ((b.x1 - b.x0) * (i + 0.26)) / k1, u1 = b.x0 + ((b.x1 - b.x0) * (i + 0.76)) / k1;
        jendela([u0, b.y1], [u1, b.y1], z0 + (tinggi * (j + 0.3)) / r1, z0 + (tinggi * (j + 0.74)) / r1, on ? kuat : 0);
      }
      for (let i = 0; i < k2; i++) for (let j = 0; j < r2; j++) {
        const id = n * 53 + i * 17 + j * 5 + 400;
        const on = acak(id + Math.floor(waktu * 0.1 + acak(id) * 9)) < 0.42 + kuat * 0.4;
        const v0 = b.y1 - ((b.y1 - b.y0) * (i + 0.26)) / k2, v1 = b.y1 - ((b.y1 - b.y0) * (i + 0.76)) / k2;
        jendela([b.x1, v0], [b.x1, v1], z0 + (tinggi * (j + 0.3)) / r2, z0 + (tinggi * (j + 0.74)) / r2, on ? kuat * 0.8 : 0);
      }
    });
    SILO.forEach(([x, y, r, z], i) => {
      const t = p(x, y, z), n = Math.min(1, 0.25 + sibuk.postgres * (i === 0 ? 0.75 : 0.35));
      c.fillStyle = `rgba(255,208,138,${n.toFixed(2)})`;
      c.beginPath(); c.ellipse(t[0], t[1], r * a * 0.34, r * a * 0.17, 0, 0, 7); c.fill();
    });
  }
  function gerbangDepan() {
    const w = ['#5d625c', '#454a45', '#353936'];
    kotak(-0.35, -1.5, 0.35, 1.5, 2.3, 2.75, w);
    kotak(-0.35, 1, 0.35, 1.5, 0, 2.3, w);
    const l = p(0.35, 0, 2.5);
    c.fillStyle = `rgba(120,200,150,${0.35 + 0.65 * sibuk.rest})`;
    c.beginPath(); c.arc(l[0], l[1], a * 0.14, 0, 7); c.fill();
  }
  function rambuKafka() {
    for (const y of [-10.9, -7.2]) { const s = p(8.6, y, 0.3), t = p(8.6, y, 2.3); c.strokeStyle = '#6b726e'; c.lineWidth = Math.max(1.6, a * 0.1); c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(t[0], t[1]); c.stroke(); }
    poli([p(8.6, -10.9, 2.3), p(8.6, -7.2, 2.3), p(8.6, -7.2, 2.75), p(8.6, -10.9, 2.75)], '#6b726e');
    // pengambil pesan di ujung peron
    const on = hidup ? (proses ? 1 : 0.55) : 0.12;
    for (let i = 0; i < 3; i++) { const t = p(16.9, JALUR_Y[i], 0.9); c.fillStyle = hidup ? `rgba(120,200,150,${on})` : 'rgba(214,80,60,.9)'; c.beginPath(); c.arc(t[0], t[1], a * 0.14, 0, 7); c.fill(); }
  }
  function labelnya() {
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    const f1 = Math.max(14, a * 0.62), f2 = Math.max(12.5, a * 0.5);
    c.lineWidth = 5; c.strokeStyle = '#0e1112'; c.lineJoin = 'round';
    for (const k in INFO) {
      const [peran, alat, [x, y, z]] = INFO[k];
      const t = p(x, y, z), mati = k === 'consumer' && !hidup;
      c.font = `600 ${f1}px "Mona Sans", sans-serif`;
      c.strokeText(peran, t[0], t[1] - f2 * 1.1);
      c.fillStyle = mati ? '#ef8371' : pilih === k ? LAMPU : '#efebe1';
      c.fillText(peran, t[0], t[1] - f2 * 1.1);
      c.font = `500 ${f2}px "Mona Sans", sans-serif`;
      const teks = mati ? 'dimatikan' : alat;
      c.strokeText(teks, t[0], t[1]);
      c.fillStyle = mati ? '#ef8371' : LAMPU;
      c.fillText(teks, t[0], t[1]);
    }
    c.font = `500 ${Math.max(11.5, a * 0.46)}px "Mona Sans", sans-serif`;
    c.fillStyle = '#7f8783';
    for (let i = 0; i < 3; i++) {
      const t = p(8.75, JALUR_Y[i] + 0.3, 0.33);
      c.save();
      c.transform(0.866, 0.433, -0.866, 0.433, t[0], t[1]);
      c.fillText(String(i), 0, 0);
      c.restore();
    }
  }

  function lukis() {
    if (!latar) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    c.drawImage(latar, 0, 0, W, H);
    jendelaHidup();
    rambuKafka();
    benda.slice().sort((m, n) => (m.x + m.y) - (n.x + n.y) || m.z - n.z).forEach((b) => { if (b.tahap !== -1) kubus(b); });
    // pagar depan jembatan
    c.strokeStyle = '#7a7c74'; c.lineWidth = Math.max(1.4, a * 0.08);
    const j0 = p(19.1, -15.3, 0.75), j1 = p(19.1, -13.1, 0.75);
    c.beginPath(); c.moveTo(j0[0], j0[1]); c.lineTo(j1[0], j1[1]); c.stroke();
    for (const y of [-15.3, -14.6, -13.9, -13.1]) { const s = p(19.1, y, 0.3), t = p(19.1, y, 0.75); c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(t[0], t[1]); c.stroke(); }
    gerbangDepan();
    labelnya();
  }

  /* ---------- teks ---------- */
  let pilih = null, ceritaUtama = '';
  function tulis() {
    angka.textContent = `Antre ${nAntre}, tersimpan ${simpan}`;
    tblMati.textContent = hidup ? 'Matikan pemroses' : 'Hidupkan pemroses';
    let t = 'Permintaan masuk, dijawab, lalu pesannya jalan terus sampai tersimpan.';
    if (!hidup) t = nAntre > 8 ? `Pemrosesnya mati. ${nAntre} pesan menunggu di Kafka, tidak ada yang hilang.` : 'Pemrosesnya mati. Pesannya menunggu di Kafka.';
    else if (nAntre > 6) t = 'Antreannya sedang dihabiskan satu per satu.';
    if (pilih) t = `${INFO[pilih][0]} (${INFO[pilih][1]}). ${INFO[pilih][3]}`;
    if (t !== ceritaUtama) { ceritaUtama = t; cerita.textContent = t; }
  }

  function cariBangunan(e) {
    const r = kanvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let baik = null, d0 = 1e9;
    for (const k in INFO) {
      const [, , [bx, by, bz]] = INFO[k];
      const t = p(bx, by, bz * 0.5);
      const d = Math.hypot(t[0] - x, (t[1] - y) * 0.8);
      if (d < d0) { d0 = d; baik = k; }
    }
    return d0 < a * 3 ? baik : null;
  }
  kanvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { pilih = cariBangunan(e); kanvas.style.cursor = pilih ? 'pointer' : ''; if (tenang) { tulis(); lukis(); } } });
  kanvas.addEventListener('pointerleave', () => { pilih = null; });
  kanvas.addEventListener('click', (e) => {
    pilih = cariBangunan(e);
    if (pilih === 'consumer') ganti();
    tulis();
    if (tenang) lukis();
  });
  // tanpa animasi: waktunya langsung dilompati
  function loncat() { for (let i = 0; i < 200; i++) maju(0.04); tulis(); lukis(); }
  function ganti() { hidup = !hidup; pilih = null; tulis(); if (tenang) loncat(); }
  tblMati.addEventListener('click', ganti);
  tblKirim.addEventListener('click', () => {
    kirimSisa = Math.min(90, kirimSisa + 30);
    if (tenang) loncat();
  });

  /* ---------- putaran ---------- */
  function susun() {
    const lebar = gulir.clientWidth;
    if (!lebar) return;
    W = Math.min(1260, Math.max(820, lebar));
    a = W / 50;
    H = Math.round(a * 18.8);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    kanvas.style.width = W + 'px'; kanvas.style.height = H + 'px';
    kanvas.width = Math.round(W * dpr); kanvas.height = Math.round(H * dpr);
    ox = a * 5; oy = a * 10.7;
    latar = document.createElement('canvas');
    latar.width = kanvas.width; latar.height = kanvas.height;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    isiLatar();
    latar.getContext('2d').drawImage(kanvas, 0, 0);
    lukis();
  }

  function langkah(t) {
    raf = 0;
    if (!tampak) return;
    const dt = Math.min(0.05, (t - lalu) / 1000);
    lalu = t;
    waktu += dt;
    maju(dt);
    tulis();
    lukis();
    raf = requestAnimationFrame(langkah);
  }

  susun();
  tulis();
  if (gulir.scrollWidth > gulir.clientWidth) gulir.scrollLeft = (gulir.scrollWidth - gulir.clientWidth) * 0.4;
  new ResizeObserver(() => { if (Math.min(1260, Math.max(820, gulir.clientWidth)) !== W) susun(); }).observe(gulir);
  if (document.fonts) document.fonts.ready.then(lukis);
  for (let i = 0; i < 160; i++) maju(0.04); // supaya jalannya sudah ramai waktu pertama terlihat
  lukis();
  if (!tenang) {
    new IntersectionObserver((e) => {
      tampak = e[0].isIntersecting;
      if (tampak && !raf) { lalu = performance.now(); raf = requestAnimationFrame(langkah); }
    }).observe(kanvas);
  }
})();
