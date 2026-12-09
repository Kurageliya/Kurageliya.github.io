/* Bahasa halaman: Inggris (bawaan, tertulis di HTML) atau Indonesia.
   Teks Indonesianya ditulis di sebelah teks Inggris: data-id="..." untuk isi elemen, data-id-<atribut>="..." untuk
   atributnya (aria-label, content, lang, data-label). Teks yang ditulis skrip lain memakai bahasa.t('Inggris', 'Indonesia');
   skrip yang tulisannya harus diganti saat bahasa berubah mendaftar lewat bahasa.ikut(fungsi).
   Bahasanya sudah dipilih skrip kecil di <head> sebelum halaman tergambar: pilihan yang tersimpan, kalau belum ada
   mengikuti bahasa browser. Selama teks Indonesia dipasang, halamannya disembunyikan (gaya.css). */
(function () {
  'use strict';
  const akar = document.documentElement;
  let kini = akar.lang === 'id' ? 'id' : 'en';
  const pendengar = [];

  // teks Inggrisnya dicatat sekali, sebelum ada yang diganti
  const asli = [];
  for (const el of document.querySelectorAll('*')) {
    let isi, atr = null;
    for (const a of el.attributes) {
      if (a.name === 'data-id') isi = el.innerHTML;
      else if (a.name.startsWith('data-id-')) (atr = atr || {})[a.name.slice(8)] = el.getAttribute(a.name.slice(8));
    }
    if (isi !== undefined || atr) asli.push({ el, isi, atr });
  }
  const tombol = [...document.querySelectorAll('.bahasa button[value]')];

  function terapkan() {
    const id = kini === 'id';
    for (const { el, isi, atr } of asli) {
      if (isi !== undefined) el.innerHTML = id ? el.getAttribute('data-id') : isi;
      for (const n in atr) {
        const v = id ? el.getAttribute('data-id-' + n) : atr[n];
        if (v === null) el.removeAttribute(n); else el.setAttribute(n, v);
      }
    }
    tombol.forEach((b) => b.setAttribute('aria-pressed', String(b.value === kini)));
  }

  function ganti(b, simpan) {
    if (b !== 'en' && b !== 'id') return;
    if (simpan) { try { localStorage.setItem('bahasa', b); } catch (e) { /* tidak tersimpan, tidak apa-apa */ } }
    if (b === kini) return;
    kini = b;
    akar.lang = b;
    terapkan();
    for (const f of pendengar) { try { f(); } catch (e) { console.error(e); } }
  }
  tombol.forEach((b) => b.addEventListener('click', () => ganti(b.value, true)));

  // kembali lewat tombol Back setelah bahasanya diganti di halaman lain
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    let b = null;
    try { b = localStorage.getItem('bahasa'); } catch (x) { /* penyimpanan diblokir */ }
    if (b) ganti(b, false);
  });

  window.bahasa = {
    t: (en, id) => (kini === 'id' ? id : en),
    ikut: (f) => { pendengar.push(f); },
  };

  if (kini === 'id') terapkan();
  // halamannya tampil setelah semua skrip (defer) selesai menulis teksnya sendiri
  document.addEventListener('DOMContentLoaded', () => akar.setAttribute('data-bahasa', 'siap'));
})();
