// @ts-check
/* Spotiroh V5 — téléchargement en MP3 (logique pure, testée dans tests/mp3-export.test.mjs).
 *
 *  - isMp3 : reconnaît un vrai MP3 (MPEG couche III), même précédé d'étiquettes ID3 ;
 *  - stripTags : retire les étiquettes ID3v2 (début) et ID3v1 (fin) d'origine ;
 *  - id3 : écrit une étiquette ID3v2.3 (titre, artiste, album, année, pochette), lisible partout ;
 *  - fileName : « Artiste - Titre.mp3 », sans caractère interdit par Windows, macOS ou Android ;
 *  - toInt16 : échantillons du décodeur (−1…1) vers PCM 16 bits pour l'encodeur.
 * L'encodage lui-même (LAME, js/vendor/lame.min.js) tourne dans js/v4/mp3-worker.js.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else /** @type {any} */ (root).SpotirohMp3 = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /** taille totale d'une étiquette ID3v2 au début de u8 (0 s'il n'y en a pas) */
  function id3v2Size(u8) {
    if (u8.length < 10 || u8[0] !== 0x49 || u8[1] !== 0x44 || u8[2] !== 0x33) return 0;
    const s = ((u8[6] & 127) << 21) | ((u8[7] & 127) << 14) | ((u8[8] & 127) << 7) | (u8[9] & 127);
    return 10 + s + (u8[5] & 0x10 ? 10 : 0);
  }

  /** @param {Uint8Array} u8 */
  function stripTags(u8) {
    let a = 0, n;
    while (a < u8.length && (n = id3v2Size(u8.subarray(a)))) a += n;
    a = Math.min(a, u8.length);
    let b = u8.length;
    if (b - a >= 128 && u8[b - 128] === 0x54 && u8[b - 127] === 0x41 && u8[b - 126] === 0x47) b -= 128;
    return u8.subarray(a, b);
  }

  /** premier en-tête de trame MPEG couche III dans les 4 premiers Ko (après les étiquettes) */
  function isMp3(u8) {
    const d = stripTags(u8), end = Math.min(d.length - 1, 4096);
    for (let i = 0; i < end; i++) {
      if (d[i] !== 0xFF || (d[i + 1] & 0xE0) !== 0xE0) continue;
      const ver = (d[i + 1] >> 3) & 3, layer = (d[i + 1] >> 1) & 3;
      if (ver !== 1 && layer === 1) return true;   // couche III (l'AAC « ADTS » a la couche 00)
    }
    return false;
  }

  const latin1 = s => Uint8Array.from(String(s), c => { const k = c.charCodeAt(0); return k < 256 ? k : 63; });
  function utf16(s) {             // encodage 1 d'ID3v2.3 : UTF-16 avec BOM, petit-boutiste
    const str = String(s), out = new Uint8Array(2 + str.length * 2);
    out[0] = 0xFF; out[1] = 0xFE;
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); out[2 + 2 * i] = c & 255; out[3 + 2 * i] = c >> 8; }
    return out;
  }
  const cat = parts => { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o; };
  function frame(id, body) {
    const h = new Uint8Array(10); h.set(latin1(id));
    h[4] = (body.length >>> 24) & 255; h[5] = (body.length >>> 16) & 255; h[6] = (body.length >>> 8) & 255; h[7] = body.length & 255;
    return cat([h, body]);
  }
  const text = (id, s) => frame(id, cat([Uint8Array.of(1), utf16(s)]));

  /**
   * @param {{ title?: string, artist?: string, album?: string, year?: string|number, cover?: { mime: string, bytes: Uint8Array } | null }} m
   */
  function id3(m) {
    const frames = [];
    if (m.title) frames.push(text('TIT2', m.title));
    if (m.artist) frames.push(text('TPE1', m.artist));
    if (m.album) frames.push(text('TALB', m.album));
    if (m.year) frames.push(text('TYER', String(m.year).slice(0, 4)));
    if (m.cover && m.cover.bytes && m.cover.bytes.length)
      frames.push(frame('APIC', cat([Uint8Array.of(0), latin1(m.cover.mime || 'image/jpeg'), Uint8Array.of(0, 3, 0), m.cover.bytes])));
    const body = cat(frames), n = body.length;
    const h = Uint8Array.of(0x49, 0x44, 0x33, 3, 0, 0, (n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127);
    return cat([h, body]);
  }

  /** « Artiste - Titre.mp3 » */
  function fileName(artist, title) {
    const clean = s => String(s || '').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.]+|[\s.]+$/g, '');
    const a = clean(artist), t = clean(title);
    const base = (a && t ? a + ' - ' + t : t || a || 'Spotiroh').slice(0, 120).replace(/[\s.]+$/, '');
    return base + '.mp3';
  }

  /** @param {Float32Array} f */
  function toInt16(f) {
    const o = new Int16Array(f.length);
    for (let i = 0; i < f.length; i++) { const v = f[i] < -1 ? -1 : f[i] > 1 ? 1 : f[i]; o[i] = v < 0 ? v * 0x8000 : v * 0x7FFF; }
    return o;
  }

  return { id3v2Size, stripTags, isMp3, id3, fileName, toInt16 };
});
