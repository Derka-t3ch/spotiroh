/* Spotiroh V5 — encodeur MP3 hors du fil principal (l'interface reste fluide pendant la conversion).
 * Reçoit { L, R, rate, kbps } (PCM 16 bits, R absent en mono), renvoie { p } (avancement 0…1) puis { mp3 } ou { err }. */
/* global lamejs */
importScripts('../vendor/lame.min.js');
onmessage = e => {
  try {
    const { L, R, rate, kbps } = e.data;
    const enc = new lamejs.Mp3Encoder(R ? 2 : 1, rate, kbps || 192);
    const out = [], STEP = 1152 * 32; let last = -1;
    for (let i = 0; i < L.length; i += STEP) {
      const l = L.subarray(i, i + STEP);
      const b = R ? enc.encodeBuffer(l, R.subarray(i, i + STEP)) : enc.encodeBuffer(l);
      if (b.length) out.push(b);
      const p = Math.floor(i / L.length * 50);
      if (p !== last) { last = p; postMessage({ p: p / 50 }); }
    }
    const f = enc.flush(); if (f.length) out.push(f);
    let n = 0; for (const b of out) n += b.length;
    const mp3 = new Uint8Array(n); let o = 0;
    for (const b of out) { mp3.set(b, o); o += b.length; }
    postMessage({ mp3 }, [mp3.buffer]);
  } catch (err) { postMessage({ err: String((err && err.message) || err) }); }
};
