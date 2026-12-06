import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const G = require('../js/v4/listen-guard.js');

test('seuil : continu, 30 s max, 50–75 % pour les sons courts', () => {
  assert.equal(G.threshold(20), 15);
  assert.equal(G.threshold(30), 20);
  assert.equal(G.threshold(40), 20);
  assert.equal(G.threshold(60), 30);
  assert.equal(G.threshold(240), 30);
  assert.equal(G.threshold(null), 30); // durée inconnue → 180 s supposées
  let prev = 0;
  for (let d = 5; d < 300; d += 0.5) { const t = G.threshold(d); assert.ok(t >= prev - 1e-9, 'jamais de palier qui redescend'); assert.ok(t <= d); prev = t; }
});

test('avancer la barre ne compte pas : il faut des plages réellement lues', () => {
  const s = new G.ListenSession('a', 200, 0);
  let now = 0;
  // l'utilisateur saute directement à 150 s puis écoute 5 s
  for (let i = 0; i < 20; i++) { now += 250; s.tick(now, { playing: true, audible: true, position: 150 + i * 0.25, played: i * 0.25 }); }
  assert.equal(s.qualifies(), false);
  for (let i = 0; i < 120; i++) { now += 250; s.tick(now, { playing: true, audible: true, played: 5 + i * 0.25 }); }
  assert.equal(s.qualifies(), true);
});

test('son coupé (muet) : pas d\'écoute validée', () => {
  const s = new G.ListenSession('a', 200, 0);
  let now = 0;
  for (let i = 0; i < 200; i++) { now += 250; s.tick(now, { playing: true, audible: false, played: i * 0.25 }); }
  assert.equal(s.qualifies(), false);
});

test('onglet gelé : un énorme écart d\'horloge ne compte pas', () => {
  const s = new G.ListenSession('a', 200, 0);
  s.tick(0, { playing: true, audible: true, played: 0 });
  s.tick(600_000, { playing: true, audible: true, played: 40 });
  assert.equal(s.qualifies(), false);
});

test('issue d\'écoute : terminé, skip rapide, skip, partiel', () => {
  const mk = (played, maxPos = played) => { const s = new G.ListenSession('a', 200, 0); s.played = played; s.audibleMs = played * 1000; s.maxPos = maxPos; return s; };
  assert.equal(mk(3).outcome('skip'), 'quickskip');
  assert.equal(mk(60).outcome('skip'), 'skip');
  assert.equal(mk(120).outcome('skip'), 'partial');
  assert.equal(mk(40).outcome('ended'), 'complete');
  assert.equal(mk(185).outcome('skip'), 'complete');
});

test('anti-rafale et anti-boucle', () => {
  const now = 10 * 864e5;
  assert.deepEqual(G.evaluate([], 'a', now), { ok: true });
  assert.equal(G.evaluate([{ trackId: 'b', at: now - 5000 }], 'a', now).reason, 'burst');
  const hour = [1, 2, 3].map(i => ({ trackId: 'a', at: now - i * 600_000 }));
  assert.equal(G.evaluate(hour, 'a', now).reason, 'loop-hour');
  assert.equal(G.evaluate(hour, 'b', now).ok, true);
  const day = Array.from({ length: 8 }, (_, i) => ({ trackId: 'a', at: now - 2 * 36e5 - i * 36e5 }));
  assert.equal(G.evaluate(day, 'a', now).reason, 'loop-day');
  const old = Array.from({ length: 20 }, (_, i) => ({ trackId: 'a', at: now - 864e5 - 1000 - i }));
  assert.equal(G.evaluate(old, 'a', now).ok, true, 'au-delà de 24 h, plus de limite');
  const cap = Array.from({ length: 300 }, (_, i) => ({ trackId: 't' + i, at: now - 60_000 - i * 1000 }));
  assert.equal(G.evaluate(cap, 'z', now).reason, 'daily-cap');
});

test('journal élagué à 24 h', () => {
  const now = 5 * 864e5;
  const log = [{ trackId: 'a', at: now - 2 * 864e5 }, { trackId: 'b', at: now - 1000 }];
  assert.deepEqual(G.prune(log, now), [{ trackId: 'b', at: now - 1000 }]);
});

test('plages lues', () => {
  assert.equal(G.playedSeconds([[0, 10], [50, 55]]), 15);
  assert.equal(G.playedSeconds({ length: 1, start: () => 2, end: () => 7 }), 5);
});
