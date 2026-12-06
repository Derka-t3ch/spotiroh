// @ts-check
/* Spotiroh V4 — analyse audio complète d'un son (outil admin, et tests).
 * - loudness intégrée BS.1770-4 (pondération K exacte, blocs 400 ms à 75 % de recouvrement, double porte) ;
 * - LRA (plage de loudness), crête ;
 * - densité d'attaques (énergie rythmique), brillance (taux de passage par zéro), tempo (BPM) ;
 * - début du passage le plus fort (≈ refrain) pour le Blind Test.
 * Les valeurs brutes sont gardées ; l'IA les compare ensuite entre elles (rangs) sur tout le catalogue.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else /** @type {any} */ (root).SpotirohAudioAnalysis = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /** coefficients de la pondération K pour une fréquence d'échantillonnage (formules libebur128) @param {number} fs */
  function kCoeffs(fs) {
    let f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
    let K = Math.tan(Math.PI * f0 / fs);
    const Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416);
    let a0 = 1 + K / Q + K * K;
    const s1 = { b: [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], a: [2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0] };
    f0 = 38.13547087602444; Q = 0.5003270373238773; K = Math.tan(Math.PI * f0 / fs);
    a0 = 1 + K / Q + K * K;
    const s2 = { b: [1, -2, 1], a: [2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0] };
    return [s1, s2];
  }

  /** filtre biquad (forme directe I) @param {Float32Array} x @param {{b:number[],a:number[]}} c */
  function biquad(x, c) {
    const y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const [b0, b1, b2] = c.b, [a1, a2] = c.a;
    for (let i = 0; i < x.length; i++) {
      const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    return y;
  }

  /**
   * Loudness intégrée BS.1770 + blocs courts.
   * @param {Float32Array[]} channels @param {number} fs
   */
  function loudness(channels, fs) {
    const [s1, s2] = kCoeffs(fs);
    const kw = channels.slice(0, 2).map(ch => biquad(biquad(ch, s1), s2));
    const n = kw[0].length, block = Math.round(0.4 * fs), step = Math.round(0.1 * fs);
    // somme cumulée des carrés pour des fenêtres rapides
    const cums = kw.map(ch => { const c = new Float64Array(ch.length + 1); for (let i = 0; i < ch.length; i++) c[i + 1] = c[i] + ch[i] * ch[i]; return c; });
    const msWin = (/** @type {number} */ a, /** @type {number} */ len) => cums.reduce((s, c) => s + (c[a + len] - c[a]) / len, 0);
    /** @type {number[]} */ const blocks = [];
    for (let a = 0; a + block <= n; a += step) blocks.push(msWin(a, block));
    const L = (/** @type {number} */ e) => -0.691 + 10 * Math.log10(e);
    const abs = blocks.filter(e => e > 0 && L(e) > -70);
    let integrated = -70;
    if (abs.length) {
      const rel = L(abs.reduce((s, e) => s + e, 0) / abs.length) - 10;
      const g = abs.filter(e => L(e) > rel);
      if (g.length) integrated = L(g.reduce((s, e) => s + e, 0) / g.length);
    }
    // loudness court terme (3 s, pas de 1 s) pour LRA et passage le plus fort
    const st = Math.round(3 * fs), stStep = fs;
    /** @type {{t:number,l:number}[]} */ const short = [];
    for (let a = 0; a + st <= n; a += stStep) { const e = msWin(a, st); short.push({ t: a / fs, l: e > 0 ? L(e) : -120 }); }
    const sAbs = short.map(s => s.l).filter(l => l > -70);
    let lra = 0;
    if (sAbs.length > 4) {
      const relS = L(sAbs.reduce((s, l) => s + Math.pow(10, (l + 0.691) / 10), 0) / sAbs.length) - 20;
      const g = sAbs.filter(l => l > relS).sort((a, b) => a - b);
      if (g.length > 2) lra = g[Math.floor(g.length * 0.95) - 1] - g[Math.floor(g.length * 0.1)];
    }
    return { integrated, lra, short };
  }

  /**
   * Caractéristiques rythmiques et timbrales sur le signal mono.
   * @param {Float32Array} mono @param {number} fs
   */
  function rhythm(mono, fs) {
    const hop = 512, win = 1024, frames = Math.max(0, Math.floor((mono.length - win) / hop));
    const env = new Float32Array(frames);
    let zc = 0, prevSign = 0, prevLog = 0, fluxSum = 0;
    // passe-haut grossier (différence) pour l'enveloppe d'attaques
    for (let f = 0; f < frames; f++) {
      let e = 0; const o = f * hop;
      for (let i = 1; i < win; i++) { const d = mono[o + i] - mono[o + i - 1]; e += d * d; }
      const lg = Math.log(1e-9 + e / win);
      const flux = f ? Math.max(0, lg - prevLog) : 0;
      prevLog = lg; env[f] = flux; fluxSum += flux;
    }
    for (let i = 0; i < mono.length; i += 2) { const s = mono[i] >= 0 ? 1 : -1; if (s !== prevSign) zc++; prevSign = s; }
    const zcr = zc / Math.max(1, mono.length / 2); // passages par paire d'échantillons (mesure relative de brillance)
    // tempo : autocorrélation de l'enveloppe entre 70 et 180 BPM, légère préférence vers 120
    const fr = fs / hop;
    let best = 0, bestLag = 0;
    const mean = fluxSum / Math.max(1, frames);
    const c = Float32Array.from(env, v => v - mean);
    const minLag = Math.round(fr * 60 / 180), maxLag = Math.round(fr * 60 / 70);
    for (let lag = minLag; lag <= maxLag; lag++) {
      let s = 0; for (let i = lag; i < c.length; i++) s += c[i] * c[i - lag];
      const bpm = 60 * fr / lag, w = Math.exp(-Math.pow(Math.log2(bpm / 120), 2) / 0.5);
      const sc = s * (0.7 + 0.3 * w);
      if (sc > best) { best = sc; bestLag = lag; }
    }
    const bpm = bestLag ? Math.round(600 * fr / bestLag) / 10 : 0;
    return { onset: frames ? fluxSum / frames : 0, zcr, bpm };
  }

  /**
   * Analyse complète d'un AudioBuffer (ou objet équivalent).
   * @param {{sampleRate:number, numberOfChannels:number, length:number, getChannelData(i:number):Float32Array}} buf
   */
  function analyzeBuffer(buf) {
    const fs = buf.sampleRate, chs = [];
    for (let i = 0; i < Math.min(2, buf.numberOfChannels); i++) chs.push(buf.getChannelData(i));
    const { integrated, lra, short } = loudness(chs, fs);
    const mono = new Float32Array(buf.length);
    let peak = 0;
    for (const ch of chs) for (let i = 0; i < ch.length; i++) { mono[i] += ch[i] / chs.length; const a = Math.abs(ch[i]); if (a > peak) peak = a; }
    const r = rhythm(mono, fs);
    const dur = buf.length / fs;
    // passage de 15 s le plus fort, hors intro (≈ refrain)
    let chorus = Math.max(0, dur * 0.3), bestL = -Infinity;
    for (let i = 0; i + 15 <= short.length; i++) {
      if (short[i].t < Math.min(20, dur * 0.15) || short[i].t > dur - 20) continue;
      let s = 0; for (let k = i; k < i + 15; k += 3) s += short[k].l;
      if (s > bestL) { bestL = s; chorus = short[i].t; }
    }
    const round = (/** @type {number} */ v, /** @type {number} */ p = 2) => Math.round(v * Math.pow(10, p)) / Math.pow(10, p);
    return { v: 1, lufs: round(integrated, 1), lra: round(lra, 1), peak: round(20 * Math.log10(peak || 1e-9), 1), onset: round(r.onset, 4), zcr: round(r.zcr, 4), bpm: r.bpm, chorus: Math.round(chorus), dur: Math.round(dur) };
  }

  /** télécharge, décode et analyse un fichier (navigateur) @param {string} url */
  async function analyzeUrl(url) {
    const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.arrayBuffer();
    const OAC = window.OfflineAudioContext || /** @type {any} */ (window).webkitOfflineAudioContext;
    const ctx = new OAC(2, 44100, 44100);
    const buf = await new Promise((ok, ko) => { const p = ctx.decodeAudioData(data, ok, ko); if (p && p.then) p.then(ok, ko); });
    return analyzeBuffer(buf);
  }

  return { kCoeffs, biquad, loudness, rhythm, analyzeBuffer, analyzeUrl };
});
