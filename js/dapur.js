/* Kafka sebagai dapur restoran.
   Pelayan menjepit satu kertas pesanan di rel lalu pergi. Koki, barista, dan kasir bekerja dari kertas
   yang sama; tiap kertas punya tiga kotak yang terisi begitu orangnya selesai. Yang istirahat kotaknya
   kosong berderet, yang lain tetap jalan, lalu ia melanjutkan dari kertas pertama yang belum dikerjakan.
   Pelayan tidak pernah berhenti, seperti producer. Kalau relnya penuh, kertas terlama ditumpuk di ujung kiri. */
(function () {
  'use strict';
  const wadah = document.querySelector('.dapur');
  if (!wadah) return;
  const kanvas = wadah.querySelector('canvas');
  // tiga lapis: alas (dinding, lampu) jarang berubah, orang lewat WebGL, sisanya di kanvas atas
  const panggung = kanvas.parentNode, alas = document.createElement('canvas');
  alas.className = 'lapis';
  alas.setAttribute('aria-hidden', 'true');
  panggung.insertBefore(alas, kanvas);
  const ca = kanvas.getContext('2d'), cb = alas.getContext('2d', { alpha: false });
  let c = ca;
  const cerita = wadah.querySelector('[data-cerita]');
  const tblRamai = wadah.querySelector('[data-ramai]');
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = bahasa.t;

  const TINTA = '#101516', KERTAS = '#f3ede0', KULIT = '#fdecd2', GARIS = '#43081f';
  // menunya di-Indonesiakan, bukan diterjemahkan kata per kata: "Nasi goreng" tidak muat di kertasnya
  const MAKANAN = ['Burger', 'Fried rice', 'Noodles', 'Satay', 'Steak'], MAKANAN_ID = ['Burger', 'Bakso', 'Mie', 'Sate', 'Steak'];
  const MINUMAN = ['Iced tea', 'Coffee', 'Juice', 'Latte', 'Cola'], MINUMAN_ID = ['Es teh', 'Kopi', 'Jus', 'Latte', 'Cola'];
  // [kunci, nama, warna, detik per kertas, detik saat mengejar]; indo: nama dan isinya dalam bahasa Indonesia
  const ORANG = [
    { kunci: 'koki', nama: 'cook', Nama: 'Cook', isi: 'food', indo: { nama: 'koki', Nama: 'Koki', isi: 'makanan' }, warna: '#e07a43', tua: '#a9532a', lama: 1.45, kejar: 0.55 },
    { kunci: 'barista', nama: 'barista', Nama: 'Barista', isi: 'a drink', indo: { nama: 'barista', Nama: 'Barista', isi: 'minuman' }, warna: '#5fa8cc', tua: '#3b7694', lama: 1.0, kejar: 0.5 },
    { kunci: 'kasir', nama: 'cashier', Nama: 'Cashier', isi: 'a bill', indo: { nama: 'kasir', Nama: 'Kasir', isi: 'bon' }, warna: '#63b384', tua: '#3d7f5a', lama: 0.7, kejar: 0.4 },
  ].map((o, i) => ({ ...o, i, ada: true, hadir: 1, vh: 0, sekarang: null, t: 0, mengejar: false, kerja: 0, tanda: 0, lihat: 0, sajian: [], tombol: wadah.querySelector(`[data-orang="${o.kunci}"]`) }));

  let W = 0, H = 0, S = 1, dpr = 1, REL = 0, MEJA = 0, TINGGI = 0, TW = 0, TT = 0, latar = null;
  let kertas = [], nomor = 40, jarak = 0, antre = 0, tunda = 1.1, tundaRamai = 0, waktu = 0;
  let lengan = { t: 1 }; // tangan pelayan: 0 masuk, 1 sudah pergi
  let raf = 0, lalu = 0, tampak = false;

  /* ---------- kertas ---------- */
  // makan dan minum disimpan sebagai nomor menu, supaya namanya ikut bahasa yang sedang dipakai
  const menu = (id) => ({ id, makan: (id * 7) % 5, minum: (id * 3 + (id >> 2)) % 5 });
  function pasang(langsung) {
    const k = { ...menu(++nomor), kotak: [0, 0, 0], x: 0, vx: 0, a: 0, va: 0, muncul: langsung ? 1 : 0 };
    kertas.push(k);
    k.x = langsung ? tujuan(kertas.length - 1) : W + TW * 0.7;
    if (!langsung) lengan.t = 0;
    return k;
  }
  const kanan = () => W - TW - 14 * S;
  const tujuan = (i) => kanan() - (kertas.length - 1 - i) * jarak;
  const belum = (o) => kertas.reduce((n, k) => n + (k.kotak[o.i] < 1 ? 1 : 0), 0);

  // kertas selesai selalu di depan barisan, karena tiap orang bekerja urut
  let pertama = 0, lebih = 0; // kertas pertama yang belum lengkap, dan berapa yang tidak muat di rel
  const ujung = () => 12 * S;
  function aturJarak() {
    pertama = kertas.findIndex((k) => k.kotak.some((v) => v < 1));
    if (pertama < 0) pertama = kertas.length;
    const rentang = kertas.length - pertama, luas = kanan() - ujung();
    lebih = Math.max(0, rentang - 1 - Math.max(0, Math.floor(luas / (34 * S))));
    return Math.max(34 * S, Math.min(TW + 13 * S, luas / Math.max(1, rentang - 1)));
  }
  // yang belum lengkap tidak pernah hilang dari rel; yang di tumpukan tepinya mengintip sedikit
  function tempat(i) {
    if (i >= pertama) return Math.max(tujuan(i), ujung() - Math.min(2, i <= pertama + lebih ? i - pertama : 0) * 4 * S);
    return lebih ? -TW - 60 * S : tujuan(i);
  }

  function maju(dt) {
    waktu += dt;
    // pesanan baru datang terus, siapa pun yang sedang istirahat
    tunda -= dt;
    if (tunda < 0 && !antre) { tunda = 1.9 + Math.random() * 0.9; pasang(); }
    if (antre > 0) { tundaRamai -= dt; if (tundaRamai < 0) { tundaRamai = 0.34; antre--; pasang(); } }

    for (const o of ORANG) {
      o.tanda += ((o.ada ? 0 : 1) - o.tanda) * Math.min(1, dt * 9);
      o.vh += (((o.ada ? 1 : 0) - o.hadir) * 120 - o.vh * 17) * dt;
      o.hadir += o.vh * dt;
      o.lihat = Math.max(0, o.lihat - dt * 2.2);
      o.sajian.forEach((s) => { s.t += dt; });
      o.sajian = o.sajian.filter((s) => s.t < 0.8);
      if (!o.ada || o.hadir < 0.85) { o.kerja = Math.max(0, o.kerja - dt * 4); continue; }
      if (!o.sekarang) {
        const k = kertas.find((q) => q.kotak[o.i] < 1 && q.muncul > 0.9);
        if (k) { o.sekarang = k; o.t = 0; o.lihat = 1; } else { o.mengejar = false; o.kerja = Math.max(0, o.kerja - dt * 3); }
      }
      if (o.sekarang) {
        o.kerja = Math.min(1, o.kerja + dt * 6);
        const sisa = o.mengejar ? belum(o) : 0;
        o.t += dt / (sisa > 1 ? o.kejar / Math.min(2, 1 + sisa / 30) : o.lama);
        o.sekarang.kotak[o.i] = Math.min(1, o.t);
        if (o.t >= 1) { o.sajian.push({ t: 0 }); o.sekarang = null; }
      }
    }

    if (wayang) for (const o of ORANG) wayang.maju(o.kunci, o, dt, tatap);
    jarak += (aturJarak() - jarak) * Math.min(1, dt * 4);
    kertas.forEach((k, i) => {
      k.muncul = Math.min(1, k.muncul + dt * 2.6);
      const v0 = k.vx;
      k.vx += ((tempat(i) - k.x) * 95 - k.vx * 17) * dt;
      k.x += k.vx * dt;
      // kertasnya berayun karena digeser
      const g = (k.vx - v0) / Math.max(dt, 0.001);
      k.va += (-g * 0.0035 - k.a * 70 - k.va * 3.6) * dt;
      k.a += k.va * dt;
    });
    while (pertama > 0 && kertas[0].x < -TW - 40 * S) { kertas.shift(); pertama--; }
    lengan.t = Math.min(1, lengan.t + dt * 2.3);
  }

  /* ---------- gambar: ruangan ---------- */
  const isi = (warna) => { c.fillStyle = warna; c.fill(); };
  function kotakBulat(x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

  function gambarLatar() {
    alas.width = kanvas.width; alas.height = kanvas.height;
    alas.style.height = H + 'px';
    latar = document.createElement('canvas');
    latar.width = kanvas.width; latar.height = kanvas.height;
    c = cb;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#161c1d';
    c.fillRect(0, 0, W, H);
    // ubin dinding
    const u = 46 * S, v = 23 * S;
    c.strokeStyle = '#1c2425'; c.lineWidth = 1.5;
    c.beginPath();
    for (let j = 0, y = REL + 18 * S; y < MEJA; y += v, j++) {
      c.moveTo(0, y); c.lineTo(W, y);
      for (let x = (j % 2) * (u / 2); x < W; x += u) { c.moveTo(x, y); c.lineTo(x, Math.min(MEJA, y + v)); }
    }
    c.stroke();
    latar.getContext('2d').drawImage(alas, 0, 0);
    c = ca;
    cap = '';
  }
  let cap = '';
  function gambarAlas() {
    const baru = ORANG.map((o) => Math.max(0, Math.min(1, o.hadir)).toFixed(2)).join();
    if (baru === cap) return;
    cap = baru;
    c = cb;
    c.drawImage(latar, 0, 0, W, H);
    ORANG.forEach(lampu);
    c = ca;
  }

  const xOrang = (o) => W * (o.i * 2 + 1) / 6;

  function lampu(o) {
    const x = xOrang(o), y = REL + TT + 14 * S, n = Math.max(0, Math.min(1, o.hadir));
    c.strokeStyle = '#3a4446'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x, REL); c.lineTo(x, y); c.stroke();
    if (n > 0.05) {
      c.beginPath();
      c.moveTo(x - 36 * S, y + 26 * S); c.lineTo(x + 36 * S, y + 26 * S); c.lineTo(x + 118 * S, MEJA); c.lineTo(x - 118 * S, MEJA);
      c.closePath(); isi(`rgba(255,212,148,${(0.1 * n).toFixed(3)})`);
    }
    c.beginPath();
    c.moveTo(x - 11 * S, y); c.lineTo(x + 11 * S, y); c.lineTo(x + 37 * S, y + 26 * S); c.lineTo(x - 37 * S, y + 26 * S);
    c.closePath(); isi(n > 0.5 ? o.warna : '#3a4446');
    c.beginPath(); c.ellipse(x, y + 26 * S, 37 * S, 4.5 * S, 0, 0, 7); isi(n > 0.5 ? '#ffe9bd' : '#252d2f');
  }

  const kecil = () => `500 ${Math.max(12.5, 14 * S)}px "Mona Sans", sans-serif`;
  function rel() {
    // nama Kafka-nya ditulis langsung di bendanya
    c.font = kecil(); c.fillStyle = '#a7aca5'; c.textBaseline = 'alphabetic';
    c.textAlign = 'left'; c.fillText(T('Rail = topic', 'Rel = topic'), 14 * S, REL - 17 * S);
    c.textAlign = 'right'; c.fillText(T('Waiter = producer', 'Pelayan = producer'), W - 14 * S, REL - 17 * S);
    c.textAlign = 'center'; c.fillText(T('Ticket = message', 'Tiket = message'), W * 0.475, REL - 17 * S);
    c.textAlign = 'left';
    c.fillStyle = '#5f6a69';
    c.fillRect(0, REL - 9 * S, W, 12 * S);
    c.fillStyle = '#879391';
    c.fillRect(0, REL - 9 * S, W, 3 * S);
  }

  function semuaKertas() {
    let i = 0;
    for (; i < pertama && i < kertas.length; i++) gambarKertas(kertas[i], i);
    if (lebih) {
      // tumpukan: yang paling lama di atas, jadi kelihatan kertas mana yang dikerjakan berikutnya
      const akhir = pertama + lebih;
      for (let j = akhir; j >= pertama; j--) if (j < pertama + 3 || kertas[j].x > ujung() + 1) gambarKertas(kertas[j], j);
      i = akhir + 1;
    }
    for (; i < kertas.length; i++) gambarKertas(kertas[i], i);
    if (lebih) label();
  }
  function label() {
    const t = T(`+${lebih} more`, `+${lebih} lagi`), x = ujung() - 4 * S, y = REL + TT - 3 * S, h = Math.max(20, 23 * S);
    c.font = `640 ${Math.max(12.5, 14 * S)}px "Mona Sans", sans-serif`;
    const w = c.measureText(t).width + 16;
    kotakBulat(x, y, w, h, 3); isi('#f2ab4e');
    c.fillStyle = TINTA; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(t, x + 8, y + h / 2 + 1);
  }

  function gambarKertas(k, i) {
    const w = TW, h = TT;
    // tulisannya pudar kalau tertimpa kertas berikutnya
    const atas = kertas[lebih && i >= pertama && i <= pertama + lebih ? pertama + lebih + 1 : i + 1];
    const jelas = atas ? Math.max(0, Math.min(1, (atas.x - k.x - 58 * S) / (30 * S))) : 1;
    c.save();
    c.translate(k.x + w / 2, REL);
    c.rotate(k.a);
    c.translate(-w / 2, 0);
    c.globalAlpha = Math.min(1, k.muncul * 2);
    c.beginPath();
    c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h);
    const gigi = 11;
    for (let i = 1; i <= gigi; i++) c.lineTo(w - (w * i) / gigi, h - (i % 2 ? 5 * S : 0));
    c.closePath();
    isi(KERTAS);
    c.strokeStyle = 'rgba(16,21,22,.28)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#aab4b1';
    c.fillRect(w / 2 - 12 * S, -5 * S, 24 * S, 11 * S);

    c.fillStyle = TINTA;
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    c.font = `700 ${17 * S}px "Mona Sans", sans-serif`;
    c.fillText(k.id, 8 * S, 25 * S);
    c.font = `500 ${12.5 * S}px "Mona Sans", sans-serif`;
    const teks = [T(MAKANAN, MAKANAN_ID)[k.makan], T(MINUMAN, MINUMAN_ID)[k.minum], T('Bill', 'Bon')];
    ORANG.forEach((o, i) => {
      const s = 20 * S, x = 8 * S, y = (34 + i * 26) * S, n = k.kotak[i];
      kotakBulat(x, y, s, s, 3 * S);
      c.fillStyle = '#fffdf7'; c.fill();
      if (n > 0) {
        c.save(); c.clip();
        c.fillStyle = o.warna;
        c.fillRect(x, y + s * (1 - n), s, s * n);
        c.restore();
      }
      c.strokeStyle = n >= 1 ? o.tua : o.warna; c.lineWidth = 2 * S;
      kotakBulat(x, y, s, s, 3 * S); c.stroke();
      if (n >= 1) {
        c.strokeStyle = '#fff'; c.lineWidth = 2.6 * S; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(x + 5 * S, y + 10.5 * S); c.lineTo(x + 8.7 * S, y + 14.2 * S); c.lineTo(x + 15 * S, y + 6.4 * S); c.stroke();
        c.lineCap = 'butt';
      }
      c.fillStyle = `rgba(16,21,22,${jelas.toFixed(2)})`;
      c.fillText(teks[i], x + s + 6 * S, y + 14.5 * S);
    });
    c.restore();
  }

  // tangan pelayan masuk dari kanan, menjepit kertas, lalu pergi
  function tanganPelayan() {
    if (lengan.t >= 1) return;
    const m = Math.sin(Math.min(1, lengan.t * 1.1) * Math.PI);
    const x = W + 40 * S - m * (TW * 0.75 + 30 * S), y = REL + 20 * S;
    // dua lapis: garis gelap dulu, lalu warnanya, supaya sama dengan karakternya
    const lapis = (warna, tebal, ...t) => {
      for (const [w2, b2] of [[GARIS, tebal * S + 6 * S], [warna, tebal * S]]) {
        c.strokeStyle = w2; c.lineWidth = b2;
        c.beginPath(); c.moveTo(t[0], t[1]); c.lineTo(t[2], t[3]); c.stroke();
      }
    };
    c.lineCap = 'round';
    lapis('#3a474b', 28, W + 90 * S, y + 46 * S, x + 48 * S, y + 13 * S);
    lapis('#f0ebe0', 22, x + 35 * S, y + 8.5 * S, x + 30 * S, y + 7 * S);
    c.lineCap = 'butt';
    const bulat = (bx, by, rx, ry, a) => { c.beginPath(); c.ellipse(bx, by, rx, ry, a, 0, 7); c.fillStyle = KULIT; c.fill(); c.strokeStyle = GARIS; c.lineWidth = 3 * S; c.stroke(); };
    bulat(x + 14 * S, y + 2 * S, 16 * S, 11 * S, 0.3);
    bulat(x + 3 * S, y - 6 * S, 9 * S, 5 * S, -0.5);
  }

  /* ---------- gambar: orang ---------- */
  let wayang = null, tatap = null;
  function muatWayang() { if (!wayang && window.Wayang) wayang = window.Wayang('img/dapur/wayang.webp', panggung, kanvas, () => { if (!raf) lukis(); }); }

  function uap(x, y, kuat, beda) {
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const f = (waktu * 0.55 + i / 3 + beda) % 1, h = 34 * S;
      const px = x + (i - 1) * 11 * S, py = y - f * h;
      c.strokeStyle = `rgba(243,237,224,${(Math.sin(f * Math.PI) * 0.34 * kuat).toFixed(3)})`;
      c.lineWidth = 3 * S;
      c.beginPath();
      c.moveTo(px, py);
      c.bezierCurveTo(px - 6 * S, py - 6 * S, px + 6 * S, py - 11 * S, px, py - 17 * S);
      c.stroke();
    }
    c.lineCap = 'butt';
  }

  function semuaOrang() {
    if (!wayang) return;
    for (const o of ORANG) wayang.letak(o.kunci, xOrang(o), MEJA, TINGGI / 1223, (1 - Math.max(0, Math.min(1.06, o.hadir))) * (TINGGI + 14 * S));
    wayang.gambar(c, W, MEJA - TINGGI - 46 * S, MEJA, dpr);
  }
  function orang(o) {
    const x = xOrang(o);
    if (wayang && wayang.siap() && o.kerja > 0.2 && o.hadir > 0.8) {
      if (o.kunci === 'koki') uap(...wayang.titik('koki', 570, 1120, 'kiri'), o.kerja, 0);
      if (o.kunci === 'barista') uap(...wayang.titik('barista', 1335, 1120, 'kanan'), o.kerja * 0.8, 0.4);
    }
    if (o.tanda > 0.02) {
      const w = 104 * S, h = 38 * S, y = MEJA - h * o.tanda;
      c.save();
      c.beginPath(); c.rect(0, 0, W, MEJA); c.clip();
      c.beginPath(); c.moveTo(x - w / 2, y + h); c.lineTo(x - w / 2 + 6 * S, y); c.lineTo(x + w / 2 - 6 * S, y); c.lineTo(x + w / 2, y + h); c.closePath(); isi(KERTAS);
      c.fillStyle = TINTA; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${15 * S}px "Mona Sans", sans-serif`;
      c.fillText(T('on a break', 'istirahat'), x, y + h / 2 + 1);
      c.restore();
    }
  }

  function meja() {
    c.fillStyle = '#546160'; c.fillRect(0, MEJA, W, 12 * S);
    c.fillStyle = '#22292b'; c.fillRect(0, MEJA + 12 * S, W, H);
    c.textBaseline = 'middle'; c.textAlign = 'left';
    for (const o of ORANG) {
      const x = xOrang(o), t2 = H - MEJA - 12 * S, y = MEJA + 12 * S + t2 * 0.36;
      if (o.i) { c.fillStyle = '#161c1d'; c.fillRect(W * o.i / 3 - 1.5, MEJA + 12 * S, 3, H); }
      c.font = `640 ${Math.max(15, 18 * S)}px "Mona Sans", sans-serif`;
      const t = T(o.Nama, o.indo.Nama), s = Math.max(13, 18 * S), lebar = s + 10 + c.measureText(t).width;
      kotakBulat(x - lebar / 2, y - s / 2, s, s, 3); isi(o.ada ? o.warna : '#4c5658');
      c.fillStyle = o.ada ? '#ebe7dd' : '#8d9794';
      c.fillText(t, x - lebar / 2 + s + 10, y + 1);
      const n = belum(o), tertinggal = n > 1 && (!o.ada || o.mengejar || n > 3);
      c.font = kecil(); c.textAlign = 'center'; c.fillStyle = tertinggal ? '#f2ab4e' : '#a7aca5';
      c.fillText(tertinggal ? T(`lag: ${n} tickets`, `lag: ${n} tiket`) : 'consumer group', x, y + t2 * 0.4);
      c.textAlign = 'left';
    }
  }

  function lukis() {
    if (!latar) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    gambarAlas();
    c.clearRect(0, 0, W, H);
    semuaOrang();
    ORANG.forEach(orang);
    meja();
    rel();
    // yang lama di bawah, yang baru menimpa, jadi kolom kotaknya selalu kelihatan
    semuaKertas();
    tanganPelayan();
  }

  /* ---------- teks dan tombol ---------- */
  let lama = '';
  function tulis() {
    const pergi = ORANG.filter((o) => !o.ada);
    const kejar = ORANG.find((o) => o.ada && o.mengejar && belum(o) > 1);
    let t = T('One ticket on the rail, three people working from it.', 'Satu tiket di rel, dikerjakan tiga orang.');
    if (pergi.length === 1) {
      const n = belum(pergi[0]), id = pergi[0].indo;
      t = n < 2 ? T(`The ${pergi[0].nama} is out. New tickets still go up on the rail.`, `${id.Nama} sedang istirahat. Tiket baru tetap naik ke rel.`)
        : T(`The ${pergi[0].nama} is out. ${n} orders are still missing ${pergi[0].isi}, but the other two carry on.`, `${id.Nama} sedang istirahat. ${n} pesanan masih belum dapat ${id.isi}, tapi dua lainnya tetap jalan.`);
    } else if (pergi.length > 2) t = T('All three are out. The waiter still clips up every new ticket.', 'Ketiganya sedang istirahat. Pelayan tetap menjepit setiap tiket baru.');
    else if (pergi.length > 1) {
      t = T(`The ${pergi.map((o) => o.nama).join(' and the ')} are out. Their tickets wait on the rail, and new ones keep coming.`,
        `${pergi.map((o, i) => (i ? o.indo.nama : o.indo.Nama)).join(' dan ')} sedang istirahat. Tiket mereka menunggu di rel, dan tiket baru terus berdatangan.`);
    } else if (antre > 0) t = T('Orders pile up. The waiter still does not wait for anyone.', 'Pesanan menumpuk. Pelayan tetap tidak menunggu siapa pun.');
    else if (kejar) t = T(`The ${kejar.nama} is back, starting from the first ticket without ${kejar.isi}.`, `${kejar.indo.Nama} sudah kembali, mulai dari tiket pertama yang belum dapat ${kejar.indo.isi}.`);
    if (t !== lama) { lama = t; cerita.textContent = t; }
    for (const o of ORANG) o.tombol.textContent = o.ada ? T('Send on a break', 'Suruh istirahat') : T('Call back', 'Panggil kembali');
  }
  function ganti(o) {
    o.ada = !o.ada;
    if (!o.ada) { if (o.sekarang) { o.sekarang.kotak[o.i] = 0; o.sekarang = null; } } else o.mengejar = true;
    tulis();
    if (tenang) loncat(5);
  }
  ORANG.forEach((o) => o.tombol.addEventListener('click', () => ganti(o)));
  tblRamai.addEventListener('click', () => { antre = Math.min(12, antre + 6); if (tenang) loncat(6); });
  const kena = (e) => {
    const r = kanvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    return y > REL + TT + 10 ? ORANG[Math.min(2, Math.floor((x / W) * 3))] : null;
  };
  kanvas.addEventListener('pointermove', (e) => {
    kanvas.style.cursor = kena(e) ? 'pointer' : '';
    const r = kanvas.getBoundingClientRect();
    tatap = e.pointerType === 'mouse' ? { x: e.clientX - r.left, y: e.clientY - r.top } : null;
  });
  kanvas.addEventListener('pointerleave', () => { tatap = null; });
  kanvas.addEventListener('click', (e) => { const o = kena(e); if (o) ganti(o); });

  // tanpa animasi: waktunya langsung dilompati
  function loncat(detik) {
    for (let i = 0; i < detik * 25; i++) maju(0.04);
    jarak = aturJarak();
    kertas.forEach((k, i) => { k.x = tempat(i); k.vx = k.a = k.va = 0; k.muncul = 1; });
    lengan.t = 1;
    tulis();
    lukis();
  }

  function susun() {
    W = kanvas.clientWidth;
    if (!W) return;
    S = W < 620 ? 0.68 : Math.min(1.06, W / 1088);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    TW = 96 * S; TT = 116 * S; REL = 24 * S + Math.max(15, 17 * S);
    TINGGI = 264 * S;
    MEJA = REL + TT + (14 + 26 + 8) * S + TINGGI;
    H = Math.round(MEJA + 12 * S + Math.max(50, 58 * S));
    kanvas.style.height = H + 'px';
    kanvas.width = Math.round(W * dpr); kanvas.height = Math.round(H * dpr);
    gambarLatar();
    if (!jarak) jarak = TW + 13 * S;
    // layar melebar: relnya diisi lagi dengan kertas lama yang sudah beres
    if (kertas.length) jarak = aturJarak();
    while (kertas.length && tujuan(0) > 10 * S) kertas.unshift({ ...menu(kertas[0].id - 1), kotak: [1, 1, 1], x: 0, vx: 0, a: 0, va: 0, muncul: 1 });
    if (kertas.length) jarak = aturJarak();
    kertas.forEach((k, i) => { k.x = tempat(i); k.vx = 0; });
    lukis();
  }

  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); muatWayang(); } }, { rootMargin: '1400px' }).observe(kanvas);
  susun();
  const banyak = Math.ceil(W / (TW + 13 * S));
  for (let i = 0; i < banyak; i++) { const k = pasang(true); k.kotak = i < banyak - 1 ? [1, 1, 1] : [0, 0, 0]; }
  jarak = aturJarak();
  kertas.forEach((k, i) => { k.x = tujuan(i); });
  tulis();
  lukis();
  new ResizeObserver(() => { if (kanvas.clientWidth !== W) susun(); }).observe(kanvas);
  if (document.fonts) document.fonts.ready.then(lukis);
  bahasa.ikut(() => { tulis(); lukis(); });

  function langkah(t) {
    raf = 0;
    if (!tampak) return;
    const dt = Math.min(0.04, Math.max(0, (t - lalu) / 1000));
    lalu = t;
    maju(dt);
    tulis();
    lukis();
    raf = requestAnimationFrame(langkah);
  }
  if (!tenang) {
    new IntersectionObserver((e) => {
      tampak = e[0].isIntersecting;
      if (tampak && !raf) { lalu = performance.now(); raf = requestAnimationFrame(langkah); }
    }).observe(kanvas);
  }
})();
