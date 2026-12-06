import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { TasteModel, FlowSession, featureSpace } = require('../js/v4/taste.js');

const NOW = Date.UTC(2026, 11, 4, 20);
// petit catalogue : 3 artistes, des sons calmes et énergiques
const tracks = [];
const art = ['ana', 'bob', 'cleo'];
for (let i = 0; i < 18; i++) {
  tracks.push({ id: 't' + i, title: 'Son ' + i, artists: [art[i % 3]], album: i < 6 ? 'alb1' : null, duration: 180, week: i % 5, prevWeek: 1, approvedAt: NOW - (i + 1) * 4 * 864e5, f: { lufs: -20 + (i % 6), onset: 0.1 + (i % 6) * 0.05, zcr: 0.05 + (i % 4) * 0.01, bpm: 80 + (i % 6) * 15 } });
}
const names = new Map([['ana', 'Ana'], ['bob', 'Bob'], ['cleo', 'Cléo']]);
const ctx = (over = {}) => ({ tracks, likes: new Set(), following: new Set(), artistName: names, now: NOW, ...over });

test('les écoutes complètes et les likes font monter un artiste', () => {
  const m = new TasteModel();
  for (const id of ['t0', 't3', 't6']) for (let k = 0; k < 3; k++) m.record(id, 'complete', NOW - (k + 1) * 864e5);
  for (const id of ['t1', 't4']) m.record(id, 'quickskip', NOW - 864e5);
  const recs = m.recommend(ctx({ likes: new Set(['t9']) }), 6, { discovery: 0.1, seed: 1 });
  const ana = recs.filter(r => tracks.find(t => t.id === r.id).artists[0] === 'ana').length;
  const bob = recs.filter(r => tracks.find(t => t.id === r.id).artists[0] === 'bob').length;
  assert.ok(ana >= bob, `ana ${ana} ≥ bob ${bob}`);
  assert.ok(recs.every(r => r.reason && r.reason.text.length > 3), 'chaque proposition a sa raison');
});

test('« Pas pour moi » retire le son et « moins de cet artiste » l\'artiste', () => {
  const m = new TasteModel();
  m.feedback('t2', -1, NOW);
  m.artistFeedback('bob', -1, NOW);
  const recs = m.recommend(ctx(), 18, { seed: 3 });
  assert.ok(!recs.some(r => r.id === 't2'));
  assert.ok(!recs.some(r => tracks.find(t => t.id === r.id).artists.includes('bob')));
});

test('le curseur Découverte privilégie l\'inconnu', () => {
  const m = new TasteModel();
  for (let i = 0; i < 9; i++) { m.record('t' + i, 'complete', NOW - 864e5 * 2); m.record('t' + i, 'complete', NOW - 864e5 * 3); }
  const heard = new Set(Array.from({ length: 9 }, (_, i) => 't' + i));
  const safe = m.recommend(ctx(), 6, { discovery: 0, seed: 5 }).filter(r => heard.has(r.id)).length;
  const bold = m.recommend(ctx(), 6, { discovery: 1, seed: 5 }).filter(r => heard.has(r.id)).length;
  assert.ok(safe > bold, `valeurs sûres ${safe} > aventure ${bold}`);
});

test('diversité : pas 6 fois le même artiste', () => {
  const m = new TasteModel();
  for (const id of ['t0', 't3', 't6', 't9', 't12', 't15']) m.record(id, 'complete', NOW - 3 * 864e5);
  const recs = m.recommend(ctx(), 6, { discovery: 0.3, seed: 9 });
  const artists = new Set(recs.map(r => tracks.find(t => t.id === r.id).artists[0]));
  assert.ok(artists.size >= 2);
});

test('fatigue : un son tout juste écouté n\'est pas reproposé en tête', () => {
  const m = new TasteModel();
  m.record('t0', 'complete', NOW - 10 * 60_000);
  m.record('t0', 'complete', NOW - 5 * 60_000);
  const recs = m.recommend(ctx(), 3, { discovery: 0, seed: 2 });
  assert.notEqual(recs[0].id, 't0');
});

test('mixes générés et énergie', () => {
  const m = new TasteModel();
  for (let i = 0; i < 6; i++) m.record('t' + i, 'complete', NOW - 20 * 864e5);
  const mixes = m.mixes(ctx());
  assert.ok(mixes.length >= 2);
  assert.ok(mixes.every(x => x.picks.length >= 3 && x.title));
  const fs = featureSpace(tracks);
  const calm = mixes.find(x => x.key === 'calme');
  if (calm) assert.ok(calm.picks.every(p => fs.get(p.id).e < 0.45));
});

test('Flux Continu : un skip rapide fait pivoter, une écoute complète reste dans la veine', () => {
  const m = new TasteModel();
  const f = new FlowSession(m, { seed: ['t0'] });
  f.onOutcome('t0', 'complete');
  const a = f.next(ctx(), 3, ['t0']);
  assert.equal(a.length, 3);
  assert.equal(f.status(), 'On reste dans la veine');
  f.onOutcome(a[0].id, 'quickskip');
  assert.match(f.status(), /Pivot/);
  const skipped = tracks.find(t => t.id === a[0].id);
  const b = f.next(ctx(), 4, [a[0].id]);
  assert.ok(!b.some(r => r.id === a[0].id));
  const sameArtist = b.filter(r => tracks.find(t => t.id === r.id).artists[0] === skipped.artists[0]).length;
  assert.ok(sameArtist <= 2, 'on s\'éloigne de l\'artiste passé');
});

test('profil ADN et sérialisation', () => {
  const m = new TasteModel();
  m.record('t0', 'complete', NOW); m.record('t1', 'skip', NOW); m.feedback('t2', 1, NOW);
  const p = m.profile(ctx());
  assert.equal(p.complete, 1); assert.equal(p.skips, 1); assert.equal(p.loved, 1);
  const m2 = new TasteModel(JSON.parse(JSON.stringify(m.toJSON())));
  assert.deepEqual(m2.profile(ctx()), p);
});

test('amorçage depuis l\'historique serveur, une seule fois', () => {
  const m = new TasteModel();
  m.bootstrap([{ track_id: 't1', created_at: new Date(NOW - 864e5).toISOString() }]);
  m.bootstrap([{ track_id: 't1', created_at: new Date(NOW - 864e5).toISOString() }]);
  assert.equal(m.t.t1.n, 1);
});

test("Flux Continu : un son passé vite n'est plus cité comme repère « dans la veine de »", () => {
  const m = new TasteModel();
  const f = new FlowSession(m, { seed: ['t0'] });
  f.onOutcome('t0', 'quickskip');
  const a = f.next(ctx(), 6, ['t0']);
  assert.ok(a.length > 0);
  assert.ok(!a.some(r => /veine de « Son 0 »/.test(r.reason.text)), "le son rejeté n'est plus un repère");
  f.onOutcome('t3', 'complete');
  const b = f.next(ctx(), 6, ['t0', 't3']);
  assert.ok(!b.some(r => /veine de « Son 0 »/.test(r.reason.text)));
});
