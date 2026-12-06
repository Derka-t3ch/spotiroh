// @ts-check
/* Spotiroh V4 — règles d'écoute validée et anti-abus (logique pure, testée dans tests/listen-guard.test.mjs).
 *
 * Une écoute « validée » (celle qui compte dans le Top, les disques et les stats) exige :
 *  - un temps RÉELLEMENT entendu (plages lues sans compter les retours en arrière, son non coupé) ≥ seuil ;
 *  - seuil = 30 s pour un son normal ; 50 à 75 % de la durée pour un son court (continu, sans palier) ;
 *  - pas de rafale (10 s minimum entre deux écoutes validées) ;
 *  - pas de boucle : 3 écoutes validées max du même son par heure glissante, 8 par 24 h ;
 *  - 300 écoutes validées max par 24 h et par auditeur.
 * Le serveur (supabase/v4_migration.sql) applique les mêmes règles avec l'heure du serveur.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else /** @type {any} */ (root).SpotirohListenGuard = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const RULES = Object.freeze({
    minGapMs: 10_000,
    perTrackHour: 3,
    perTrackDay: 8,
    perDay: 300,
    quickSkipSec: 15,
    completeRatio: 0.9,
  });

  /**
   * Secondes d'écoute effective exigées pour valider une écoute.
   * Continu : 20 s → 15 s (75 %), 30 s → 20 s, 40 s → 20 s, 60 s+ → 30 s.
   * @param {number | null | undefined} durationSec
   */
  function threshold(durationSec) {
    const d = Number(durationSec) > 0 ? Number(durationSec) : 180;
    return Math.min(30, Math.max(0.5 * d, Math.min(0.75 * d, 20)));
  }

  /**
   * Somme des plages réellement lues (TimeRanges ou tableau [début, fin]).
   * @param {{length:number,start(i:number):number,end(i:number):number} | Array<[number, number]> | null | undefined} ranges
   */
  function playedSeconds(ranges) {
    if (!ranges) return 0;
    let total = 0;
    if (Array.isArray(ranges)) { for (const [a, b] of ranges) total += Math.max(0, b - a); return total; }
    for (let i = 0; i < ranges.length; i++) total += Math.max(0, ranges.end(i) - ranges.start(i));
    return total;
  }

  /** @typedef {'complete'|'partial'|'skip'|'quickskip'} Outcome */
  /** @typedef {{trackId:string, at:number}} CountedListen */

  /**
   * Une session d'écoute = un son chargé, de son lancement à son remplacement.
   */
  class ListenSession {
    /**
     * @param {string} trackId
     * @param {number | null | undefined} durationSec
     * @param {number} now ms
     * @param {{offsetSec?: number, source?: string}} [opt]
     */
    constructor(trackId, durationSec, now, opt = {}) {
      this.trackId = trackId;
      this.duration = Number(durationSec) > 0 ? Number(durationSec) : 0;
      this.startedAt = now;
      this.offset = opt.offsetSec || 0;
      this.source = opt.source || 'player';
      /** temps « audible » (lecture en cours, son non coupé), en ms d'horloge */
      this.audibleMs = 0;
      /** secondes distinctes du morceau réellement lues */
      this.played = 0;
      this.maxPos = this.offset;
      /** @type {number | null} */
      this.lastTick = null;
      /** @type {false | 'pending' | 'counted' | 'filtered'} */
      this.counted = false;
      /** @type {string | null} */
      this.filterReason = null;
      this.ended = false;
      /** @type {string | null} id de session serveur (start_listen) */
      this.serverId = null;
    }

    /**
     * À appeler régulièrement (timeupdate, ~4 fois/s).
     * @param {number} now
     * @param {{playing:boolean, audible:boolean, position?:number, played?:number}} st
     */
    tick(now, st) {
      if (this.lastTick != null && st.playing && st.audible) {
        // un écart énorme (onglet gelé, veille) ne doit pas compter comme écouté
        this.audibleMs += Math.min(Math.max(0, now - this.lastTick), 1500);
      }
      this.lastTick = st.playing ? now : null;
      if (typeof st.played === 'number') this.played = Math.max(this.played, st.played);
      if (typeof st.position === 'number') this.maxPos = Math.max(this.maxPos, st.position);
    }

    /** secondes retenues : le plus prudent entre plages lues et temps audible */
    effectiveSec() {
      return Math.min(this.played, this.audibleMs / 1000 + 1);
    }

    qualifies() {
      return !this.counted && this.effectiveSec() >= threshold(this.duration);
    }

    /**
     * Ce que l'écoute dit des goûts quand elle se termine.
     * @param {'ended'|'skip'|'switch'} how fin naturelle, passage manuel, ou autre son lancé
     * @returns {Outcome}
     */
    outcome(how) {
      const eff = this.effectiveSec();
      const d = this.duration || 180;
      if (how === 'ended' || this.maxPos >= d * RULES.completeRatio || eff >= d * RULES.completeRatio) return 'complete';
      if (eff < Math.min(RULES.quickSkipSec, d * 0.25)) return 'quickskip';
      if (eff < d * 0.5) return 'skip';
      return 'partial';
    }
  }

  /**
   * Décide si une écoute qui atteint le seuil peut être comptée (anti-rafale, anti-boucle).
   * @param {CountedListen[]} log écoutes déjà validées (les plus anciennes peuvent être ignorées après 24 h)
   * @param {string} trackId
   * @param {number} now
   * @param {Partial<typeof RULES>} [rules]
   * @returns {{ok: true} | {ok: false, reason: 'burst'|'loop-hour'|'loop-day'|'daily-cap'}}
   */
  function evaluate(log, trackId, now, rules) {
    const R = { ...RULES, ...(rules || {}) };
    const day = now - 864e5, hour = now - 36e5;
    let lastAny = -Infinity, sameHour = 0, sameDay = 0, allDay = 0;
    for (const l of log) {
      if (l.at <= day || l.at > now + 60_000) continue;
      allDay++;
      if (l.at > lastAny) lastAny = l.at;
      if (l.trackId === trackId) { sameDay++; if (l.at > hour) sameHour++; }
    }
    if (now - lastAny < R.minGapMs) return { ok: false, reason: 'burst' };
    if (sameHour >= R.perTrackHour) return { ok: false, reason: 'loop-hour' };
    if (sameDay >= R.perTrackDay) return { ok: false, reason: 'loop-day' };
    if (allDay >= R.perDay) return { ok: false, reason: 'daily-cap' };
    return { ok: true };
  }

  /** garde le journal sur 24 h (et 500 entrées max) */
  /** @param {CountedListen[]} log @param {number} now */
  function prune(log, now) {
    const day = now - 864e5;
    const out = log.filter(l => l.at > day);
    return out.length > 500 ? out.slice(out.length - 500) : out;
  }

  const REASON_TEXT = {
    'burst': 'écoutes trop rapprochées',
    'loop-hour': 'même son écouté en boucle (3 par heure max)',
    'loop-day': 'même son trop souvent aujourd\'hui (8 par jour max)',
    'daily-cap': 'limite quotidienne atteinte',
    'too-short': 'pas assez écouté',
    'rate': 'trop de lancements en peu de temps',
  };

  return { RULES, threshold, playedSeconds, ListenSession, evaluate, prune, REASON_TEXT };
});
