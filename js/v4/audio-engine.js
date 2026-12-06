// @ts-check
/* Spotiroh V4 — moteur audio.
 *
 * Mode « webaudio » (ordinateur, Android) :
 *   platine A ─ source ─ normalisation ─ fondu ─┐
 *   platine B ─ source ─ normalisation ─ fondu ─┴─ duck (radio) ─ volume ─ limiteur ─ sortie
 *                 └─ pondération K ─ mesure de loudness (LUFS) par platine
 *   • tous les fondus sont planifiés sur le thread audio (aucun palier, aucun clic, même onglet en arrière-plan) ;
 *   • crossfade à puissance constante (le volume perçu ne creuse pas) ;
 *   • gapless : le son suivant est préchargé sur l'autre platine et démarre à l'échantillon près ou presque ;
 *   • normalisation : gain par son vers une cible LUFS, limiteur de sécurité ;
 *   • silences de fin détectés et sautés quand on enchaîne.
 * Mode « direct » (iPhone/iPad) : Safari bloque le volume des <audio> et coupe Web Audio écran verrouillé,
 *   donc une seule platine, sans fondu : la lecture reste fiable écran éteint.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else /** @type {any} */ (root).SpotirohAudioEngine = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /** @typedef {{id:string, src:string, duration?:number|null, lufs?:number|null}} EngineTrack */
  /** @typedef {{crossfade:number, gapless:boolean} | null} Transition */
  /**
   * @typedef {Object} EngineCallbacks
   * @property {(cur:number, dur:number) => void} [onTime]
   * @property {(playing:boolean) => void} [onState]
   * @property {(buffering:boolean) => void} [onBuffering]
   * @property {(track:EngineTrack) => void} [onEnded] fin naturelle sans enchaînement automatique
   * @property {(track:EngineTrack, err:any) => void} [onError]
   * @property {() => (EngineTrack|null)} [peekNext] le son qui suivrait (sans avancer la file)
   * @property {(track:EngineTrack, kind:'crossfade'|'gapless'|'trim') => void} [onAdvance] l'enchaînement automatique vient de démarrer
   * @property {() => Transition} [transition] réglages d'enchaînement pour le contexte actuel
   * @property {(trackId:string, lufs:number, seconds:number) => void} [onLoudness]
   * @property {() => void} [onBlocked] le navigateur refuse de lancer le son sans geste
   */

  const isIOS = typeof navigator !== 'undefined' && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.min(b, Math.max(a, v));
  const dbToGain = (/** @type {number} */ db) => Math.pow(10, db / 20);
  /** loi de volume perceptive : 50 % du curseur ≈ -12 dB */
  const volCurve = (/** @type {number} */ v) => Math.pow(clamp(v, 0, 1), 2);

  /** courbes à puissance constante */
  function eqPowerCurves(n = 128) {
    const out = new Float32Array(n), inn = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1); out[i] = Math.cos(x * Math.PI / 2); inn[i] = Math.sin(x * Math.PI / 2); }
    out[n - 1] = 0; inn[n - 1] = 1;
    return { out, inn };
  }

  /**
   * Loudness intégrée (BS.1770 simplifiée) à partir de blocs de 400 ms déjà en LUFS.
   * @param {number[]} blocks
   */
  function gatedLoudness(blocks) {
    const abs = blocks.filter(l => l > -70);
    if (!abs.length) return null;
    const meanE = (/** @type {number[]} */ ls) => ls.reduce((a, l) => a + Math.pow(10, (l + 0.691) / 10), 0) / ls.length;
    const rel = -0.691 + 10 * Math.log10(meanE(abs)) - 10;
    const gated = abs.filter(l => l > rel);
    if (!gated.length) return null;
    return -0.691 + 10 * Math.log10(meanE(gated));
  }

  class Deck {
    /** @param {AudioEngine} eng @param {string} name */
    constructor(eng, name) {
      this.eng = eng;
      this.name = name;
      this.el = new Audio();
      this.el.preload = 'auto';
      this.el.crossOrigin = 'anonymous';
      /** @type {EngineTrack | null} */
      this.track = null;
      this.tok = 0;
      /** @type {any} */ this.source = null;
      /** @type {GainNode | null} */ this.norm = null;
      /** @type {GainNode | null} */ this.fade = null;
      /** @type {AnalyserNode | null} */ this.aL = null;
      /** @type {AnalyserNode | null} */ this.aR = null;
      /** blocs de loudness de 400 ms (LUFS) */
      /** @type {number[]} */ this.blocks = [];
      this.acc = { e: 0, n: 0 };
      /** @type {number | null} */ this.silentSince = null;
      this.adaptive = false;
      this.adapted = false;
      this.gainDb = 0;
    }

    /** branche la platine dans le graphe (une seule fois) */
    wire() {
      const ctx = this.eng.ctx; if (!ctx || this.source) return;
      this.source = ctx.createMediaElementSource(this.el);
      this.norm = ctx.createGain();
      this.fade = ctx.createGain();
      this.fade.gain.value = 0;
      this.norm.gain.value = dbToGain(this.gainDb);
      this.source.connect(this.norm).connect(this.fade).connect(/** @type {GainNode} */ (this.eng.bus));
      // mesure : pondération K (BS.1770) puis un analyseur par canal
      const hs = ctx.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 1681.97; hs.gain.value = 4;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 38.13; hp.Q.value = 0.5;
      const split = ctx.createChannelSplitter(2);
      this.aL = ctx.createAnalyser(); this.aR = ctx.createAnalyser();
      this.aL.fftSize = this.aR.fftSize = 4096;
      this.source.connect(hs).connect(hp).connect(split);
      split.connect(this.aL, 0); split.connect(this.aR, 1);
    }

    /** @param {EngineTrack} t */
    set(t) {
      this.flushLoudness();
      this.track = t; this.tok++;
      this.blocks = []; this.acc = { e: 0, n: 0 }; this.silentSince = null; this.adapted = false;
      this.el.src = t.src; // déclenche le chargement
    }

    unload() {
      this.flushLoudness();
      this.track = null; this.tok++;
      try { this.el.pause(); } catch (e) { /* rien */ }
      this.el.removeAttribute('src');
      try { this.el.load(); } catch (e) { /* rien */ }
      if (this.fade && this.eng.ctx) { this.fade.gain.cancelScheduledValues(0); this.fade.gain.value = 0; }
      this.blocks = [];
    }

    /** transmet la loudness mesurée si assez de son a été écouté */
    flushLoudness() {
      if (!this.track || this.blocks.length < 40) return; // 16 s minimum
      const l = gatedLoudness(this.blocks);
      if (l != null && this.eng.cb.onLoudness) this.eng.cb.onLoudness(this.track.id, Math.round(l * 10) / 10, this.blocks.length * 0.4);
    }

    get ready() { return !!this.track && this.el.readyState >= 3; }
  }

  class AudioEngine {
    /** @param {EngineCallbacks} cb @param {{forceDirect?:boolean}} [opt] */
    constructor(cb, opt = {}) {
      this.cb = cb;
      const AC = typeof window !== 'undefined' ? (window.AudioContext || /** @type {any} */ (window).webkitAudioContext) : null;
      /** @type {'webaudio'|'direct'} */
      this.mode = AC && !opt.forceDirect && !isIOS ? 'webaudio' : 'direct';
      /** @type {AudioContext | null} */ this.ctx = null;
      /** @type {GainNode | null} */ this.bus = null;
      /** @type {GainNode | null} */ this.master = null;
      /** @type {AnalyserNode | null} */ this.viz = null;
      this.settings = { crossfade: 0, gapless: true, normalize: true, targetLufs: -14, trimSilence: true, skipFade: true };
      this.vol = 1; this.muted = false;
      this.A = new Deck(this, 'A');
      this.B = new Deck(this, 'B');
      this.active = this.A;
      this.idle = this.B;
      this.want = false;          // l'utilisateur veut que ça joue
      /** @type {any} */ this.xf = null;     // enchaînement en cours
      /** @type {any} */ this.pauseT = 0;
      /** @type {any} */ this.gapT = 0;
      /** @type {any} */ this.meterT = 0;
      /** @type {any} */ this.waitT = 0;
      this.seeking = false;
      /** @type {number | null} */ this.seekTo = null;
      this.preFor = '';           // id du son préchargé sur la platine libre
      this.curves = eqPowerCurves();
      this.selfPause = false;
      /** sons dont le préchargement a échoué (pas de nouvel essai en boucle) */
      this.failed = new Set();
      for (const d of [this.A, this.B]) this.bindDeck(d);
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
    }

    /* ---------- graphe ---------- */
    ensureGraph() {
      if (this.mode !== 'webaudio' || this.ctx) return;
      try {
        const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
        const ctx = new AC({ latencyHint: 'playback' });
        this.ctx = ctx;
        this.bus = ctx.createGain();
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : volCurve(this.vol);
        const lim = ctx.createDynamicsCompressor();
        lim.threshold.value = -1.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.003; lim.release.value = 0.12;
        this.viz = ctx.createAnalyser(); this.viz.fftSize = 256; this.viz.smoothingTimeConstant = 0.78;
        this.bus.connect(this.master).connect(lim).connect(ctx.destination);
        this.master.connect(this.viz);
        this.A.wire(); this.B.wire();
        this.A.el.volume = this.B.el.volume = 1;
        ctx.addEventListener('statechange', () => { if (ctx.state !== 'running' && this.want && !document.hidden) this.wake(); });
      } catch (e) {
        // pas de Web Audio utilisable : on reste en lecture directe
        this.mode = 'direct'; this.ctx = null;
      }
    }
    wake() { if (this.ctx && this.ctx.state !== 'running' && this.want) this.ctx.resume().catch(() => {}); }

    /**
     * rampe douce sur un AudioParam
     * @param {AudioParam} p @param {number} to @param {number} sec
     */
    ramp(p, to, sec) {
      const ctx = /** @type {AudioContext} */ (this.ctx), t = ctx.currentTime;
      if (typeof p.cancelAndHoldAtTime === 'function') { try { p.cancelAndHoldAtTime(t); } catch (e) { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); } }
      else { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); }
      if (sec <= 0) p.setValueAtTime(to, t);
      else p.linearRampToValueAtTime(to, t + sec);
    }

    /* ---------- événements des platines ---------- */
    /** @param {Deck} d */
    bindDeck(d) {
      const el = d.el, isAct = () => d === this.active;
      el.addEventListener('timeupdate', () => {
        if (!isAct()) return;
        if (this.seekTo == null) this.cb.onTime && this.cb.onTime(el.currentTime, this.duration);
        this.autoCheck();
      });
      el.addEventListener('durationchange', () => { if (isAct()) this.cb.onTime && this.cb.onTime(el.currentTime, this.duration); });
      el.addEventListener('play', () => { if (isAct()) { this.startMeter(); this.cb.onState && this.cb.onState(this.want); } });
      el.addEventListener('playing', () => { if (isAct()) { clearTimeout(this.waitT); this.cb.onBuffering && this.cb.onBuffering(false); } });
      el.addEventListener('pause', () => {
        if (!isAct() || this.selfPause || this.xf) return;
        // pause imposée par le système (casque débranché, appel…)
        if (this.want && !el.ended) { this.want = false; this.cb.onState && this.cb.onState(false); }
      });
      el.addEventListener('waiting', () => {
        if (!isAct() || !this.want) return;
        this.cb.onBuffering && this.cb.onBuffering(true);
        clearTimeout(this.waitT);
        const tok = d.tok;
        // réseau coincé : on relance le chargement au même endroit
        this.waitT = setTimeout(() => {
          if (d.tok !== tok || !this.want || !isAct() || el.readyState >= 3) return;
          if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
          const at = el.currentTime;
          el.load();
          el.addEventListener('loadedmetadata', () => { if (d.tok === tok) { try { el.currentTime = at; } catch (e) { /* rien */ } el.play().catch(() => {}); } }, { once: true });
        }, 9000);
      });
      el.addEventListener('ended', () => {
        if (!isAct()) return;
        if (this.xf) return;
        const t = d.track; if (!t) return;
        this.cb.onEnded && this.cb.onEnded(t);
      });
      el.addEventListener('error', () => {
        if (!d.track) return;
        if (!isAct()) { if (this.preFor === d.track.id) { this.failed.add(d.track.id); this.preFor = ''; d.unload(); } return; }
        this.cb.onError && this.cb.onError(d.track, el.error);
      });
    }

    /* ---------- état ---------- */
    get paused() { return !this.want; }
    // pendant un seek en fondu, la position visée fait foi (deux appuis rapides sur → = +10 s)
    get currentTime() { return this.seekTo != null ? this.seekTo : (this.active.el.currentTime || 0); }
    get duration() {
      const d = this.active.el.duration;
      return isFinite(d) && d > 0 ? d : (this.active.track && this.active.track.duration) || 0;
    }
    get track() { return this.active.track; }
    get played() { return this.active.el.played; }
    get advanced() { return this.mode === 'webaudio'; }

    /* ---------- volume ---------- */
    /** @param {number} v 0..1 */
    setVolume(v) {
      this.vol = clamp(v, 0, 1);
      this.applyVolume();
    }
    /** @param {boolean} m */
    setMuted(m) { this.muted = m; this.applyVolume(); }
    applyVolume() {
      const g = this.muted ? 0 : volCurve(this.vol);
      if (this.ctx && this.master) this.ramp(this.master.gain, g, 0.06);
      else for (const d of [this.A, this.B]) { d.el.muted = this.muted; if (!isIOS) d.el.volume = g; }
    }
    /** baisse le son pendant une annonce radio @param {boolean} on */
    duck(on) {
      if (this.ctx && this.bus) this.ramp(this.bus.gain, on ? 0.22 : 1, 0.45);
      else if (!isIOS) this.active.el.volume = (this.muted ? 0 : volCurve(this.vol)) * (on ? 0.22 : 1);
    }

    /** @param {Partial<typeof this.settings>} s */
    configure(s) { Object.assign(this.settings, s); if (this.active.track) this.applyNorm(this.active, 0.8); }

    /* ---------- normalisation ---------- */
    /** @param {EngineTrack | null} t */
    normDb(t) {
      if (!this.settings.normalize || !t || t.lufs == null || !isFinite(t.lufs)) return 0;
      return clamp(this.settings.targetLufs - t.lufs, -12, 6);
    }
    /** @param {Deck} d @param {number} sec */
    applyNorm(d, sec) {
      d.gainDb = this.normDb(d.track);
      d.adaptive = this.settings.normalize && !!d.track && (d.track.lufs == null);
      if (d.norm && this.ctx) this.ramp(d.norm.gain, dbToGain(d.gainDb), sec);
    }

    /* ---------- mesure (loudness + silences) ---------- */
    startMeter() {
      if (!this.ctx || this.meterT) return;
      const buf = new Float32Array(4096);
      const ms = (/** @type {AnalyserNode} */ a) => { a.getFloatTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return s / buf.length; };
      this.meterT = setInterval(() => {
        let any = false;
        for (const d of [this.A, this.B]) {
          if (!d.track || d.el.paused || !d.aL || !d.aR) continue;
          any = true;
          const e = ms(d.aL) + ms(d.aR);
          const l = e > 0 ? -0.691 + 10 * Math.log10(e) : -120;
          const now = performance.now();
          if (l < -52) { if (d.silentSince == null) d.silentSince = now; } else d.silentSince = null;
          d.acc.e += e; d.acc.n++;
          if (d.acc.n >= 4) {
            const be = d.acc.e / d.acc.n; d.acc = { e: 0, n: 0 };
            if (be > 0) d.blocks.push(-0.691 + 10 * Math.log10(be));
            if (d.blocks.length > 1500) d.blocks.splice(0, d.blocks.length - 1500);
            // son jamais mesuré : après ~6 s on corrige doucement (±4 dB max)
            if (d.adaptive && !d.adapted && d.blocks.length >= 15 && d === this.active && d.norm) {
              const est = gatedLoudness(d.blocks);
              if (est != null) { d.adapted = true; d.gainDb = clamp(this.settings.targetLufs - est, -4, 4); this.ramp(d.norm.gain, dbToGain(d.gainDb), 4); }
            }
          }
        }
        if (!any) { clearInterval(this.meterT); this.meterT = 0; }
      }, 100);
    }

    /* ---------- lecture ---------- */
    /**
     * Charge et (par défaut) lance un son.
     * @param {EngineTrack} t
     * @param {{autoplay?:boolean, offset?:number, fade?:'cut'|'smooth'}} [o]
     */
    load(t, o = {}) {
      const autoplay = o.autoplay !== false, offset = Math.max(0, o.offset || 0);
      this.abortTransition();
      clearTimeout(this.pauseT); clearTimeout(this.waitT);
      this.seekTo = null; this.seeking = false;
      const old = this.active;
      let target;
      if (this.preFor === t.id && this.idle.track && this.idle.track.id === t.id) target = this.idle;
      else if (!old.track || this.mode === 'direct') target = old;
      else target = this.idle;
      this.preFor = '';
      if (target !== old && old.track) this.retire(old, autoplay && this.want && this.settings.skipFade ? 0.35 : 0.12);
      if (!(target.track && target.track.id === t.id && target.el.src && target !== old)) target.set(t);
      else { target.track = t; }
      this.active = target; this.idle = target === this.A ? this.B : this.A;
      if (this.idle.track && this.idle !== old) this.idle.unload();
      this.applyNorm(target, 0);
      const tok = target.tok;
      if (offset > 0.5) {
        const seekTo = () => { if (target.tok !== tok) return; try { target.el.currentTime = Math.min(offset, (target.el.duration || offset + 2) - 1); } catch (e) { /* rien */ } };
        if (target.el.readyState >= 1) seekTo(); else target.el.addEventListener('loadedmetadata', seekTo, { once: true });
      } else if (target.el.currentTime > 0.05) { try { target.el.currentTime = 0; } catch (e) { /* rien */ } }
      this.cb.onTime && this.cb.onTime(offset, t.duration || 0);
      if (autoplay) this.play(0.05);
      else { this.want = false; if (target.fade && this.ctx) this.ramp(target.fade.gain, 0, 0); this.cb.onState && this.cb.onState(false); }
    }

    /** fait sortir une platine en douceur puis la vide @param {Deck} d @param {number} sec */
    retire(d, sec) {
      const tok = d.tok;
      if (this.ctx && d.fade && !d.el.paused) {
        this.ramp(d.fade.gain, 0, sec);
        setTimeout(() => { if (d.tok === tok && d !== this.active) d.unload(); }, sec * 1000 + 60);
      } else d.unload();
    }

    /** @param {number} [fadeIn] secondes */
    play(fadeIn = 0.18) {
      const d = this.active; if (!d.track) return Promise.resolve();
      clearTimeout(this.pauseT);
      this.want = true;
      this.ensureGraph();
      if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      this.cb.onState && this.cb.onState(true);
      const startFade = () => { if (this.ctx && d.fade && d === this.active && this.want) this.ramp(d.fade.gain, 1, fadeIn); };
      if (this.ctx && d.fade) {
        if (d.el.paused) this.ramp(d.fade.gain, 0, 0);
        else startFade(); // pause demandée mais pas encore effective : on remonte simplement
      }
      this.selfPause = false;
      const p = d.el.play();
      return Promise.resolve(p).then(startFade).catch(err => {
        if (d !== this.active) return;
        if (err && err.name === 'NotAllowedError') { this.want = false; this.cb.onState && this.cb.onState(false); this.cb.onBlocked && this.cb.onBlocked(); }
        else if (err && err.name !== 'AbortError') { this.want = false; this.cb.onState && this.cb.onState(false); }
      });
    }

    pause() {
      const d = this.active;
      this.want = false;
      this.cb.onState && this.cb.onState(false);
      if (this.xf) this.finishTransition();
      clearTimeout(this.gapT);
      if (this.ctx && d.fade && !d.el.paused) {
        this.ramp(d.fade.gain, 0, 0.12);
        clearTimeout(this.pauseT);
        this.pauseT = setTimeout(() => { if (!this.want) { this.selfPause = true; d.el.pause(); this.selfPause = false; } }, 140);
      } else { this.selfPause = true; d.el.pause(); this.selfPause = false; }
    }

    toggle() { return this.want ? this.pause() : this.play(); }

    stop() { this.pause(); }

    /** @param {number} t secondes */
    seek(t) {
      const d = this.active; if (!d.track) return;
      const dur = this.duration;
      t = clamp(t, 0, dur ? dur - 0.25 : t);
      if (this.xf) this.finishTransition();
      clearTimeout(this.gapT);
      if (!this.ctx || !d.fade || d.el.paused) { try { d.el.currentTime = t; } catch (e) { /* rien */ } this.cb.onTime && this.cb.onTime(t, dur); return; }
      this.seekTo = t;
      this.cb.onTime && this.cb.onTime(t, dur);
      if (this.seeking) return;
      this.seeking = true;
      this.ramp(d.fade.gain, 0, 0.05);
      const tok = d.tok;
      setTimeout(() => {
        if (d.tok !== tok) { this.seeking = false; this.seekTo = null; return; }
        const go = /** @type {number} */ (this.seekTo);
        let done = false;
        const back = () => { if (done) return; done = true; this.seeking = false; if (d.tok === tok && this.want && d.fade) this.ramp(d.fade.gain, 1, 0.12); if (this.seekTo !== go && this.seekTo != null) this.seek(this.seekTo); else this.seekTo = null; };
        d.el.addEventListener('seeked', back, { once: true });
        setTimeout(back, 900);
        try { d.el.currentTime = go; } catch (e) { back(); }
      }, 55);
    }

    /* ---------- enchaînements automatiques ---------- */
    /** oublie le son préchargé (la file a changé) */
    invalidateNext() {
      if (this.xf) return;
      clearTimeout(this.gapT);
      if (this.preFor && this.idle.track) this.idle.unload();
      this.preFor = '';
    }

    autoCheck() {
      const d = this.active;
      if (!this.want || this.xf || !d.track || d.el.paused) return;
      const dur = this.duration, cur = d.el.currentTime;
      if (!dur) return;
      const rem = dur - cur;
      const tr = this.cb.transition ? this.cb.transition() : { crossfade: 0, gapless: true };
      if (!tr) return;
      // préchargement du suivant
      if (!this.preFor && (cur > 10 || rem < 45) && this.mode === 'webaudio') {
        const nx = this.cb.peekNext && this.cb.peekNext();
        if (nx && !this.failed.has(nx.id)) { this.preFor = nx.id; this.idle.set(nx); this.applyNorm(this.idle, 0); }
      }
      if (this.mode !== 'webaudio' || !this.preFor || !this.idle.track) return;
      const nxDur = this.idle.track.duration || 180;
      const xfSec = Math.min(tr.crossfade || 0, dur / 4, nxDur / 4, 12);
      const silent = this.settings.trimSilence && rem < 10 && d.silentSince != null && performance.now() - d.silentSince > 1200 && cur > dur * 0.6;
      if (silent && this.idle.ready && (xfSec > 0 || tr.gapless)) { this.startTransition(Math.min(Math.max(xfSec, 0.3), 1.5), 'trim'); return; }
      if (xfSec >= 0.5 && rem <= xfSec + 0.05) {
        if (this.idle.ready) this.startTransition(xfSec, 'crossfade');
        return;
      }
      if (tr.gapless && rem < 1.6 && !this.gapT) this.armGapless(d);
    }

    /** départ calé sur la fin réelle du son (minuteur précis plutôt que l'événement « ended », trop tardif) @param {Deck} d */
    armGapless(d) {
      const lead = 0.012;
      const rem = this.duration - d.el.currentTime;
      this.gapT = setTimeout(() => {
        this.gapT = 0;
        if (!this.want || this.xf || this.active !== d || d.el.paused) return;
        const r = this.duration - d.el.currentTime;
        if (r > 0.06) { this.armGapless(d); return; }
        if (this.idle.track && (this.idle.ready || this.idle.el.readyState >= 2)) this.startTransition(0.015, 'gapless');
      }, Math.max(0, (rem - lead) * 1000));
    }

    /** @param {number} sec @param {'crossfade'|'gapless'|'trim'} kind */
    startTransition(sec, kind) {
      const from = this.active, to = this.idle, ctx = this.ctx;
      if (!ctx || !from.fade || !to.fade || !to.track) return;
      clearTimeout(this.gapT); this.gapT = 0;
      const t0 = ctx.currentTime + 0.02;
      from.fade.gain.cancelScheduledValues(0); from.fade.gain.setValueAtTime(from.fade.gain.value, ctx.currentTime);
      to.fade.gain.cancelScheduledValues(0); to.fade.gain.setValueAtTime(0, ctx.currentTime);
      const fv = from.fade.gain.value;
      if (sec >= 0.1) {
        const out = this.curves.out.map(v => v * fv);
        from.fade.gain.setValueCurveAtTime(out, t0, sec);
        to.fade.gain.setValueCurveAtTime(this.curves.inn, t0, sec);
      } else {
        from.fade.gain.linearRampToValueAtTime(0, t0 + sec);
        to.fade.gain.linearRampToValueAtTime(1, t0 + sec);
      }
      to.el.play().catch(err => {
        if (this.active !== to || !to.track) return;
        this.abortTransition();
        if (!err || err.name !== 'AbortError') this.cb.onError && this.cb.onError(to.track, err);
      });
      this.active = to; this.idle = from; this.preFor = '';
      const tok = from.tok;
      this.xf = { from, to, tok, end: setTimeout(() => this.finishTransition(), sec * 1000 + 120) };
      this.cb.onAdvance && this.cb.onAdvance(/** @type {EngineTrack} */ (to.track), kind);
      this.cb.onTime && this.cb.onTime(to.el.currentTime, this.duration);
    }

    finishTransition() {
      const x = this.xf; if (!x) return;
      clearTimeout(x.end); this.xf = null;
      if (x.from.tok === x.tok) {
        if (this.ctx && x.from.fade) this.ramp(x.from.fade.gain, 0, 0.04);
        const f = x.from; setTimeout(() => { if (f !== this.active && f.tok === x.tok) f.unload(); }, 60);
      }
      if (this.ctx && x.to.fade && this.want) this.ramp(x.to.fade.gain, 1, 0.05);
    }

    abortTransition() {
      clearTimeout(this.gapT); this.gapT = 0;
      if (this.xf) this.finishTransition();
    }

    /** analyseur de spectre (mode Focus) */
    analyser() { this.ensureGraph(); return this.viz; }
  }

  return { AudioEngine, gatedLoudness, volCurve, eqPowerCurves, isIOS };
});
