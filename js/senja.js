/* Foto senja yang dibawa ke malam.
   Langit dan orangnya dipisah dengan topeng, lampu desanya ditaruh tepat di atap rumah yang ada di foto.
   Malamnya, lampu-lampu itu saling mengirim pesan. Diklik, satu pesan menyebar dari rumah terdekat. */
(function () {
  'use strict';
  const hero = document.querySelector('.pembuka');
  const kanvas = hero && hero.querySelector('.langit');
  if (!kanvas) return;
  const geser = document.querySelector('[data-waktu]');
  const jam = document.querySelector('[data-jam-hero]');
  const kabar = document.querySelector('[data-kabar-hero]');
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FW = 888, FH = 1280;
  const LAMPU = window.LAMPU_DESA || [];
  const N = LAMPU.length / 2;
  const JALAN = [[688, 851], [700, 857], [735, 865], [800, 874], [850, 882], [888, 893]];

  const gl = kanvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return;

  const VS = `#version 300 es
  in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
  const FS = `#version 300 es
  precision highp float;
  uniform sampler2D foto, topeng;
  uniform vec2 ukuran; uniform vec4 letak; uniform float T, waktu, dpr;
  out vec4 hasil;
  float acak(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main(){
    vec2 p = vec2(gl_FragCoord.x / dpr, ukuran.y - gl_FragCoord.y / dpr);
    vec2 u = (p - letak.xy) / letak.zw;
    vec2 uc = clamp(u, vec2(.0), vec2(.999));
    float k = letak.x > 2. ? smoothstep(.0, .2, u.x) : 1.;
    vec3 f = texture(foto, uc).rgb;
    vec3 l = textureLod(foto, vec2(.035, min(uc.y, .79)), 5.2).rgb;
    vec3 c = mix(l, f, k);
    vec2 m = texture(topeng, uc).rg;
    float langit = mix(1. - smoothstep(.556, .582, uc.y), m.r, k);
    float orang = m.g * k;
    float lum = dot(c, vec3(.299, .587, .114));

    // jam biru
    vec3 biru = mix(vec3(lum), c, .62) * vec3(.50, .52, .64);
    biru = mix(biru, biru * vec3(1.16, 1., .92) + vec3(.02, .01, .0), orang);

    // malam
    float tinggi = clamp(uc.y / .565, 0., 1.);
    vec3 malamLangit = mix(vec3(.030, .041, .060), vec3(.150, .163, .190), pow(tinggi, 1.5));
    malamLangit += vec3(.30, .135, .045) * exp(-pow((uc.y - .57) / .062, 2.)) * (1. - clamp(u.x * 1.15, 0., 1.)) * .72;
    vec3 malamTanah = pow(c, vec3(1.45)) * vec3(.150, .176, .205) + vec3(.010, .013, .016);
    vec3 malamOrang = pow(c, vec3(1.16)) * vec3(.62, .55, .53) + vec3(.008, .009, .011);
    vec3 malam = mix(malamTanah, malamLangit, langit);
    malam = mix(malam, malamOrang, orang);

    vec3 w = mix(c, biru, smoothstep(.0, .55, T));
    w = mix(w, malam, smoothstep(.38, 1., T));

    // teduhkan sisi yang ada tulisannya selagi langitnya masih terang
    float teduh = letak.x > 2. ? 1. - smoothstep(.05, .62, p.x / ukuran.x) : 1. - smoothstep(.06, .46, p.y / ukuran.y);
    w *= 1. - .58 * teduh * (1. - smoothstep(.35, .95, T));

    // bintang
    vec2 petak = floor(p / 19.);
    float h = acak(petak);
    if (h > .83) {
      vec2 d = p - (petak + .2 + .6 * vec2(acak(petak + 7.1), acak(petak + 3.7))) * 19.;
      float b = acak(petak + 11.3);
      float s = smoothstep(.75 + b * .55, .0, length(d));
      float muncul = smoothstep(.55 + b * .3, .68 + b * .3, T);
      w += vec3(.95, .93, .88) * s * (.25 + .75 * b) * muncul * langit * (1. - smoothstep(.28, .54, uc.y))
         * (.78 + .22 * sin(waktu * (1. + b * 2.) + h * 60.));
    }

    // turun ke latar halaman
    float y = p.y / ukuran.y;
    w = mix(w, vec3(.0549, .0667, .0706), smoothstep(.80, 1., y));
    w += (acak(gl_FragCoord.xy + fract(waktu) * 61.) - .5) * .011;
    hasil = vec4(w, 1.);
  }`;
  const VT = `#version 300 es
  in vec2 pos; in vec4 rupa; // rupa: terang, jari-jari, hangat, benih
  uniform vec2 ukuran; uniform vec4 letak; uniform float dpr;
  out vec4 v;
  void main(){
    vec2 q = letak.xy + pos * letak.zw;
    gl_Position = vec4(q.x / ukuran.x * 2. - 1., 1. - q.y / ukuran.y * 2., 0., 1.);
    gl_PointSize = rupa.y * 2. * dpr;
    v = rupa;
    if (letak.x > 2.) v.x *= smoothstep(.0, .07, pos.x);
  }`;
  const FT = `#version 300 es
  precision highp float; in vec4 v; out vec4 hasil;
  void main(){
    float d = length(gl_PointCoord - .5) * 2.;
    if (d > 1.) discard;
    float inti = smoothstep(.34, .06, d), halo = pow(1. - d, 2.6) * .30;
    vec3 warna = mix(vec3(.86, .92, 1.), vec3(1., .66, .30), v.z);
    if (v.z < -.5) warna = vec3(1., .18, .12);
    hasil = vec4((warna * halo + mix(warna, vec3(1.), .55) * inti) * v.x, 1.);
  }`;

  function program(v, f) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x));
      gl.attachShader(p, x);
    }
    gl.linkProgram(p);
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name;
      u[n] = gl.getUniformLocation(p, n);
    }
    return { p, u };
  }

  let latar, titik, vaoL, vaoT, bufPos, bufRupa;
  let W = 0, H = 0, dpr = 1, letak = [0, 0, 1, 1];
  let T = 0, tujuan = 1, otomatis = true, mulai = 0, raf = 0, lalu = 0, waktu = 0, tampak = true, siap = 0;

  /* ---------- desa ---------- */
  const KAPASITAS = N + 240;
  const pos = new Float32Array(KAPASITAS * 2), rupa = new Float32Array(KAPASITAS * 4);
  const sinar = new Float32Array(N), benih = new Float32Array(N);
  const tetangga = [];
  for (let i = 0; i < N; i++) {
    benih[i] = (i * 0.6180339) % 1;
    const d = [];
    for (let j = 0; j < N; j++) if (j !== i) d.push([Math.hypot(LAMPU[i * 2] - LAMPU[j * 2], (LAMPU[i * 2 + 1] - LAMPU[j * 2 + 1]) * 1.5), j]);
    d.sort((a, b) => a[0] - b[0]);
    tetangga.push(d.slice(0, 4).filter((x, n) => n < 2 || x[0] < 34).map((x) => x[1]));
  }
  for (let i = 0; i < N; i++) for (const j of tetangga[i]) if (!tetangga[j].includes(i)) tetangga[j].push(i);
  const kurir = [];
  let tunggu = 0, siar = null, pesan = null;
  const mobil = [0.1, 0.52, 0.83].map((s, i) => ({ s, v: (i % 2 ? -1 : 1) * (0.045 + i * 0.012) }));

  function kirim(dari) {
    kurir.push({ a: dari, b: tetangga[dari][0], t: 0, sisa: 5 + Math.floor(Math.random() * 6), lama: 0.3 });
  }

  function sebar(dari) {
    // telusur melebar: tiap lompatan satu gelombang
    const jarak = new Int16Array(N).fill(-1);
    let depan = [dari], n = 0, total = 0;
    jarak[dari] = 0;
    const urut = [];
    while (depan.length) {
      const nanti = [];
      for (const i of depan) {
        urut.push([n, i]);
        total++;
        for (const j of tetangga[i]) if (jarak[j] < 0) { jarak[j] = n + 1; nanti.push(j); }
      }
      depan = nanti;
      n++;
    }
    siar = { urut, di: 0, t: 0, n, total };
  }

  function jalanDesa(dt) {
    if (T > 0.75) {
      tunggu -= dt;
      if (tunggu < 0 && kurir.length < 26) { tunggu = 0.16 + Math.random() * 0.3; kirim(Math.floor(Math.random() * N)); }
    }
    for (let k = kurir.length - 1; k >= 0; k--) {
      const q = kurir[k];
      q.t += dt / q.lama;
      if (q.t < 1) continue;
      sinar[q.b] = Math.max(sinar[q.b], 0.85);
      if (--q.sisa <= 0) { kurir.splice(k, 1); continue; }
      const pilihan = tetangga[q.b].filter((j) => j !== q.a);
      const lanjut = pilihan.length ? pilihan[Math.floor(Math.random() * pilihan.length)] : q.a;
      q.a = q.b; q.b = lanjut; q.t = 0; q.lama = 0.22 + Math.random() * 0.22;
    }
    if (siar) {
      siar.t += dt;
      const sampai = siar.t / 0.062;
      while (siar.di < siar.urut.length && siar.urut[siar.di][0] <= sampai) sinar[siar.urut[siar.di++][1]] = 1.9;
      pesan = { di: siar.di, lompat: Math.min(siar.n, Math.floor(sampai) + 1) };
      tulisPesan();
      if (siar.di >= siar.urut.length) siar = null;
    }
    for (let i = 0; i < N; i++) sinar[i] *= Math.exp(-dt * 2.4);
    for (const m of mobil) m.s = (m.s + m.v * dt + 1) % 1;
  }

  function tulisPesan() {
    const { di, lompat } = pesan;
    kabar.textContent = bahasa.t(`Your message reached ${di} ${di === 1 ? 'house' : 'houses'}, ${lompat} ${lompat === 1 ? 'hop' : 'hops'}.`,
      `Pesannya sampai ke ${di} rumah dalam ${lompat} lompatan.`);
  }
  // ganti bahasa: kalimat petunjuknya sudah diganti js/bahasa.js, pesan yang sudah tampil ditulis ulang
  bahasa.ikut(() => { if (pesan) tulisPesan(); });

  function susunTitik() {
    const skala = letak[2] / FW;
    let n = 0;
    const taruh = (x, y, terang, jari, hangat) => {
      if (n >= KAPASITAS) return;
      pos[n * 2] = x / FW; pos[n * 2 + 1] = y / FH;
      rupa[n * 4] = terang; rupa[n * 4 + 1] = jari; rupa[n * 4 + 2] = hangat; rupa[n * 4 + 3] = 0;
      n++;
    };
    for (let i = 0; i < N; i++) {
      const b = benih[i];
      const on = Math.min(1, Math.max(0, (T - (0.42 + b * 0.42)) / 0.03));
      if (on <= 0) continue;
      const kedip = 0.9 + 0.1 * Math.sin(waktu * (0.7 + b * 1.8) + b * 40);
      const e = sinar[i];
      taruh(LAMPU[i * 2], LAMPU[i * 2 + 1], on * (0.42 + 0.34 * ((b * 7) % 1)) * kedip + e, (5.2 + 3.2 * ((b * 13) % 1) + e * 4.5) * Math.max(0.72, skala), (b * 5) % 1 > 0.2 ? 1 : 0.15);
    }
    for (const q of kurir) {
      for (let j = 0; j < 4; j++) {
        const t = Math.max(0, q.t - j * 0.12);
        taruh(LAMPU[q.a * 2] + (LAMPU[q.b * 2] - LAMPU[q.a * 2]) * t, LAMPU[q.a * 2 + 1] + (LAMPU[q.b * 2 + 1] - LAMPU[q.a * 2 + 1]) * t,
          (1 - j * 0.24) * 0.8, (4.6 - j * 0.7) * Math.max(0.72, skala), 0.35);
      }
    }
    const lm = Math.min(1, Math.max(0, (T - 0.5) / 0.15));
    if (lm > 0) {
      for (const m of mobil) {
        const u = m.s * (JALAN.length - 1), i = Math.min(JALAN.length - 2, Math.floor(u)), t = u - i;
        const x = JALAN[i][0] + (JALAN[i + 1][0] - JALAN[i][0]) * t, y = JALAN[i][1] + (JALAN[i + 1][1] - JALAN[i][1]) * t - 2;
        const maju = m.v < 0;
        taruh(x, y, lm * (maju ? 0.9 : 0.55), (maju ? 8 : 5.5) * Math.max(0.72, skala), maju ? 0.45 : -1);
      }
    }
    return n;
  }

  /* ---------- ukuran ---------- */
  function ukur() {
    W = hero.clientWidth; H = hero.clientHeight;
    dpr = Math.min(1.75, window.devicePixelRatio || 1);
    kanvas.width = Math.round(W * dpr); kanvas.height = Math.round(H * dpr);
    let s, x, y;
    if (W > H * 1.05) {
      s = Math.max(H / 830, W * 0.5 / FW);
      x = W - FW * s;
      y = H - 1145 * s;
    } else {
      s = Math.max(H / 1225, (W * 1.18) / FW);
      x = Math.min(0, Math.max(W - FW * s, W * 0.6 - 560 * s));
      y = H - 1205 * s;
    }
    letak = [x, y, FW * s, FH * s];
  }

  function lukis() {
    gl.viewport(0, 0, kanvas.width, kanvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(latar.p);
    gl.uniform1i(latar.u.foto, 0);
    gl.uniform1i(latar.u.topeng, 1);
    for (const p of [latar, titik]) {
      gl.useProgram(p.p);
      gl.uniform2f(p.u.ukuran, W, H);
      gl.uniform4f(p.u.letak, ...letak);
      gl.uniform1f(p.u.dpr, dpr);
    }
    gl.useProgram(latar.p);
    gl.uniform1f(latar.u.T, T);
    gl.uniform1f(latar.u.waktu, waktu % 1000);
    gl.bindVertexArray(vaoL);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const n = susunTitik();
    if (!n) return;
    gl.useProgram(titik.p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(vaoT);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufPos);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos, 0, n * 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufRupa);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, rupa, 0, n * 4);
    gl.drawArrays(gl.POINTS, 0, n);
  }

  function tulis() {
    const menit = 17 * 60 + 35 + T * 220;
    jam.textContent = `${Math.floor(menit / 60)}:${String(Math.floor(menit % 60)).padStart(2, '0')}`;
    if (otomatis) geser.value = T;
  }

  function langkah(t) {
    raf = 0;
    if (!tampak) return;
    const dt = Math.min(0.05, (t - lalu) / 1000);
    lalu = t;
    waktu += dt;
    if (otomatis) {
      mulai += dt;
      const u = Math.min(1, Math.max(0, (mulai - 0.9) / 7));
      T = u * u * (3 - 2 * u);
      if (u >= 1) otomatis = false;
    } else T += (tujuan - T) * Math.min(1, dt * 7);
    jalanDesa(dt);
    tulis();
    lukis();
    raf = requestAnimationFrame(langkah);
  }
  function bangun() {
    if (raf || tenang || siap < 2) return;
    raf = requestAnimationFrame((t) => { lalu = t; langkah(t); });
  }

  function tekstur(unit, img, mip) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  }

  function pasang(gFoto, gTopeng) {
    latar = program(VS, FS);
    titik = program(VT, FT);
    tekstur(0, gFoto, true);
    tekstur(1, gTopeng, false);
    vaoL = gl.createVertexArray();
    gl.bindVertexArray(vaoL);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(latar.p, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    vaoT = gl.createVertexArray();
    gl.bindVertexArray(vaoT);
    const atr = (nama, data, n) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      const l = gl.getAttribLocation(titik.p, nama);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0);
      return b;
    };
    bufPos = atr('pos', pos, 2);
    bufRupa = atr('rupa', rupa, 4);

    ukur();
    hero.classList.add('hidup');
    if (tenang) { T = tujuan = 1; otomatis = false; tulis(); lukis(); }
    new ResizeObserver(() => { if (hero.clientWidth !== W || hero.clientHeight !== H) { ukur(); lukis(); } }).observe(hero);
    new IntersectionObserver((e) => { tampak = e[0].isIntersecting; if (tampak) bangun(); }).observe(hero);
    kanvas.addEventListener('webglcontextlost', () => { tampak = false; hero.classList.remove('hidup'); });
    bangun();
  }

  geser.addEventListener('input', () => {
    otomatis = false;
    tujuan = Number(geser.value);
    if (tenang) { T = tujuan; tulis(); lukis(); }
  });
  // tulisan di pembuka bisa dipilih dan disalin: klik di tulisan, atau seret pilih yang lepas di kanvas, tidak menyalakan lampu.
  // pilihan lama dicatat dulu, karena menekan kanvas tidak menghapus pilihan, jadi desanya tetap bisa diklik.
  let pilihAwal = '';
  hero.addEventListener('pointerdown', () => { pilihAwal = getSelection().toString(); });
  hero.addEventListener('click', (e) => {
    if (e.target.closest('a,input,button,label') || tenang || !N) return;
    const pilih = getSelection().toString();
    if (e.target.closest('.kata h1, .kata p') || (pilih && pilih !== pilihAwal)) return;
    const r = hero.getBoundingClientRect();
    const x = (e.clientX - r.left - letak[0]) / letak[2] * FW, y = (e.clientY - r.top - letak[1]) / letak[3] * FH;
    let baik = 0, d0 = 1e9;
    for (let i = 0; i < N; i++) {
      const d = Math.hypot(LAMPU[i * 2] - x, LAMPU[i * 2 + 1] - y);
      if (d < d0) { d0 = d; baik = i; }
    }
    if (T < 0.75) { otomatis = false; tujuan = 1; geser.value = 1; }
    sebar(baik);
  });

  const gFoto = new Image(), gTopeng = new Image();
  const masuk = () => { if (++siap === 2) { try { pasang(gFoto, gTopeng); } catch (e) { /* tanpa WebGL, fotonya tetap tampil */ } } };
  gFoto.onload = gTopeng.onload = masuk;
  gFoto.src = kanvas.dataset.foto;
  gTopeng.src = kanvas.dataset.topeng;
})();
