// @ts-check
/* Spotiroh V5 — jeux de salon (logique pure) : Complète les paroles, Pochette floue, Plus ou moins, Qui écoute ça ?
   + transformation d'une transcription (segments horodatés) en paroles synchronisées .lrc.
   Testée dans tests/party.test.mjs. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else /** @type {any} */ (root).SpotirohParty = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /** @param {any} s */
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  /** @template T @param {T[]} a @param {() => number} rand @returns {T[]} */
  function shuffle(a, rand) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  /** @param {any} t */
  const pub = t => ({ id: t.id, title: t.title, artist: t.artist || '' });

  /* ---------------- Complète les paroles ---------------- */
  /**
   * items : [{ track:{id,title,artist}, lines:[{t:number|null, text:string}] }] (paroles synchronisées)
   * Une manche : l'extrait s'arrête juste avant une ligne ; il faut choisir la suite parmi 4.
   */
  function lyricRounds(items, n, rand = Math.random) {
    /** @type {{item:any, i:number, prev:string, text:string, start:number, stop:number}[]} */
    const cands = [];
    /** @type {Map<string, string>} */
    const pool = new Map(); // texte normalisé → texte (pour les leurres)
    for (const it of items || []) {
      const L = (it.lines || []).filter((/** @type {any} */ l) => l && Number.isFinite(l.t) && String(l.text || '').trim());
      L.forEach((/** @type {any} */ l) => { const k = norm(l.text); if (k.length >= 8 && !pool.has(k)) pool.set(k, l.text.trim()); });
      for (let i = 1; i < L.length; i++) {
        const text = L[i].text.trim(), prev = L[i - 1].text.trim();
        if (norm(text).length < 10 || norm(text) === norm(prev)) continue;
        const stop = L[i].t - 0.12;
        let start = Math.max(0, L[Math.max(0, i - 2)].t - 0.4);
        if (stop - start > 16) start = stop - 16;
        if (stop - start < 3) start = Math.max(0, stop - 6);
        if (stop - start < 2.5) continue;
        cands.push({ item: it, i, prev, text, start: Math.round(start * 100) / 100, stop: Math.round(stop * 100) / 100 });
      }
    }
    if (pool.size < 4) return [];
    // une ligne par son d'abord, puis on repasse si on veut plus de manches
    const bySong = new Map();
    shuffle(cands, rand).forEach(c => { const k = c.item.track.id; if (!bySong.has(k)) bySong.set(k, []); bySong.get(k).push(c); });
    const picked = [];
    while (picked.length < n && [...bySong.values()].some(l => l.length)) {
      for (const l of shuffle([...bySong.values()], rand)) { if (l.length && picked.length < n) picked.push(l.shift()); }
    }
    return picked.map((c, k) => {
      const key = norm(c.text);
      const decoys = shuffle([...pool.entries()].filter(([kk]) => kk !== key && kk !== norm(c.prev) && !kk.includes(key) && !key.includes(kk)), rand).slice(0, 3).map(([, v]) => v);
      const rid = 'L' + k;
      const choices = shuffle([{ id: rid, title: c.text, artist: '' }, ...decoys.map((d, j) => ({ id: rid + 'x' + j, title: d, artist: '' }))], rand);
      return { kind: 'lyrics', track: { id: rid, title: c.text, artist: c.item.track.title }, song: pub(c.item.track), prompt: c.prev, audio: { id: c.item.track.id, start: c.start, stop: c.stop }, choices };
    }).filter(r => r.choices.length >= 2);
  }

  /* ---------------- Pochette floue ---------------- */
  /** tracks : [{id,title,artist,cover}] — la pochette se dévoile, il faut trouver le son. */
  function coverRounds(tracks, n, rand = Math.random) {
    const all = [...new Map((tracks || []).filter(t => t && t.title).map(t => [t.id, t])).values()];
    // une pochette partagée par plusieurs sons (album) ne sert qu'une fois, et jamais comme leurre de ce même son
    const withCover = [...new Map(shuffle(all.filter(t => t.cover), rand).map(t => [t.cover, t])).values()];
    if (all.length < 4 || !withCover.length) return [];
    return shuffle(withCover, rand).slice(0, n).map(t => {
      const others = shuffle(all.filter(x => x.id !== t.id && norm(x.title) !== norm(t.title) && x.cover !== t.cover), rand);
      const seen = new Set([norm(t.title)]), dec = [];
      for (const o of others) { if (dec.length >= 3) break; if (!seen.has(norm(o.title))) { seen.add(norm(o.title)); dec.push(o); } }
      return { kind: 'cover', track: pub(t), cover: t.cover, choices: shuffle([pub(t), ...dec.map(pub)], rand) };
    });
  }

  /* ---------------- Plus ou moins ---------------- */
  /** tracks : [{id,title,artist,plays}] — lequel des deux a le plus d'écoutes ? */
  function moreRounds(tracks, n, rand = Math.random) {
    const list = (tracks || []).filter(t => t && Number.isFinite(Number(t.plays)));
    if (list.length < 2) return [];
    const used = new Map(), out = [], seenPairs = new Set();
    for (let tries = 0; out.length < n && tries < n * 40; tries++) {
      const s = shuffle(list, rand).sort((a, b) => (used.get(a.id) || 0) - (used.get(b.id) || 0));
      const a = s[0], b = s.slice(1).find(x => Number(x.plays) !== Number(a.plays) && !seenPairs.has([a.id, x.id].sort().join('|')));
      if (!b) { used.set(a.id, (used.get(a.id) || 0) + 1); continue; }
      seenPairs.add([a.id, b.id].sort().join('|'));
      used.set(a.id, (used.get(a.id) || 0) + 1); used.set(b.id, (used.get(b.id) || 0) + 1);
      const win = Number(a.plays) > Number(b.plays) ? a : b;
      const pair = shuffle([a, b], rand);
      out.push({ kind: 'more', track: pub(win), choices: pair.map(x => ({ ...pub(x), plays: Number(x.plays) })) });
    }
    return out;
  }

  /* ---------------- Qui écoute ça ? ---------------- */
  /**
   * tastes : { joueur: [ids de sons, du plus écouté au moins écouté] } (seulement ceux qui ont accepté)
   * players : [{id, name}] ; byId(id) → {id,title,artist,chorus?}
   * Le son d'un joueur passe : les autres devinent à qui il appartient. Le joueur concerné ne répond pas.
   */
  function whoRounds(tastes, players, n, byId, rand = Math.random) {
    const sharers = players.filter(p => (tastes[p.id] || []).some(id => byId(id)));
    if (sharers.length < 2) return [];
    const usedTracks = new Set(), out = [];
    const order = [];
    while (order.length < n) order.push(...shuffle(sharers, rand));
    for (const owner of order.slice(0, n)) {
      const mine = (tastes[owner.id] || []).filter(id => byId(id) && !usedTracks.has(id));
      // de préférence un son que les autres n'ont pas dans leurs favoris (plus facile à attribuer)
      const others = new Set(sharers.filter(p => p.id !== owner.id).flatMap(p => (tastes[p.id] || []).slice(0, 15)));
      const pick = mine.slice(0, 15).find(id => !others.has(id)) || mine[0];
      if (!pick) continue;
      usedTracks.add(pick);
      const t = byId(pick);
      const opts = [owner, ...shuffle(players.filter(p => p.id !== owner.id), rand).slice(0, 3)];
      const start = Number.isFinite(t.chorus) ? Math.max(0, t.chorus) : Math.min(30, Math.max(0, (t.duration || 60) * 0.25));
      out.push({ kind: 'who', track: { id: owner.id, title: owner.name, artist: '' }, song: pub(t), audio: { id: t.id, start: Math.round(start * 10) / 10 }, skip: [owner.id], choices: shuffle(opts, rand).map(p => ({ id: p.id, title: p.name, artist: '' })) });
    }
    return out;
  }

  /** Les sons qu'un joueur partage pour « Qui écoute ça ? » : écoutes réelles d'abord, puis ses likes. */
  function myTop(hist, likes, limit = 20) {
    const c = new Map();
    (hist || []).forEach((/** @type {any} */ h) => { if (h && h.id && (h.o === 'complete' || h.o === 'partial' || h.c)) c.set(h.id, (c.get(h.id) || 0) + (h.o === 'complete' ? 2 : 1)); });
    (likes || []).forEach((/** @type {string} */ id) => c.set(id, (c.get(id) || 0) + 1.5));
    return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => id);
  }

  /* ---------------- Transcription → paroles synchronisées ---------------- */
  const HALLU = /sous-titr|amara\.org|merci d'avoir regard|abonnez-vous|n'oubliez pas de vous abonner|^\W*$|^(musique|music|applaudissements)\W*$/i;
  /** @param {number} t */
  const ts = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return `[${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}]`; };
  /** Coupe une phrase trop longue sur la ponctuation, sinon au milieu (sur un espace). @param {string} text */
  function split(text) {
    if (text.length <= 70) return [text];
    const parts = text.split(/(?<=[,;:.!?])\s+/).filter(Boolean);
    if (parts.length > 1) { const out = []; let cur = ''; for (const p of parts) { if ((cur + ' ' + p).trim().length > 70 && cur) { out.push(cur.trim()); cur = p; } else cur = (cur + ' ' + p).trim(); } if (cur) out.push(cur.trim()); return out.flatMap(x => x.length > 90 ? split(x.replace(/[,;:]/g, ' ')) : [x]); }
    const mid = text.lastIndexOf(' ', Math.floor(text.length / 2) + 10);
    return mid > 20 ? [text.slice(0, mid).trim(), ...split(text.slice(mid + 1).trim())] : [text];
  }
  /**
   * segments : [{start, end, text, nsp?, lp?}] (Whisper « verbose_json »)
   * Retire les hallucinations typiques (sur de la musique sans voix), les boucles répétées, découpe les lignes trop longues.
   */
  function segmentsToLrc(segments) {
    const segs = (segments || []).filter(s => s && Number.isFinite(s.start) && Number.isFinite(s.end))
      .map(s => ({ start: s.start, end: s.end, text: String(s.text || '').replace(/\s+/g, ' ').trim(), nsp: Number(s.nsp) || 0, lp: Number.isFinite(s.lp) ? s.lp : 0 }));
    let dropped = 0;
    const kept = [];
    for (const s of segs) {
      if (!s.text || HALLU.test(s.text) || (s.nsp > 0.6 && s.lp < -0.7) || s.lp < -1.3) { dropped++; continue; }
      // une même phrase plus de 3 fois d'affilée = Whisper qui boucle
      const k = norm(s.text), n = kept.length;
      if (n >= 3 && kept.slice(-3).every(x => norm(x.text) === k)) { dropped++; continue; }
      kept.push(s);
    }
    const out = [];
    let lastEnd = 0;
    for (const s of kept) {
      if (out.length && s.start - lastEnd > 6) out.push(ts(lastEnd + 0.5)); // longue pause instrumentale
      const parts = split(s.text), total = parts.reduce((a, p) => a + p.length, 0) || 1;
      let t = s.start;
      for (const p of parts) { out.push(ts(t) + p); t += (s.end - s.start) * (p.length / total); }
      lastEnd = s.end;
    }
    return { lrc: out.join('\n'), lines: out.filter(l => l.length > 10).length, dropped };
  }

  return { lyricRounds, coverRounds, moreRounds, whoRounds, myTop, segmentsToLrc, norm };
});
