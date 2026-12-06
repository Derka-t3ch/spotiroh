// @ts-check
/* Spotiroh V4 — Blind Test : logique pure (manches, réponses floues, score). Testée dans tests/blindtest.test.mjs. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else /** @type {any} */ (root).SpotirohBlindTest = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /** @typedef {{id:string, title:string, artist:string, duration?:number, chorus?:number|null}} BTTrack */
  /** @typedef {'title'|'artist'|'both'} Guess */
  /** @typedef {'start'|'chorus'|'random'} Extract */
  /** @typedef {{track:BTTrack, choices:BTTrack[], start:number}} Round */

  /** minuscules, sans accents, sans ponctuation, sans « feat. … » ni parenthèses @param {string} s */
  function clean(s) {
    return String(s || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/\(.*?\)|\[.*?\]/g, ' ')
      .replace(/\b(feat|ft|featuring)\b.*$/, ' ')
      .replace(/&/g, ' et ')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\b(le|la|les|l|un|une|des|the|a)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** distance de Levenshtein @param {string} a @param {string} b */
  function lev(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }

  /**
   * La réponse tapée correspond-elle ? Tolère fautes de frappe, accents, articles, et réponses partielles longues.
   * @param {string} answer @param {string} target
   */
  function isMatch(answer, target) {
    const a = clean(answer), t = clean(target);
    if (!a || !t) return false;
    if (a === t) return true;
    const tol = t.length <= 4 ? 0 : t.length <= 8 ? 1 : t.length <= 14 ? 2 : 3;
    if (lev(a, t) <= tol) return true;
    // réponse partielle acceptée si elle couvre l'essentiel du titre (≥ 60 % et 5 lettres)
    if (a.length >= 5 && a.length >= t.length * 0.6 && t.includes(a)) return true;
    // titre sans les chiffres ou mots courts superflus
    const tw = t.split(' ').filter(w => w.length > 2).join(' ');
    return !!tw && tw.length >= 4 && lev(a, tw) <= Math.max(0, tol - 0);
  }

  /** mélange (Fisher-Yates) @template T @param {T[]} arr @param {() => number} rand */
  function shuffle(arr, rand) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /**
   * Point de départ de l'extrait.
   * @param {BTTrack} t @param {Extract} mode @param {number} len @param {() => number} rand
   */
  function startAt(t, mode, len, rand) {
    const d = t.duration && t.duration > len + 5 ? t.duration : 0;
    if (!d) return 0;
    if (mode === 'start') return Math.min(1, d - len);
    if (mode === 'chorus') return Math.max(0, Math.min(d - len - 1, t.chorus != null ? t.chorus : d * 0.35));
    return Math.max(0, Math.min(d - len - 1, d * (0.15 + rand() * 0.6)));
  }

  /**
   * Prépare la partie : sons tirés sans doublon, 3 leurres crédibles par manche.
   * @param {BTTrack[]} pool @param {number} n @param {{guess?:Guess, extract?:Extract, len?:number, rand?:() => number, decoys?:BTTrack[]}} [opt]
   *   decoys : catalogue où piocher les leurres (par défaut : la source elle-même, trop petite pour « Mes likes »)
   * @returns {Round[]}
   */
  function makeRounds(pool, n, opt = {}) {
    const rand = opt.rand || Math.random, guess = opt.guess || 'title', len = opt.len || 15;
    const uniq = [...new Map(pool.filter(t => t && t.title).map(t => [t.id, t])).values()];
    const picked = shuffle(uniq, rand).slice(0, Math.min(n, uniq.length));
    const decoyPool = opt.decoys ? [...new Map([...uniq, ...opt.decoys].filter(t => t && t.title).map(t => [t.id, t])).values()] : uniq;
    return picked.map(track => {
      const key = (/** @type {BTTrack} */ x) => guess === 'artist' ? clean(x.artist) : clean(x.title);
      // leurres : réponses différentes, si possible du même artiste (plus dur) quand on devine le titre
      const others = shuffle(decoyPool.filter(x => x.id !== track.id && key(x) !== key(track)), rand);
      const sameArtist = guess === 'title' ? others.filter(x => clean(x.artist) === clean(track.artist)) : [];
      /** @type {BTTrack[]} */ const decoys = [];
      const seen = new Set([key(track)]);
      for (const x of [...sameArtist.slice(0, 1), ...others]) { if (decoys.length >= 3) break; if (!seen.has(key(x))) { seen.add(key(x)); decoys.push(x); } }
      return { track, choices: shuffle([track, ...decoys], rand), start: startAt(track, opt.extract || 'chorus', len, rand) };
    });
  }

  /**
   * Points d'une bonne réponse : base 100 + bonus de vitesse (jusqu'à 100), multiplié par la série.
   * @param {{correct:boolean, msLeft:number, msTotal:number, streak:number, both?:boolean}} r
   */
  function points(r) {
    if (!r.correct) return 0;
    const speed = Math.round(100 * Math.max(0, Math.min(1, r.msLeft / r.msTotal)));
    const mult = r.streak >= 5 ? 2 : r.streak >= 3 ? 1.5 : 1;
    return Math.round((100 + speed) * mult * (r.both ? 1.5 : 1));
  }

  /** titre honorifique en fin de partie @param {number} acc 0..1 */
  function rankFor(acc) {
    return acc >= 0.9 ? 'Oreille d\'or' : acc >= 0.7 ? 'Mélomane' : acc >= 0.5 ? 'Bonne oreille' : acc >= 0.3 ? 'En rodage' : 'Échauffement';
  }

  return { clean, lev, isMatch, shuffle, startAt, makeRounds, points, rankFor };
});
