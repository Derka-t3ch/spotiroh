// @ts-check
/* Spotiroh V5 — salons de jeu : logique pure (code, hôte, horloge partagée, partie à plusieurs).
   Le réseau (Supabase Realtime ou onglets en démo) est branché dans app.js. Testée dans tests/rooms.test.mjs. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else /** @type {any} */ (root).SpotirohRooms = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  // sans I, O, 0, 1 : impossible de confondre en dictant le code
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const CODE_LEN = 5;

  // la première lettre dit si c'est un salon de jeu, une Jam ou un karaoké : un seul champ « code » suffit pour rejoindre
  const FIRST = { salon: 'ABCDEFGHJK2345', karaoke: 'LM', jam: 'NPQRSTUVWXYZ6789' };
  /** @param {() => number} [rand] @param {'salon'|'jam'|'karaoke'} [kind] */
  function makeCode(rand = Math.random, kind = 'salon') {
    const f = FIRST[kind] || FIRST.salon;
    let s = f[Math.floor(rand() * f.length) % f.length];
    for (let i = 1; i < CODE_LEN; i++) s += ALPHA[Math.floor(rand() * ALPHA.length) % ALPHA.length];
    return s;
  }
  /** @param {string} code @returns {'salon'|'jam'|'karaoke'} */
  function codeKind(code) { const c = String(code || '').charAt(0); return FIRST.jam.includes(c) ? 'jam' : FIRST.karaoke.includes(c) ? 'karaoke' : 'salon'; }
  /** Code tapé ou collé (lien compris) → code propre, ou null. @param {string} s */
  function normCode(s) {
    const raw = String(s || '').trim();
    const m = /(?:salon|jam|karaoke)\/([A-Za-z0-9]+)/.exec(raw);
    const c = (m ? m[1] : raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
    return c.length === CODE_LEN && [...c].every(ch => ALPHA.includes(ch)) ? c : null;
  }

  /** @typedef {{id:string, name:string, av?:string|null, at:number, ready?:boolean, col?:string|null, taste?:string[]|null}} Player */
  /** L'hôte : le joueur arrivé en premier (égalité : le plus petit id). Tout le monde calcule le même. @param {Player[]} players */
  function electHost(players) {
    let best = null;
    for (const p of players) if (p && p.id && (!best || p.at < best.at || (p.at === best.at && p.id < best.id))) best = p;
    return best ? best.id : null;
  }
  /** Une entrée par joueur (un même compte ouvert deux fois : on garde la plus ancienne). @param {any[]} list */
  function dedupe(list) {
    /** @type {Map<string, Player>} */
    const m = new Map();
    for (const p of list) {
      if (!p || typeof p.id !== 'string' || !p.id) continue;
      const q = { id: p.id.slice(0, 64), name: cleanName(p.name), av: typeof p.av === 'string' ? p.av.slice(0, 500) : null, at: Number(p.at) || 0, ready: !!p.ready, col: typeof p.col === 'string' ? p.col.slice(0, 20) : null,
        taste: Array.isArray(p.taste) ? p.taste.filter((/** @type {any} */ x) => typeof x === 'string' && x.length <= 64).slice(0, 20) : null };
      const o = m.get(q.id);
      if (!o || q.at < o.at) m.set(q.id, q);
    }
    return [...m.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  }
  /** @param {any} s */
  function cleanName(s) {
    const n = String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
    return n || 'Invité';
  }

  /** Horloge de l'hôte vue d'un invité : on garde l'aller-retour le plus court (le plus fiable). */
  class ClockSync {
    constructor() { /** @type {{rtt:number, off:number}[]} */ this.s = []; this.offset = 0; this.rtt = Infinity; }
    /** t0 envoi local, h heure de l'hôte, t1 réception locale */
    add(t0, h, t1) {
      if (![t0, h, t1].every(Number.isFinite) || t1 < t0) return;
      const rtt = t1 - t0;
      this.s.push({ rtt, off: h - (t0 + rtt / 2) });
      if (this.s.length > 8) this.s.shift();
      const best = this.s.reduce((a, b) => (b.rtt < a.rtt ? b : a));
      this.offset = best.off; this.rtt = best.rtt;
    }
    get ok() { return this.s.length > 0; }
    reset() { this.s = []; this.offset = 0; this.rtt = Infinity; }
    /** @param {number} hostT */ toLocal(hostT) { return hostT - this.offset; }
    /** @param {number} localT */ toHost(localT) { return localT + this.offset; }
  }

  /** Points d'une bonne réponse : vitesse + série, et un bonus pour le premier à trouver. */
  function points(o) {
    if (!o.correct) return 0;
    const speed = Math.round(100 * Math.max(0, Math.min(1, 1 - o.ms / o.msTotal)));
    const mult = o.streak >= 5 ? 2 : o.streak >= 3 ? 1.5 : 1;
    return Math.round((100 + speed) * mult * (o.both ? 1.5 : 1)) + (o.first ? 25 : 0);
  }

  /**
   * La partie, côté hôte. Sérialisable (snapshot) pour qu'un nouvel hôte reprenne si le premier s'en va.
   * round = { track:{id,title,artist}, start, choices:[{id,title,artist}] }
   */
  class Match {
    /** @param {any[]} rounds @param {{guess:string, len:number}} cfg */
    constructor(rounds, cfg, data) {
      this.rounds = rounds; this.cfg = cfg;
      this.i = -1;
      /** @type {Record<string, {score:number, streak:number, best:number, ok:number, ms:number}>} */
      this.sc = {};
      /** @type {Record<string, {c:number, ms:number, ok:boolean, pts:number}>} */
      this.ans = {};
      if (data) Object.assign(this, data);
    }
    get round() { return this.rounds[this.i] || null; }
    get done() { return this.i >= this.rounds.length - 1; }
    next() { this.i++; this.ans = {}; return this.round; }
    /** @param {number} idx */
    isRight(idx) {
      const r = this.round; if (!r) return false;
      const c = r.choices[idx]; if (!c) return false;
      if (c.id === r.track.id) return true;
      return this.cfg.guess === 'artist' && clean(c.artist) === clean(r.track.artist);
    }
    rightIdx() { const r = this.round; return r ? r.choices.findIndex((/** @type {any} */ _, i) => this.isRight(i)) : -1; }
    /** Première réponse seulement ; ms = temps depuis le début de l'extrait chez le joueur. */
    answer(pid, i, c, ms) {
      if (i !== this.i || !this.round || this.ans[pid] || typeof pid !== 'string') return null;
      if ((this.round.skip || []).includes(pid)) return null; // « Qui écoute ça ? » : le joueur concerné ne répond pas
      const total = this.cfg.len * 1000;
      if (!Number.isInteger(c) || c < 0 || c >= this.round.choices.length) return null;
      ms = Math.max(0, Math.min(total, Number(ms) || 0));
      const ok = this.isRight(c);
      const first = ok && !Object.values(this.ans).some(a => a.ok);
      const s = this.sc[pid] || (this.sc[pid] = { score: 0, streak: 0, best: 0, ok: 0, ms: 0 });
      s.streak = ok ? s.streak + 1 : 0; s.best = Math.max(s.best, s.streak);
      const pts = points({ correct: ok, ms, msTotal: total, streak: s.streak, both: this.cfg.guess === 'both', first });
      s.score += pts; if (ok) { s.ok++; s.ms += ms; }
      this.ans[pid] = { c, ms: Math.round(ms), ok, pts };
      return this.ans[pid];
    }
    /** Ceux qui n'ont pas répondu perdent leur série. @param {string[]} ids */
    close(ids) { const sk = (this.round && this.round.skip) || []; for (const id of ids) if (!this.ans[id] && this.sc[id] && !sk.includes(id)) this.sc[id].streak = 0; }
    /** @param {string[]} ids */
    allAnswered(ids) { const sk = (this.round && this.round.skip) || []; const need = ids.filter(id => !sk.includes(id)); return need.length > 0 && need.every(id => this.ans[id]); }
    /** Classement : points, puis bonnes réponses, puis vitesse moyenne. @param {Player[]} [players] */
    standings(players) {
      const ids = new Set([...Object.keys(this.sc), ...(players || []).map(p => p.id)]);
      return [...ids].map(id => ({ id, ...(this.sc[id] || { score: 0, streak: 0, best: 0, ok: 0, ms: 0 }) }))
        .sort((a, b) => b.score - a.score || b.ok - a.ok || (a.ok ? a.ms / a.ok : 1e9) - (b.ok ? b.ms / b.ok : 1e9) || (a.id < b.id ? -1 : 1));
    }
    snapshot() { return { rounds: this.rounds, cfg: this.cfg, i: this.i, sc: this.sc, ans: this.ans }; }
    static from(s) { return new Match(s.rounds, s.cfg, { i: s.i, sc: s.sc || {}, ans: s.ans || {} }); }
  }

  /** @param {any} s */
  function clean(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  /** Messages reçus : on ne garde que ce qui a la bonne forme (le reste est ignoré). @param {any} m */
  function valid(m) {
    if (!m || typeof m !== 'object' || typeof m.t !== 'string' || typeof m.from !== 'string' || m.from.length > 64) return false;
    switch (m.t) {
      case 'ping': return Number.isFinite(m.s);
      case 'pong': return Number.isFinite(m.s) && Number.isFinite(m.h) && typeof m.to === 'string';
      case 'state': return Number.isInteger(m.v) && m.st && typeof m.st === 'object';
      case 'ans': return Number.isInteger(m.i) && Number.isInteger(m.c) && Number.isFinite(m.ms);
      case 'rdy': return Number.isInteger(m.i);
      case 'emo': return typeof m.e === 'string' && m.e.length <= 8;
      case 'chat': return typeof m.x === 'string' && m.x.trim().length > 0 && m.x.length <= 200;
      case 'sug': return typeof m.id === 'string' && m.id.length <= 64;
      case 'cmd': return ['next', 'prev', 'toggle', 'play'].includes(m.a) && (m.id == null || (typeof m.id === 'string' && m.id.length <= 64));
      case 'taste': return Array.isArray(m.ids) && m.ids.length <= 30 && m.ids.every((/** @type {any} */ x) => typeof x === 'string' && x.length <= 64);
      // karaoké : file de chant, votes, position du chanteur, et la mise en relation audio (WebRTC) entre deux joueurs
      case 'kq': return typeof m.id === 'string' && m.id.length <= 64;
      case 'kx': case 'kend': return typeof m.k === 'string' && m.k.length <= 40;
      case 'kv': return typeof m.k === 'string' && m.k.length <= 40 && Number.isInteger(m.s) && m.s >= 1 && m.s <= 5;
      case 'kpos': return typeof m.k === 'string' && m.k.length <= 40 && Number.isFinite(m.p) && Number.isFinite(m.at) && typeof m.run === 'boolean';
      case 'rtc': return typeof m.to === 'string' && m.to.length <= 64 && typeof m.k === 'string' && m.k.length <= 40 && rtcBody(m);
      case 'here': case 'bye': return true;
      default: return false;
    }
  }

  /** Offre/réponse SDP ou candidat ICE, de taille raisonnable. @param {any} m */
  function rtcBody(m) {
    if (m.d) return !m.c && (m.d.type === 'offer' || m.d.type === 'answer') && typeof m.d.sdp === 'string' && m.d.sdp.length <= 20000;
    if (m.c) return typeof m.c.candidate === 'string' && m.c.candidate.length <= 600 && (m.c.sdpMid == null || typeof m.c.sdpMid === 'string') && (m.c.sdpMLineIndex == null || Number.isInteger(m.c.sdpMLineIndex));
    return m.bye === true;
  }

  const EMOJIS = ['🔥', '😂', '😱', '👏', '💀', '🎯'];

  /** Position attendue d'une Jam (secondes) à l'instant hostT, d'après le dernier état du DJ. */
  function jamPos(j, hostT) {
    if (!j || !j.id) return 0;
    const p = Number(j.pos) || 0;
    return j.paused ? p : p + Math.max(0, hostT - (Number(j.at) || hostT)) / 1000;
  }
  /** Texte de chat : une ligne, sans balises, 200 caractères au plus. @param {any} x */
  function cleanChat(x) { return String(x || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200); }

  return { ALPHA, CODE_LEN, makeCode, codeKind, jamPos, cleanChat, normCode, electHost, dedupe, cleanName, ClockSync, points, Match, valid, EMOJIS };
});
