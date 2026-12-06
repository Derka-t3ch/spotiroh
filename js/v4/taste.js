// @ts-check
/* Spotiroh V4 — l'IA de goûts (sur l'appareil, sans envoyer tes écoutes à un tiers).
 *
 * Signaux : sons terminés, passés (vite ou non), rejoués, likes, « J'adore / Pas pour moi »,
 * artistes suivis, co-likes de la communauté (« ceux qui aiment X aiment Y »), signature audio
 * (énergie, tempo, brillance) quand le son a été analysé.
 * Chaque proposition a un score explicable : la raison affichée est la composante qui pèse le plus.
 * Curseurs : Découverte (valeurs sûres ↔ aventure) et Énergie (calme ↔ intense).
 * Anti « tourne en rond » : fatigue des sons trop récents, sons montrés mais ignorés,
 * et sélection diversifiée (MMR) pour ne pas aligner 5 fois le même artiste.
 * Testé dans tests/taste.test.mjs.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else /** @type {any} */ (root).SpotirohTaste = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /** @typedef {{lufs?:number, onset?:number, zcr?:number, bpm?:number}} RawFeatures */
  /**
   * @typedef {Object} TInfo
   * @property {string} id
   * @property {string} [title]
   * @property {string[]} artists ids
   * @property {string[]} [artistNames]
   * @property {string|null} [album]
   * @property {number} [duration]
   * @property {number} [plays]
   * @property {number} [week]
   * @property {number} [prevWeek]
   * @property {number} [approvedAt] ms
   * @property {string|null} [genre]
   * @property {RawFeatures|null} [f]
   */
  /**
   * @typedef {Object} Ctx
   * @property {TInfo[]} tracks
   * @property {Set<string>} likes
   * @property {Set<string>} [following]
   * @property {Map<string, Set<string>>} [colikes] trackId → utilisateurs qui l'ont liké
   * @property {Map<string, string>} [artistName]
   * @property {number} [now]
   * @property {string[]} [recent] derniers sons joués (le plus récent d'abord)
   */
  /** @typedef {{kind:string, text:string}} Reason */
  const NOVELTY = ['Jamais écouté : pari découverte', 'Pas encore passé dans tes oreilles', 'Nouveau pour toi, à tenter', 'Hors de tes habitudes, pour voir'];
  /** @typedef {{id:string, score:number, reason:Reason}} Pick */
  /** @typedef {{ps:number, ns:number, n:number, k:number, q:number, r:number, last:number, at:number, fb:number, fbAt:number}} TStat */

  const DAY = 864e5;
  const HALF_LIFE = 21 * DAY;
  const W = { complete: 1, partial: 0.4, skip: 0.6, quickskip: 1.2, replay: 0.5, love: 3, nope: 4 };
  const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.min(b, Math.max(a, v));

  /** générateur pseudo-aléatoire reproductible @param {number} seed */
  function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /** @param {string} s */
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const decay = (/** @type {number} */ v, /** @type {number} */ from, /** @type {number} */ now) => v * Math.pow(0.5, Math.max(0, now - from) / HALF_LIFE);
  const plural = (/** @type {number} */ n, /** @type {string} */ w) => n + ' ' + w + (n > 1 ? 's' : '');

  /**
   * Espace de caractéristiques audio normalisé par rangs sur le catalogue (0..1).
   * @param {TInfo[]} tracks
   * @returns {Map<string, {e:number, b:number, t:number}>}
   */
  function featureSpace(tracks) {
    const withF = tracks.filter(t => t.f && t.f.lufs != null && t.f.onset != null);
    /** @type {Map<string, {e:number, b:number, t:number}>} */ const out = new Map();
    if (withF.length < 3) return out;
    const rank = (/** @type {(t:TInfo)=>number} */ key) => { const s = withF.map(t => ({ id: t.id, v: key(t) })).sort((a, b) => a.v - b.v); const m = new Map(); s.forEach((x, i) => m.set(x.id, s.length > 1 ? i / (s.length - 1) : 0.5)); return m; };
    const L = rank(t => /** @type {any} */ (t.f).lufs), O = rank(t => /** @type {any} */ (t.f).onset), B = rank(t => /** @type {any} */ (t.f).bpm || 0), Z = rank(t => /** @type {any} */ (t.f).zcr || 0);
    withF.forEach(t => out.set(t.id, { e: 0.4 * L.get(t.id) + 0.4 * O.get(t.id) + 0.2 * B.get(t.id), b: Z.get(t.id), t: B.get(t.id) }));
    return out;
  }

  class TasteModel {
    /** @param {any} [state] */
    constructor(state) {
      const s = state && state.v === 1 ? state : {};
      /** @type {Record<string, TStat>} */ this.t = s.t || {};
      /** @type {Record<string, {fb:number, at:number}>} */ this.a = s.a || {};
      this.prefs = { disc: 0.35, energy: /** @type {number|null} */ (null), ...(s.prefs || {}) };
      /** @type {Record<string, number>} sons montrés en suggestion → date */ this.seenAt = s.seen || {};
      this.boot = !!s.boot;
    }
    toJSON() {
      // on ne garde que l'utile : petit, synchronisable dans le profil
      const now = Date.now();
      const seen = Object.fromEntries(Object.entries(this.seenAt).filter(([, at]) => now - at < 3 * DAY));
      return { v: 1, t: this.t, a: this.a, prefs: this.prefs, seen, boot: this.boot };
    }
    /** @param {string} id @param {number} now */
    stat(id, now) {
      return this.t[id] || (this.t[id] = { ps: 0, ns: 0, n: 0, k: 0, q: 0, r: 0, last: 0, at: now, fb: 0, fbAt: 0 });
    }
    /** applique la décroissance avant de modifier @param {TStat} st @param {number} now */
    age(st, now) { st.ps = decay(st.ps, st.at, now); st.ns = decay(st.ns, st.at, now); st.at = now; }

    /**
     * Fin d'une écoute.
     * @param {string} id @param {'complete'|'partial'|'skip'|'quickskip'} outcome @param {number} [now]
     */
    record(id, outcome, now = Date.now()) {
      const st = this.stat(id, now); this.age(st, now);
      if (outcome === 'complete') {
        st.ps += W.complete; st.n++;
        if (st.last && now - st.last < 2 * DAY) { st.ps += W.replay; st.r++; }
      } else if (outcome === 'partial') st.ps += W.partial;
      else if (outcome === 'skip') { st.ns += W.skip; st.k++; }
      else if (outcome === 'quickskip') { st.ns += W.quickskip; st.k++; st.q++; }
      st.last = now;
      delete this.seenAt[id];
    }
    /** « J'adore » (1), « Pas pour moi » (-1), annuler (0) @param {string} id @param {number} v @param {number} [now] */
    feedback(id, v, now = Date.now()) {
      const st = this.stat(id, now); this.age(st, now);
      if (st.fb === 1) st.ps = Math.max(0, st.ps - W.love);
      if (st.fb === -1) st.ns = Math.max(0, st.ns - W.nope);
      st.fb = v; st.fbAt = now;
      if (v === 1) st.ps += W.love;
      if (v === -1) st.ns += W.nope;
    }
    /** @param {string} artistId @param {number} v -1 = moins de cet artiste, 0 = neutre @param {number} [now] */
    artistFeedback(artistId, v, now = Date.now()) { if (v) this.a[artistId] = { fb: v, at: now }; else delete this.a[artistId]; }
    /** @param {string[]} ids @param {number} [now] */
    markSeen(ids, now = Date.now()) { ids.forEach(id => { if (!this.seenAt[id]) this.seenAt[id] = now; }); }
    /** amorce le profil avec l'historique serveur (une seule fois) @param {{track_id:string, created_at:string}[]} plays */
    bootstrap(plays) {
      if (this.boot) return; this.boot = true;
      const sorted = plays.slice().sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
      for (const p of sorted) { const at = Date.parse(p.created_at); if (isFinite(at)) this.record(p.track_id, 'complete', at); }
    }
    reset() { this.t = {}; this.a = {}; this.seenAt = {}; this.boot = true; }

    /**
     * Prépare tout ce qui est partagé par les calculs.
     * @param {Ctx} ctx
     */
    prepare(ctx) {
      const now = ctx.now || Date.now();
      const byId = new Map(ctx.tracks.map(t => [t.id, t]));
      const feats = featureSpace(ctx.tracks);
      /** @type {Map<string, number>} */ const aff = new Map();
      for (const t of ctx.tracks) {
        const st = this.t[t.id];
        const pos = st ? decay(st.ps, st.at, now) : 0, neg = st ? decay(st.ns, st.at, now) : 0;
        aff.set(t.id, Math.tanh((pos - neg + (ctx.likes.has(t.id) ? 2 : 0)) / 2));
      }
      // affinité par artiste
      /** @type {Map<string, {sum:number, n:number, liked:number, heard:number}>} */ const A = new Map();
      for (const t of ctx.tracks) for (const a of t.artists) {
        const r = A.get(a) || { sum: 0, n: 0, liked: 0, heard: 0 };
        r.sum += /** @type {number} */ (aff.get(t.id)); r.n++;
        if (ctx.likes.has(t.id)) r.liked++;
        if (this.t[t.id] && (this.t[t.id].n || this.t[t.id].k)) r.heard++;
        A.set(a, r);
      }
      /** @type {Map<string, number>} */ const artAff = new Map();
      A.forEach((r, a) => {
        let v = Math.tanh(r.sum / Math.sqrt(r.n) * 1.2);
        if (ctx.following && ctx.following.has(a)) v = Math.min(1, v + 0.3);
        if (this.a[a] && this.a[a].fb < 0) v = -1;
        artAff.set(a, v);
      });
      // sons « positifs » : ancrage pour co-likes et signature audio
      const positives = ctx.tracks.filter(t => /** @type {number} */ (aff.get(t.id)) > 0.3);
      let centroid = null;
      const pf = positives.map(t => ({ f: feats.get(t.id), w: /** @type {number} */ (aff.get(t.id)) })).filter(x => x.f);
      if (pf.length) {
        const W2 = pf.reduce((s, x) => s + x.w, 0);
        centroid = { e: pf.reduce((s, x) => s + /** @type {any} */ (x.f).e * x.w, 0) / W2, b: pf.reduce((s, x) => s + /** @type {any} */ (x.f).b * x.w, 0) / W2, t: pf.reduce((s, x) => s + /** @type {any} */ (x.f).t * x.w, 0) / W2 };
      }
      const maxWeek = Math.max(1, ...ctx.tracks.map(t => t.week || 0));
      return { now, byId, feats, aff, artAff, artStats: A, positives, centroid, maxWeek };
    }

    /** similarité de co-likes (cosinus sur les ensembles d'utilisateurs) @param {Ctx} ctx @param {string} a @param {string} b */
    colike(ctx, a, b) {
      if (!ctx.colikes) return 0;
      const A = ctx.colikes.get(a), B = ctx.colikes.get(b);
      if (!A || !B || !A.size || !B.size) return 0;
      let inter = 0; A.forEach(u => { if (B.has(u)) inter++; });
      return inter / Math.sqrt(A.size * B.size);
    }

    /** similarité entre deux sons (0..1) @param {Ctx} ctx @param {any} P @param {TInfo} x @param {TInfo} y */
    sim(ctx, P, x, y) {
      if (x.id === y.id) return 1;
      const shared = x.artists.some(a => y.artists.includes(a)) ? 1 : 0;
      const album = x.album && x.album === y.album ? 1 : 0;
      const fx = P.feats.get(x.id), fy = P.feats.get(y.id);
      const feat = fx && fy ? 1 - Math.min(1, Math.hypot(fx.e - fy.e, (fx.b - fy.b) * 0.7, (fx.t - fy.t) * 0.7) / 0.7) : 0;
      const genre = x.genre && x.genre === y.genre ? 1 : 0;
      return clamp(0.5 * shared + 0.12 * album + 0.2 * feat + 0.1 * genre + 0.25 * this.colike(ctx, x.id, y.id), 0, 1);
    }

    /**
     * Score expliqué de chaque son.
     * @param {Ctx} ctx
     * @param {{discovery?:number, energy?:number|null, seed?:number, P?:any}} [opt]
     */
    scoreAll(ctx, opt = {}) {
      const P = opt.P || this.prepare(ctx);
      const now = P.now;
      const d = clamp(opt.discovery ?? this.prefs.disc, 0, 1);
      const energy = opt.energy !== undefined ? opt.energy : this.prefs.energy;
      const rand = rng(opt.seed ?? hash(new Date(now).toDateString()));
      const names = ctx.artistName || new Map();
      /** @type {{id:string, score:number, reason:Reason, alt:Reason[], t:TInfo}[]} */ const out = [];
      for (const t of ctx.tracks) {
        const st = this.t[t.id];
        const liked = ctx.likes.has(t.id);
        const heard = !!st && (st.n + st.k) > 0;
        const aff = /** @type {number} */ (P.aff.get(t.id));
        const arts = t.artists.map(a => /** @type {number} */ (P.artAff.get(a) ?? 0));
        const artAff = arts.length ? Math.max(...arts) : 0;
        const bestArtist = t.artists[arts.indexOf(artAff)];
        let colike = 0, colikeWith = '';
        for (const p of P.positives) { if (p.id === t.id) continue; const s = this.colike(ctx, t.id, p.id); if (s > colike) { colike = s; colikeWith = p.title || ''; } }
        const f = P.feats.get(t.id);
        const featFit = f && P.centroid ? 1 - Math.min(1, Math.hypot(f.e - P.centroid.e, (f.b - P.centroid.b) * 0.7, (f.t - P.centroid.t) * 0.7) / 0.8) : 0;
        const pop = Math.log1p(t.week || 0) / Math.log1p(P.maxWeek);
        const trend = clamp(((t.week || 0) - (t.prevWeek || 0)) / Math.max(t.prevWeek || 0, 3), 0, 2) / 2;
        const ageD = t.approvedAt ? (now - t.approvedAt) / DAY : 999;
        const fresh = ageD < 21 ? 1 - ageD / 21 : 0;
        const sinceD = st && st.last ? (now - st.last) / DAY : Infinity;
        const novelty = !heard ? 1 : sinceD > 30 ? 0.4 : 0;
        let fatigue = sinceD < 2 / 24 ? 0.8 : sinceD < 1 ? 0.4 : sinceD < 3 ? 0.15 : 0;
        const seen = this.seenAt[t.id];
        if (seen && now - seen < DAY && (!st || st.last < seen)) fatigue += 0.15;
        const energyFit = energy != null && f ? -Math.abs(f.e - (energy + 1) / 2) * 0.7 : 0;
        const comeback = heard && aff > 0.3 && sinceD > 14 && sinceD < 365 ? 1 : 0;

        const parts = {
          love: (1 - d) * 0.5 * Math.max(aff, 0),
          artist: (1 - d) * 0.3 * Math.max(artAff, 0) + d * 0.15 * Math.max(artAff, 0) * novelty,
          colike: ((1 - d) * 0.2 + d * 0.2) * colike,
          novelty: d * 0.5 * novelty,
          vibe: d * 0.15 * featFit + (energy != null && f ? 0.1 * (1 + energyFit / 0.7) : 0),
          pop: 0.12 * pop,
          trend: 0.08 * trend,
          fresh: 0.1 * fresh,
          comeback: 0.12 * comeback * (1 - d * 0.5),
        };
        let score = Object.values(parts).reduce((a, b) => a + b, 0) + energyFit - fatigue + 0.25 * Math.min(aff, 0);
        if (st && st.fb === -1) score -= 10;
        if (t.artists.some(a => this.a[a] && this.a[a].fb < 0)) score -= 10;
        score += (rand() - 0.5) * (0.06 + 0.12 * d);

        // raison : la composante dominante, formulée façon Spotiroh (les suivantes servent à varier)
        const ranked = /** @type {[string, number][]} */ (Object.entries(parts)).sort((a, b) => b[1] - a[1]);
        const top = ranked[0];
        const an = bestArtist ? names.get(bestArtist) || 'cet artiste' : 'cet artiste';
        /** @param {string} k @returns {Reason} */
        const say = k => {
        /** @type {Reason} */ let reason = { kind: 'pick', text: 'Choisi pour toi' };
        if (k === 'love') reason = liked && (!st || st.n < 3) ? { kind: 'love', text: 'Dans tes coups de cœur' } : st && st.n >= 3 ? { kind: 'love', text: `Écouté ${st.n} fois jusqu'au bout` } : { kind: 'love', text: 'Il te va comme un gant' };
        else if (k === 'artist') { const r = P.artStats.get(bestArtist); reason = ctx.following && ctx.following.has(bestArtist) && fresh > 0 ? { kind: 'follow', text: `Tout frais de ${an}, que tu suis` } : !heard ? { kind: 'artist', text: r && r.liked ? `Pas encore écouté, mais ${plural(r.liked, 'son')} de ${an} dans tes likes` : `Pas encore écouté, et ${an} te réussit` } : { kind: 'artist', text: `${an}, valeur sûre chez toi` }; }
        else if (k === 'colike') reason = { kind: 'colike', text: colikeWith ? `Ceux qui aiment « ${colikeWith} » l'ont liké aussi` : 'Les Roh qui ont tes goûts l\'adorent' };
        else if (k === 'novelty') reason = { kind: 'novelty', text: NOVELTY[hash(t.id) % NOVELTY.length] };
        else if (k === 'vibe') reason = { kind: 'vibe', text: energy != null ? (energy > 0.3 ? 'Pile dans l\'énergie demandée' : energy < -0.3 ? 'Doux, comme tu l\'as demandé' : 'Juste le bon tempo') : 'Même signature sonore que tes favoris' };
        else if (k === 'pop') reason = { kind: 'pop', text: 'Le son que tout Spotiroh écoute' };
        else if (k === 'trend') reason = { kind: 'trend', text: `En pleine montée : +${Math.round(((t.week || 0) - (t.prevWeek || 0)) / Math.max(t.prevWeek || 0, 1) * 100)} % cette semaine` };
        else if (k === 'fresh') reason = { kind: 'fresh', text: ageD < 1 ? 'Sorti aujourd\'hui' : ageD < 2 ? 'Sorti hier' : `Sorti il y a ${Math.floor(ageD)} jours` };
        else if (k === 'comeback') reason = { kind: 'comeback', text: `Pas écouté depuis ${Math.floor(sinceD)} jours : retour de flamme ?` };
        return reason;
        };
        const reason = say(top && top[1] > 0.02 ? top[0] : 'pick');
        const alt = ranked.slice(1, 4).filter(([, v]) => v > 0.02 && v >= top[1] * 0.3).map(([k]) => say(k));
        out.push({ id: t.id, score, reason, alt, t });
      }
      return out;
    }

    /**
     * Sélection diversifiée (MMR).
     * @param {Ctx} ctx @param {number} n
     * @param {{discovery?:number, energy?:number|null, exclude?:Set<string>|string[], seed?:number, filter?:(t:TInfo, x:{id:string,score:number,reason:Reason})=>boolean, P?:any}} [opt]
     * @returns {Pick[]}
     */
    recommend(ctx, n, opt = {}) {
      const P = opt.P || this.prepare(ctx);
      const ex = new Set(opt.exclude || []);
      const d = clamp(opt.discovery ?? this.prefs.disc, 0, 1);
      let pool = this.scoreAll(ctx, { ...opt, P }).filter(x => !ex.has(x.id) && x.score > -5 && (!opt.filter || opt.filter(x.t, x)));
      pool.sort((a, b) => b.score - a.score);
      pool = pool.slice(0, Math.max(n * 4, 40));
      const lambda = 0.35 + 0.25 * d;
      /** @type {typeof pool} */ const sel = [];
      while (sel.length < n && pool.length) {
        let bi = 0, bv = -Infinity;
        for (let i = 0; i < pool.length; i++) {
          const red = sel.length ? Math.max(...sel.map(s => this.sim(ctx, P, pool[i].t, s.t))) : 0;
          const v = pool[i].score - lambda * red;
          if (v > bv) { bv = v; bi = i; }
        }
        sel.push(pool.splice(bi, 1)[0]);
      }
      // une même raison ne revient pas plus de deux fois d'affilée : on montre l'autre vraie raison du choix
      /** @type {Map<string, number>} */ const used = new Map();
      return sel.map(x => {
        let r = x.reason;
        if ((used.get(r.kind) || 0) >= 2) { const o = x.alt.find(a => (used.get(a.kind) || 0) < 2); if (o) r = o; }
        used.set(r.kind, (used.get(r.kind) || 0) + 1);
        return { id: x.id, score: Math.round(x.score * 1000) / 1000, reason: r };
      });
    }

    /**
     * Mixes générés pour le profil (stables dans la journée, renouvelés après un retour).
     * @param {Ctx} ctx
     */
    mixes(ctx) {
      const P = this.prepare(ctx), now = P.now, h = new Date(now).getHours();
      const seed = hash(new Date(now).toDateString() + JSON.stringify(this.prefs) + Object.keys(this.t).length);
      const mixes = [];
      const moment = h < 6 ? ['Sons de nuit', 'Pour veiller tard'] : h < 11 ? ['Mix du matin', 'Pour bien démarrer'] : h < 17 ? ['Mix de l\'après-midi', 'Pour garder le rythme'] : h < 22 ? ['Mix du soir', 'Pour la soirée'] : ['Sons de nuit', 'Pour finir la journée'];
      const n = Math.min(14, Math.max(4, Math.floor(ctx.tracks.length * 0.4)));
      const m1 = this.recommend(ctx, n, { P, seed });
      if (m1.length >= 3) mixes.push({ key: 'moment', title: moment[0], subtitle: moment[1] + ' · taillé pour toi', reason: m1[0].reason.text, picks: m1, hue: 'a' });
      const unheard = (/** @type {TInfo} */ t) => { const st = this.t[t.id]; return !st || (st.n + st.k) === 0 || (now - st.last) > 30 * DAY; };
      const m2 = this.recommend(ctx, n, { P, seed: seed + 1, discovery: 0.95, filter: t => unheard(t) });
      if (m2.length >= 3) mixes.push({ key: 'radar', title: 'Radar Découverte', subtitle: `${plural(m2.length, 'son')} que tu n'as jamais écoutés`, reason: 'Pour sortir de ta zone de confort', picks: m2, hue: 'b' });
      const m3 = this.recommend(ctx, n, { P, seed: seed + 2, discovery: 0, filter: t => /** @type {number} */ (P.aff.get(t.id)) > 0.25 });
      if (m3.length >= 4) mixes.push({ key: 'surs', title: 'Valeurs sûres', subtitle: 'Tes indispensables, sans surprise', reason: 'Ce que tu termines à chaque fois', picks: m3, hue: 'c' });
      const m4 = this.recommend(ctx, n, { P, seed: seed + 3, discovery: 0.2, filter: t => { const st = this.t[t.id]; return !!st && st.n > 0 && /** @type {number} */ (P.aff.get(t.id)) > 0.2 && now - st.last > 10 * DAY; } });
      if (m4.length >= 3) mixes.push({ key: 'flamme', title: 'Retour de flamme', subtitle: 'Tes anciens coups de cœur', reason: 'Ça faisait longtemps', picks: m4, hue: 'd' });
      if (P.feats.size >= 8) {
        const calm = this.recommend(ctx, Math.min(n, 10), { P, seed: seed + 4, energy: -1, filter: t => { const f = P.feats.get(t.id); return !!f && f.e < 0.45; } });
        if (calm.length >= 3) mixes.push({ key: 'calme', title: 'Mode calme', subtitle: 'Basse énergie, tempo posé', reason: 'Signature sonore douce', picks: calm, hue: 'e' });
        const hot = this.recommend(ctx, Math.min(n, 10), { P, seed: seed + 5, energy: 1, filter: t => { const f = P.feats.get(t.id); return !!f && f.e > 0.55; } });
        if (hot.length >= 3) mixes.push({ key: 'energie', title: 'Plein gaz', subtitle: 'Les sons qui envoient', reason: 'Haute énergie', picks: hot, hue: 'f' });
      }
      return mixes;
    }

    /** artistes à (re)découvrir @param {Ctx} ctx @param {number} n */
    artists(ctx, n) {
      const P = this.prepare(ctx), names = ctx.artistName || new Map();
      const scored = this.scoreAll(ctx, { P });
      /** @type {Map<string, {best:number, sum:number, n:number}>} */ const by = new Map();
      for (const s of scored) for (const a of s.t.artists) { const r = by.get(a) || { best: -Infinity, sum: 0, n: 0 }; r.best = Math.max(r.best, s.score); r.sum += s.score; r.n++; by.set(a, r); }
      const out = [];
      for (const [a, r] of by) {
        if (/** @type {number} */ (P.artAff.get(a)) <= -0.99) continue;
        const st = P.artStats.get(a) || { liked: 0, heard: 0, n: 0 };
        const followed = !!(ctx.following && ctx.following.has(a));
        const explore = st.n ? 1 - st.heard / st.n : 1;
        const score = 0.6 * r.best + 0.4 * r.sum / r.n + 0.3 * explore * this.prefs.disc - (followed ? 0.25 : 0);
        const name = names.get(a) || 'Cet artiste';
        const text = st.liked ? `${st.liked} de ses sons ${st.liked > 1 ? 'sont' : 'est'} dans tes likes` : st.heard === 0 ? 'Pas encore exploré : lance-toi' : explore > 0.4 ? `Encore ${plural(st.n - st.heard, 'son')} à découvrir` : `${name} tourne bien chez toi`;
        out.push({ id: a, score, reason: { kind: 'artist', text } });
      }
      return out.sort((x, y) => y.score - x.score).slice(0, n);
    }

    /** albums à écouter @param {Ctx} ctx @param {Map<string, string[]>} albumTracks @param {number} n */
    albums(ctx, albumTracks, n) {
      const P = this.prepare(ctx);
      const sc = new Map(this.scoreAll(ctx, { P }).map(x => [x.id, x.score]));
      const out = [];
      for (const [al, ids] of albumTracks) {
        const v = ids.map(id => sc.get(id)).filter(x => x != null).sort((a, b) => /** @type {number} */ (b) - /** @type {number} */ (a));
        if (!v.length) continue;
        const top = /** @type {number[]} */ (v.slice(0, 3));
        const heard = ids.filter(id => this.t[id] && this.t[id].n > 0).length;
        const good = ids.filter(id => /** @type {number} */ (sc.get(id)) > 0.3).length;
        const text = heard === 0 ? 'Jamais écouté : à découvrir en entier' : heard < ids.length ? `Tu n'en as écouté que ${heard} sur ${ids.length}` : good ? `${plural(good, 'titre')} taillé${good > 1 ? 's' : ''} pour toi dedans` : 'À réécouter d\'une traite';
        out.push({ id: al, score: top.reduce((a, b) => a + b, 0) / top.length + (heard < ids.length ? 0.1 * this.prefs.disc : 0), reason: { kind: 'album', text } });
      }
      return out.sort((a, b) => b.score - a.score).slice(0, n);
    }

    /** résumé « ADN musical » @param {Ctx} ctx */
    profile(ctx) {
      const P = this.prepare(ctx), now = P.now, names = ctx.artistName || new Map();
      let complete = 0, skips = 0, quick = 0, heard = 0, loved = 0, nope = 0;
      for (const id in this.t) { const s = this.t[id]; complete += s.n; skips += s.k; quick += s.q; if (s.n + s.k) heard++; if (s.fb > 0) loved++; if (s.fb < 0) nope++; }
      const topArtists = [...P.artAff.entries()].filter(([, v]) => v > 0.05).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, v]) => ({ id, name: names.get(id) || '?', v: Math.round(v * 100) }));
      let energy = null;
      if (P.centroid) energy = Math.round(P.centroid.e * 100);
      const total = complete + skips;
      return {
        complete, skips, quick, heard, loved, nope,
        likes: ctx.likes.size,
        skipRate: total ? Math.round(skips / total * 100) : 0,
        explored: ctx.tracks.length ? Math.round(heard / ctx.tracks.length * 100) : 0,
        topArtists, energy,
        discovery: Math.round(this.prefs.disc * 100),
        fresh: Object.values(this.t).filter(s => s.n && now - s.at < 7 * DAY).length,
      };
    }
  }

  /**
   * Flux Continu : file sans fin qui s'adapte en direct.
   * Skip rapide → pivot marqué (on s'éloigne de ce son et on ouvre la découverte).
   * Écoute complète / like → on reste dans la veine, avec une découverte dosée tous les 4 sons.
   */
  class FlowSession {
    /** @param {TasteModel} model @param {{seed?:string[], discovery?:number|null, energy?:number|null}} [opt] */
    constructor(model, opt = {}) {
      this.model = model;
      /** @type {{id:string, w:number}[]} */ this.pos = (opt.seed || []).map(id => ({ id, w: 1 }));
      /** @type {{id:string, w:number}[]} */ this.neg = [];
      this.boost = 0;
      this.energy = opt.energy ?? null;
      this.discovery = opt.discovery ?? null;
      /** @type {string[]} */ this.played = [];
      this.picks = 0;
      /** @type {'start'|'vein'|'pivot'|'steer'} */ this.mood = 'start';
      this.lastPivot = '';
    }
    /** @param {string} id @param {'complete'|'partial'|'skip'|'quickskip'|'love'|'nope'} o */
    onOutcome(id, o) {
      if (!this.played.includes(id)) this.played.push(id);
      // un son passé ou rejeté ne sert plus de repère « dans la veine de… »
      if (o === 'quickskip' || o === 'nope' || o === 'skip') this.pos = this.pos.filter(x => x.id !== id);
      const fade = (/** @type {{id:string,w:number}[]} */ l) => l.forEach(x => { x.w *= 0.8; });
      if (o === 'complete' || o === 'love') { fade(this.pos); this.pos.push({ id, w: o === 'love' ? 1.6 : 1 }); this.boost = Math.max(0, this.boost - 0.12); this.mood = 'vein'; }
      else if (o === 'partial') { this.pos.push({ id, w: 0.4 }); }
      else if (o === 'quickskip' || o === 'nope') { fade(this.neg); this.neg.push({ id, w: o === 'nope' ? 1.6 : 1.2 }); this.boost = Math.min(0.45, this.boost + 0.25); this.mood = 'pivot'; this.lastPivot = id; }
      else if (o === 'skip') { this.neg.push({ id, w: 0.6 }); this.boost = Math.min(0.45, this.boost + 0.1); }
      this.pos = this.pos.filter(x => x.w > 0.1).slice(-8);
      this.neg = this.neg.filter(x => x.w > 0.1).slice(-8);
    }
    /** @param {'calm'|'energy'|'discover'|'safe'|'reset'} k */
    steer(k) {
      if (k === 'calm') this.energy = -0.8;
      else if (k === 'energy') this.energy = 0.8;
      else if (k === 'discover') this.discovery = 0.9;
      else if (k === 'safe') this.discovery = 0.05;
      else { this.energy = null; this.discovery = null; this.boost = 0; }
      this.mood = 'steer';
    }
    /**
     * Prochains sons du flux.
     * @param {Ctx} ctx @param {number} k @param {Set<string>|string[]} [exclude]
     * @returns {Pick[]}
     */
    next(ctx, k, exclude) {
      const M = this.model, P = M.prepare(ctx);
      const ex = new Set(exclude || []);
      const recent = new Set((ctx.recent || []).slice(0, Math.min(20, Math.floor(ctx.tracks.length * 0.6))));
      const d = clamp((this.discovery ?? M.prefs.disc) + this.boost, 0, 1);
      const scored = M.scoreAll(ctx, { P, discovery: d, energy: this.energy ?? M.prefs.energy, seed: hash(this.played.join() + this.picks) });
      const byId = P.byId;
      const simTo = (/** @type {TInfo} */ t, /** @type {{id:string,w:number}[]} */ l) => { let s = 0, w = 0; for (const x of l) { const y = byId.get(x.id); if (!y) continue; s += M.sim(ctx, P, t, y) * x.w; w += x.w; } return w ? s / w : 0; };
      // le repère cité est le son aimé le plus proche du candidat (pas forcément le dernier)
      const anchorFor = (/** @type {TInfo} */ t) => { /** @type {TInfo|null} */ let best = null, bv = 0; for (const x of this.pos) { const y = byId.get(x.id); if (!y || y.id === t.id) continue; const v = M.sim(ctx, P, t, y) * x.w; if (v > bv) { bv = v; best = y; } } return best; };
      const cands = scored.filter(x => !ex.has(x.id) && x.score > -5).map(x => {
        const sp = simTo(x.t, this.pos), sn = simTo(x.t, this.neg);
        let s = x.score + 0.45 * sp - 0.7 * sn;
        if (this.played.includes(x.id)) s -= 1.2;
        else if (recent.has(x.id)) s -= 0.5;
        /** @type {Reason} */ let reason = x.reason;
        if (sp > 0.35 && 0.45 * sp > 0.15) { const at = anchorFor(x.t); reason = { kind: 'vein', text: at && at.title ? `Dans la veine de « ${at.title} »` : 'Dans la même veine' }; }
        if (this.mood === 'pivot' && sn < 0.15 && this.boost > 0.2) { const lp = byId.get(this.lastPivot); reason = { kind: 'pivot', text: lp && lp.title ? `Changement de cap après « ${lp.title} »` : 'Changement de cap' }; }
        return { ...x, score: s, reason };
      }).sort((a, b) => b.score - a.score);
      /** @type {Pick[]} */ const out = [];
      const pool = cands.slice();
      while (out.length < k && pool.length) {
        this.picks++;
        let i = 0;
        // découverte dosée : un son jamais écouté tous les 4 sons
        if (this.picks % 4 === 0) { const j = pool.findIndex(x => { const st = M.t[x.id]; return !st || (st.n + st.k) === 0; }); if (j >= 0) { i = j; pool[j].reason = { kind: 'novelty', text: 'Découverte dosée : jamais écouté' }; } }
        else {
          // diversité : on évite d'enchaîner deux fois le même artiste si on peut
          const lastId = out.length ? out[out.length - 1].id : this.played[this.played.length - 1];
          const last = lastId ? byId.get(lastId) : null;
          if (last) { const j = pool.findIndex(x => !x.t.artists.some(a => last.artists.includes(a))); if (j >= 0 && j < 4) i = j; }
        }
        const x = pool.splice(i, 1)[0];
        out.push({ id: x.id, score: Math.round(x.score * 1000) / 1000, reason: x.reason });
      }
      return out;
    }
    status() {
      if (this.mood === 'pivot') return 'Pivot : on change de direction';
      if (this.mood === 'vein') return 'On reste dans la veine';
      if (this.mood === 'steer') return 'Cap ajusté';
      return 'À l\'écoute de tes réactions';
    }
  }

  return { TasteModel, FlowSession, featureSpace, rng, hash };
});
