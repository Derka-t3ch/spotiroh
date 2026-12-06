// @ts-check
/* Spotiroh V5 — karaoké : logique pure (file de chant à tour de rôle, votes, classement, ligne de paroles en cours,
   compensation du retard du micro). Le son (voix retirée) et le réseau sont branchés dans app.js.
   Testée dans tests/karaoke.test.mjs. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else /** @type {any} */ (root).SpotirohKaraoke = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /** @typedef {{k:string, pid:string, name:string, id:string}} Entry  une demande de chant : qui, quel son */
  /** @typedef {{k:string, pid:string, name:string, id:string, avg:number|null, n:number}} Perf  une prestation terminée */

  const MAX_EACH = 3;   // demandes en attente par joueur
  const MAX_QUEUE = 30; // taille de la file

  /**
   * Tour de rôle : un son par joueur et par tour, dans l'ordre où chacun est arrivé dans la file ;
   * l'ordre des demandes d'un même joueur est gardé. Le joueur qui vient de chanter passe en dernier.
   * @param {Entry[]} q @param {string|null} [last] celui qui vient de chanter
   * @returns {Entry[]}
   */
  function fairQueue(q, last) {
    /** @type {Map<string, Entry[]>} */
    const by = new Map();
    for (const e of q || []) { if (!by.has(e.pid)) by.set(e.pid, []); /** @type {Entry[]} */ (by.get(e.pid)).push(e); }
    let order = [...by.keys()];
    if (last && by.has(last) && order.length > 1) order = [...order.filter(p => p !== last), last];
    const out = [];
    for (let round = 0; out.length < (q || []).length; round++) {
      for (const p of order) { const l = /** @type {Entry[]} */ (by.get(p)); if (l[round]) out.push(l[round]); }
    }
    return out;
  }

  /**
   * Ajoute une demande (refusée si le son est déjà demandé par ce joueur, s'il a trop de demandes, ou si la file est pleine).
   * @param {Entry[]} q @param {Entry} e @param {string|null} [last]
   * @returns {{q:Entry[], err:string|null}}
   */
  function addEntry(q, e, last) {
    q = q || [];
    const mine = q.filter(x => x.pid === e.pid);
    if (mine.some(x => x.id === e.id)) return { q, err: 'dup' };
    if (mine.length >= MAX_EACH) return { q, err: 'max' };
    if (q.length >= MAX_QUEUE) return { q, err: 'full' };
    return { q: fairQueue([...q, e], last), err: null };
  }

  /** Retire une demande : son auteur ou l'hôte seulement. @param {Entry[]} q @param {string} k @param {string} by @param {boolean} isHost */
  function removeEntry(q, k, by, isHost) {
    const e = (q || []).find(x => x.k === k);
    if (!e || (e.pid !== by && !isHost)) return q || [];
    return q.filter(x => x.k !== k);
  }

  /** Votes d'une prestation (étoiles 1 à 5) → moyenne arrondie au dixième. @param {Record<string, number>} votes */
  function tally(votes) {
    const v = Object.values(votes || {}).filter(x => Number.isInteger(x) && x >= 1 && x <= 5);
    return { avg: v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null, n: v.length };
  }
  /** Points d'une prestation : 20 par étoile de moyenne, 100 au plus. @param {number|null} avg */
  const perfPoints = avg => avg == null ? 0 : Math.round(avg * 20);

  /**
   * Classement de la soirée : total des points, puis meilleure moyenne, puis nombre de prestations.
   * @param {Perf[]} perfs @param {{id:string, name:string}[]} [players]
   */
  function standings(perfs, players) {
    /** @type {Map<string, {id:string, name:string, pts:number, best:number, n:number}>} */
    const m = new Map();
    for (const p of players || []) m.set(p.id, { id: p.id, name: p.name, pts: 0, best: 0, n: 0 });
    for (const p of perfs || []) {
      const s = m.get(p.pid) || { id: p.pid, name: p.name, pts: 0, best: 0, n: 0 };
      s.pts += perfPoints(p.avg); s.best = Math.max(s.best, p.avg || 0); s.n++;
      m.set(p.pid, s);
    }
    return [...m.values()].sort((a, b) => b.pts - a.pts || b.best - a.best || b.n - a.n || (a.id < b.id ? -1 : 1));
  }

  /** A-t-on tous les votes attendus ? (tout le monde sauf le chanteur) @param {Record<string, number>} votes @param {string[]} ids @param {string} singer */
  function allVoted(votes, ids, singer) {
    const need = ids.filter(id => id !== singer);
    return need.length > 0 && need.every(id => votes && votes[id]);
  }

  /**
   * Ligne de paroles en cours à l'instant t (secondes), lignes triées par temps. -1 avant la première.
   * @param {{t:number|null}[]} lines @param {number} t
   */
  function lineAt(lines, t) {
    let lo = 0, hi = (lines || []).length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, lt = lines[mid].t;
      if (lt != null && lt <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans;
  }
  /**
   * Avancement (0 à 1) dans la ligne i pour colorer les mots au fil du chant.
   * La ligne dure jusqu'à la suivante, 6 s au plus.
   * @param {{t:number|null}[]} lines @param {number} i @param {number} t
   */
  function lineProgress(lines, i, t) {
    const l = lines[i]; if (!l || l.t == null) return 0;
    const nx = lines[i + 1], end = nx && nx.t != null ? Math.min(nx.t, l.t + 6) : l.t + 4;
    return Math.max(0, Math.min(1, (t - l.t) / Math.max(0.5, end - l.t - 0.15)));
  }
  /**
   * Décompte avant la reprise du chant : secondes restantes si la prochaine ligne arrive dans moins de 4 s
   * après une pause d'au moins 6 s (ou au début), sinon null.
   * @param {{t:number|null}[]} lines @param {number} t
   */
  function countIn(lines, t) {
    const i = lineAt(lines, t), nx = lines[i + 1];
    if (!nx || nx.t == null) return null;
    const prevT = i >= 0 ? lines[i].t || 0 : 0;
    const gap = nx.t - (i >= 0 ? prevT : 0);
    const left = nx.t - t;
    if (left <= 0 || left > 4 || (i >= 0 && gap < 6)) return null;
    return Math.ceil(left);
  }

  /**
   * Retard à appliquer à l'instrumental envoyé aux autres pour qu'il reste calé sur la voix du chanteur :
   * le chanteur entend la musique après la latence de sortie, et sa voix arrive après celle du micro.
   * @param {number} outLat secondes @param {number} baseLat secondes @param {number} [micLat] secondes
   */
  function streamDelay(outLat, baseLat, micLat = 0.03) {
    const d = (Number(outLat) || 0) + (Number(baseLat) || 0) + (Number(micLat) || 0);
    return Math.max(0, Math.min(0.5, Math.round(d * 1000) / 1000));
  }

  /**
   * Position du chanteur vue d'un auditeur : dernière position reçue + temps écoulé (heure de l'hôte),
   * moins le retard du son qui arrive par le réseau.
   * @param {{p:number, at:number, run:boolean}|null} pos @param {number} hostT ms @param {number} [lag] secondes
   */
  function singerPos(pos, hostT, lag = 0.25) {
    if (!pos) return 0;
    return Math.max(0, pos.run ? pos.p + Math.max(0, hostT - pos.at) / 1000 - lag : pos.p);
  }

  /** Clé courte et unique d'une demande. @param {() => number} [rand] */
  const entryKey = (rand = Math.random) => 'k' + Math.floor(rand() * 2176782336).toString(36).padStart(6, '0');

  return { MAX_EACH, MAX_QUEUE, fairQueue, addEntry, removeEntry, tally, perfPoints, standings, allVoted, lineAt, lineProgress, countIn, streamDelay, singerPos, entryKey };
});
