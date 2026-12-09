(function () {
  'use strict';

  const $ = (s, e = document) => e.querySelector(s);
  const $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = bahasa.t;

  /* ---------- Kurage ---------- */
  // Island Kurage yang bisa dicoba, mengikuti app-nya: hover = sedikit lebih lebar, klik = panel besar empat halaman
  // (geser, titik, atau panah kiri/kanan), scroll di atas pil = volume. Semua datanya contoh.
  (function kurage() {
    const pil = $('.pil');
    if (!pil) return;
    const kepala = $('.pil-kepala', pil);
    const panel = $('.panel', pil);
    const lembar = $$('.halaman', panel);
    const titikHalaman = $$('[data-ke]', panel);
    const semua = $$('.coba [data-pil]');
    const kabar = $('[data-kabar-kurage]');
    const garisTepi = $$('.tepi path', pil);
    const uburLagu = $$('[data-ikut-lagu]', pil);
    const batangLagu = uburLagu.flatMap((u) => $$('i', u));
    const tombolPutar = $('[data-lagu=putar]', pil);

    const HALAMAN = ['jam', 'musik', 'bluetooth', 'timer'];
    // [Inggris, Indonesia]
    const NAMA = { jam: ['Clock and weather', 'Jam dan cuaca'], musik: ['Music', 'Musik'], bluetooth: ['Bluetooth', 'Bluetooth'], timer: ['Timer', 'Timer'] };
    const KABAR = { jam: ['Clock and weather', 'Jam dan cuaca'], earbud: ['Earbuds connected, 80% battery', 'Earbuds tersambung, baterai 80%'], mik: ['Microphone in use', 'Mikrofon dipakai'], timer: ['Timer started, 5 minutes', 'Timer berjalan, 5 menit'] };
    // lagu contoh, judul dan liriknya karangan sendiri; hanya lagu pertama yang berlirik
    const LAGU = [
      { judul: 'Kurage no Akari', durasi: 204, lirik: true },
      { judul: 'Hoshizora Teishoku', durasi: 187 },
      { judul: 'Low Tide Bus Stop', durasi: 221 },
    ];
    // lagu contoh, ditulis sendiri untuk halaman ini
    const LIRIK = [
      ['夜の海に 灯りひとつ', 'Yoru no umi ni akari hitotsu'],
      ['ゆらり ゆらり 空へのぼる', 'Yurari yurari sora e noboru'],
      ['なくしたものは 何もない', 'Nakushita mono wa nani mo nai'],
      ['順番を 待っているだけ', 'Junban o matte iru dake'],
    ];
    const IKON_PUTAR = 'M8 5.5c0-.8.9-1.3 1.6-.8l9.4 6.4c.6.4.6 1.4 0 1.8l-9.4 6.4c-.7.5-1.6 0-1.6-.8Z';
    const IKON_JEDA = 'M6 5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1Zm8 0a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1Z';
    const LIMA_MENIT = 300;
    const DETIK_BARIS = 3.2;

    let keadaan = 'jam', terbuka = false, halaman = 'jam';
    let lagu = 0, posisi = 0, main = false, barisKe = -1;
    let detik = LIMA_MENIT, jalan = false;
    let volume = 62, sisaRoda = 0, osd = false, sebelumOsd = 'jam';
    let denyut = 0, detak = 0, hitung = 0, tundaOsd = 0, tundaHabis = 0;
    let tikus = false, tekan = null, geserSelesai = 0;

    const dua = (n) => String(n).padStart(2, '0');
    const menit = (s) => `${Math.floor(s / 60)}:${dua(Math.floor(s % 60))}`;
    const umumkan = (teks) => { if (kabar) kabar.textContent = teks; };

    function jam() {
      const d = new Date();
      $$('[data-jam]', pil).forEach((e) => { e.textContent = `${dua(d.getHours())}:${dua(d.getMinutes())}`; });
      $('[data-jam-j]', pil).textContent = dua(d.getHours());
      $('[data-jam-m]', pil).textContent = dua(d.getMinutes());
      $('[data-tanggal]', pil).textContent = d.toLocaleDateString(T('en-GB', 'id-ID'), { weekday: 'short', day: 'numeric', month: 'short' });
    }

    // ---- pil kecil ----
    function tampil(k) {
      keadaan = k;
      pil.dataset.keadaan = k;
      semua.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pil === k)));
      if (k === 'musik') kemajuan();
      else if (k === 'timer') gambarTimer();
    }

    // garis di tepi pil (posisi lagu, sisa timer); bentuknya dihitung ulang setiap ukuran pil berubah
    function gambarTepi() {
      const w = pil.clientWidth, h = pil.clientHeight;
      if (!w || !h) return;
      const t = 1.3;
      const r = Math.max(0, Math.min(parseFloat(getComputedStyle(pil).borderBottomLeftRadius) || 0, h / 2) - t);
      const f = (n) => +n.toFixed(2);
      const d = `M${f(w / 2)} ${t}H${f(w - t)}V${f(h - t - r)}A${f(r)} ${f(r)} 0 0 1 ${f(w - t - r)} ${f(h - t)}H${f(t + r)}A${f(r)} ${f(r)} 0 0 1 ${t} ${f(h - t - r)}V${t}Z`;
      garisTepi.forEach((p) => p.setAttribute('d', d));
    }
    const isiTepi = (persen) => { garisTepi[1].style.strokeDasharray = `${persen.toFixed(2)} 101`; };

    function aturVolume(v) {
      volume = Math.max(0, Math.min(100, Math.round(v)));
      $('.batang i', pil).style.width = volume + '%';
      $('[data-vol]', pil).textContent = volume;
    }

    // ---- lagu ----
    function baris(i, gerak = true) {
      barisKe = i;
      const n = LIRIK.length;
      const [teks, romaji] = LIRIK[i % n];
      $('[data-baris-kecil]', pil).textContent = teks;
      $('[data-lirik]', pil).textContent = teks;
      $('[data-romaji]', pil).textContent = romaji;
      $('[data-lirik-lalu]', pil).textContent = i > 0 ? LIRIK[(i - 1) % n][0] : '';
      $('[data-lirik-nanti]', pil).textContent = LIRIK[(i + 1) % n][0];
      if (!gerak || tenang) return;
      [$('.lirik-besar', pil), $('[data-baris-kecil]', pil)].forEach((e) => {
        e.classList.remove('masuk');
        void e.offsetWidth;
        e.classList.add('masuk');
      });
    }

    function kemajuan() {
      const l = LAGU[lagu];
      const persen = (posisi / l.durasi) * 100;
      $('.progres i', pil).style.width = persen + '%';
      $('[data-waktu-lagu]', pil).textContent = `${menit(posisi)} / ${menit(l.durasi)}`;
      if (keadaan === 'musik') isiTepi(persen);
    }

    function gambarLagu() {
      const l = LAGU[lagu];
      $$('[data-judul]', pil).forEach((e) => { e.textContent = l.judul; });
      $('[data-halaman=musik]', pil).classList.toggle('tanpa', !l.lirik);
      const kecil = $('[data-baris-kecil]', pil);
      kecil.lang = l.lirik ? 'ja' : 'en';
      if (l.lirik) baris(0, false);
      else { barisKe = -1; kecil.textContent = l.judul; }
      kemajuan();
    }

    function ganti(arah) {
      lagu = (lagu + arah + LAGU.length) % LAGU.length;
      posisi = 0;
      gambarLagu();
      umumkan(main ? T(`Playing ${LAGU[lagu].judul}`, `Memutar ${LAGU[lagu].judul}`) : LAGU[lagu].judul);
    }

    function aturMain(v) {
      main = v;
      clearInterval(denyut);
      clearInterval(detak);
      $('path', tombolPutar).setAttribute('d', main ? IKON_JEDA : IKON_PUTAR);
      tombolPutar.setAttribute('aria-label', main ? T('Pause', 'Jeda') : T('Play', 'Putar'));
      // diputar: gelombang; dijeda: batangnya turun jadi tentakel ubur-ubur
      uburLagu.forEach((u) => u.classList.toggle('diam', !main));
      batangLagu.forEach((b) => { b.style.transform = main && tenang ? 'scaleY(.7)' : ''; });
      if (!main) return;
      detak = setInterval(() => {
        const l = LAGU[lagu];
        posisi += 0.25;
        if (posisi >= l.durasi) { ganti(1); return; }
        if (l.lirik) {
          const i = Math.floor(posisi / DETIK_BARIS);
          if (i !== barisKe) baris(i);
        }
        kemajuan();
      }, 250);
      if (tenang) return;
      // batangnya digerakkan campuran gelombang, bukan animasi ulang-alik
      let n = 0;
      denyut = setInterval(() => {
        n += 0.11;
        batangLagu.forEach((b, j) => {
          const i = j % 5;
          const v = 0.3 + 0.35 * Math.abs(Math.sin(n * (2.1 + i * 0.7) + i)) + 0.35 * Math.abs(Math.sin(n * (3.7 - i * 0.4) + i * 2));
          b.style.transform = `scaleY(${v.toFixed(2)})`;
        });
      }, 70);
    }

    // ---- timer ----
    function gambarTimer() {
      $$('[data-timer]', pil).forEach((e) => { e.textContent = menit(detik); });
      const persen = (detik / LIMA_MENIT) * 100;
      $('.cincin', pil).style.strokeDashoffset = String(100 - persen);
      if (keadaan === 'timer') isiTepi(persen);
      const jeda = detik > 0 && detik < LIMA_MENIT;
      $('[data-timer-tombol]', pil).textContent = jalan ? T('Pause', 'Jeda') : jeda ? T('Resume', 'Lanjut') : T('Start', 'Mulai');
      $('[data-timer-status]', pil).textContent = jalan ? T('Running', 'Berjalan') : detik === 0 ? T("Time's up", 'Waktu habis') : jeda ? T('Paused', 'Dijeda') : T('Ready', 'Siap');
      $('[data-timer-kata]', pil).textContent = jalan ? T('left', 'lagi') : jeda ? T('paused', 'dijeda') : T('ready', 'siap');
    }

    function aturJalan(v) {
      jalan = v;
      clearInterval(hitung);
      clearTimeout(tundaHabis);
      if (jalan) {
        if (detik === 0) detik = LIMA_MENIT;
        hitung = setInterval(() => {
          detik = Math.max(0, detik - 1);
          if (detik === 0) {
            // habis: 0:00 sebentar, lalu kembali ke 5:00
            clearInterval(hitung);
            jalan = false;
            umumkan(T("Time's up", 'Waktu habis'));
            tundaHabis = setTimeout(() => { detik = LIMA_MENIT; gambarTimer(); }, 1500);
          }
          gambarTimer();
        }, 1000);
      }
      gambarTimer();
    }

    // ---- panel besar ----
    function tampilHalaman(ke, arah) {
      const lama = lembar.find((h) => h.classList.contains('aktif'));
      const baru = lembar.find((h) => h.dataset.halaman === ke);
      halaman = ke;
      titikHalaman.forEach((t) => t.setAttribute('aria-current', String(t.dataset.ke === ke)));
      $('[data-judul-halaman]', pil).textContent = ke === 'bluetooth' || ke === 'timer' ? T(...NAMA[ke]) : '';
      if (lama === baru) return;
      const fokusIkut = lama && lama.contains(document.activeElement);
      if (lama) {
        lama.style.setProperty('--geser', `${-arah * 12}px`);
        lama.style.transform = '';
        lama.classList.remove('aktif');
      }
      // halaman baru meluncur masuk dari arah geseran
      if (arah && !tenang) {
        baru.style.transition = 'none';
        baru.style.transform = `translateX(${arah * 24}px)`;
        void baru.offsetWidth;
        baru.style.transition = '';
        baru.style.transform = '';
      }
      baru.classList.add('aktif');
      if (fokusIkut) panel.focus({ preventScroll: true });
    }

    function geserHalaman(arah) {
      const i = HALAMAN.indexOf(halaman);
      tampilHalaman(HALAMAN[(i + arah + HALAMAN.length) % HALAMAN.length], arah);
      umumkan(T(...NAMA[halaman]));
    }

    function hentikanOsd() {
      if (!osd) return;
      osd = false;
      clearTimeout(tundaOsd);
      tampil(sebelumOsd);
    }

    function bukaPanel() {
      if (terbuka) return;
      hentikanOsd();
      terbuka = true;
      pil.classList.remove('intip');
      pil.classList.add('terbuka');
      kepala.setAttribute('aria-expanded', 'true');
      // halaman pertama mengikuti isi pil kecil
      tampilHalaman(keadaan === 'musik' ? 'musik' : keadaan === 'timer' ? 'timer' : 'jam', 0);
      umumkan(T(`Panel open: ${NAMA[halaman][0]}. Left and right arrow keys change the page.`, `Panel terbuka: ${NAMA[halaman][1]}. Tombol panah kiri dan kanan mengganti halaman.`));
    }

    function tutup(fokus) {
      if (!terbuka) return;
      terbuka = false;
      tekan = null;
      pil.classList.remove('terbuka', 'digeser');
      kepala.setAttribute('aria-expanded', 'false');
      // pil kecil menampilkan yang sedang berjalan: lagu dulu, lalu timer
      tampil(main ? 'musik' : jalan ? 'timer' : keadaan);
      if (fokus) kepala.focus();
      if (tikus && pil.matches(':hover')) pil.classList.add('intip');
      umumkan(T('Panel closed', 'Panel tertutup'));
    }

    // ---- titik di bawah laptop: buat sesuatu terjadi di island ----
    function pilih(k) {
      hentikanOsd();
      if (terbuka) tutup(false);
      if (k === 'volume') aturVolume(20 + Math.random() * 75);
      if (k === 'timer') { detik = LIMA_MENIT; aturJalan(true); } else { aturJalan(false); detik = LIMA_MENIT; gambarTimer(); }
      aturMain(k === 'musik');
      tampil(k);
      umumkan(k === 'musik' ? T(`Playing ${LAGU[lagu].judul}`, `Memutar ${LAGU[lagu].judul}`) : k === 'volume' ? `Volume ${volume}` : T(...KABAR[k]));
    }
    semua.forEach((b) => b.addEventListener('click', () => pilih(b.dataset.pil)));

    // ---- mouse, sentuh, keyboard ----
    kepala.addEventListener('click', () => { if (terbuka) tutup(false); else bukaPanel(); });

    pil.addEventListener('pointerenter', (e) => {
      tikus = e.pointerType === 'mouse';
      if (tikus && !terbuka) pil.classList.add('intip');
    });
    pil.addEventListener('pointerleave', () => pil.classList.remove('intip'));

    // scroll di atas pil kecil = volume; di luar pil halamannya tetap tergulir biasa
    pil.addEventListener('wheel', (e) => {
      if (terbuka || e.ctrlKey || !e.deltaY) return;
      e.preventDefault();
      // satu klik roda mouse = 4%, seperti di app; touchpad mengirim banyak geseran kecil, jadi dijumlahkan dulu
      const jarak = e.deltaMode === 0 && Math.abs(e.deltaY) < 40 ? e.deltaY : Math.sign(e.deltaY) * 100;
      sisaRoda -= (jarak / 100) * 4;
      const ubah = Math.trunc(sisaRoda);
      if (ubah) { sisaRoda -= ubah; aturVolume(volume + ubah); }
      if (!osd) { osd = true; sebelumOsd = keadaan; tampil('volume'); }
      clearTimeout(tundaOsd);
      tundaOsd = setTimeout(() => { osd = false; tampil(sebelumOsd); umumkan(`Volume ${volume}`); }, 1500);
    }, { passive: false });

    // geser kiri/kanan di panel = pindah halaman (sentuh: geser tegak tetap menggulir halaman web)
    pil.addEventListener('pointerdown', (e) => {
      if (!terbuka || !e.isPrimary || e.button !== 0) return;
      tekan = { id: e.pointerId, x: e.clientX, y: e.clientY, geser: false };
    });
    pil.addEventListener('pointermove', (e) => {
      if (!tekan || e.pointerId !== tekan.id) return;
      const dx = e.clientX - tekan.x, dy = e.clientY - tekan.y;
      if (!tekan.geser) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { tekan = null; return; }
        if (Math.abs(dx) < 8) return;
        tekan.geser = true;
        pil.setPointerCapture(e.pointerId);
        pil.classList.add('digeser');
      }
      const aktif = lembar.find((h) => h.dataset.halaman === halaman);
      if (!tenang) aktif.style.transform = `translateX(${Math.max(-40, Math.min(40, dx * 0.35)).toFixed(1)}px)`;
    });
    const lepas = (e) => {
      if (!tekan || e.pointerId !== tekan.id) return;
      const t = tekan;
      tekan = null;
      if (!t.geser) return;
      geserSelesai = performance.now();
      pil.classList.remove('digeser');
      const dx = e.clientX - t.x;
      if (e.type === 'pointerup' && Math.abs(dx) >= 40) geserHalaman(dx < 0 ? 1 : -1);
      else lembar.forEach((h) => { h.style.transform = ''; });
    };
    pil.addEventListener('pointerup', lepas);
    pil.addEventListener('pointercancel', lepas);
    // klik yang menyusul sebuah geseran bukan klik
    pil.addEventListener('click', (e) => {
      if (performance.now() - geserSelesai < 400) { e.stopPropagation(); e.preventDefault(); }
    }, true);

    titikHalaman.forEach((t) => t.addEventListener('click', () => {
      if (t.dataset.ke === halaman) return;
      tampilHalaman(t.dataset.ke, Math.sign(HALAMAN.indexOf(t.dataset.ke) - HALAMAN.indexOf(halaman)));
      umumkan(T(...NAMA[halaman]));
    }));
    tombolPutar.addEventListener('click', () => {
      aturMain(!main);
      umumkan(main ? T(`Playing ${LAGU[lagu].judul}`, `Memutar ${LAGU[lagu].judul}`) : T('Paused', 'Dijeda'));
    });
    $('[data-lagu=mundur]', pil).addEventListener('click', () => ganti(-1));
    $('[data-lagu=maju]', pil).addEventListener('click', () => ganti(1));
    $('[data-timer-tombol]', pil).addEventListener('click', () => {
      aturJalan(!jalan);
      umumkan(jalan ? T('Timer running', 'Timer berjalan') : T('Timer paused', 'Timer dijeda'));
    });
    $('[data-timer-reset]', pil).addEventListener('click', () => {
      aturJalan(false);
      detik = LIMA_MENIT;
      gambarTimer();
      umumkan(T('Timer reset', 'Timer diulang'));
    });

    pil.addEventListener('keydown', (e) => {
      if (!terbuka || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        geserHalaman(e.key === 'ArrowRight' ? 1 : -1);
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && terbuka) tutup(pil.contains(document.activeElement));
    });
    // klik di luar island menutup panel
    document.addEventListener('click', (e) => {
      if (terbuka && !pil.contains(e.target)) tutup(false);
    });

    // petunjuk muncul sekali per browser, mulai dihitung waktu laptopnya kelihatan
    const petunjuk = $('[data-petunjuk]');
    let sudah = false;
    try { sudah = localStorage.getItem('kurage-petunjuk-2') === '1'; } catch (e) { /* penyimpanan diblokir */ }
    if (petunjuk && !sudah) {
      const ingat = () => { try { localStorage.setItem('kurage-petunjuk-2', '1'); } catch (e) { /* tidak tersimpan, tidak apa-apa */ } };
      const tutupPetunjuk = () => { pantau.disconnect(); petunjuk.classList.add('hilang'); ingat(); };
      const pantau = new IntersectionObserver(([m]) => {
        if (!m.isIntersecting) return;
        pantau.disconnect();
        ingat();
        setTimeout(tutupPetunjuk, 6000);
      }, { threshold: 0.6 });
      petunjuk.hidden = false;
      pantau.observe(pil.closest('.layar'));
      kepala.addEventListener('click', tutupPetunjuk, { once: true });
    }

    // ganti bahasa: tulisan yang ditulis skrip ini ditulis ulang, pengumuman lama dihapus
    bahasa.ikut(() => {
      jam();
      gambarTimer();
      tombolPutar.setAttribute('aria-label', main ? T('Pause', 'Jeda') : T('Play', 'Putar'));
      tampilHalaman(halaman, 0);
      umumkan('');
    });

    jam();
    setInterval(jam, 15000);
    new ResizeObserver(gambarTepi).observe(pil);
    aturVolume(volume);
    gambarLagu();
    aturMain(false);
    aturJalan(false);
    tampilHalaman('jam', 0);
    tampil('jam');
  })();
})();
