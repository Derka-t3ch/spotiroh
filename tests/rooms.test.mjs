import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../js/v4/rooms-core.js');

test('code de salon : 5 caractères sans lettres ambiguës, lien ou saisie acceptés', () => {
  for (let i = 0; i < 200; i++) { const c = R.makeCode(); assert.equal(c.length, 5); assert.match(c, /^[A-HJ-NP-Z2-9]{5}$/); }
  assert.equal(R.normCode(' ab7kq '), 'AB7KQ');
  assert.equal(R.normCode('https://spotiroh.netlify.app/#/salon/XK4P2'), 'XK4P2');
  assert.equal(R.normCode('ab-7k-q'), 'AB7KQ');
  assert.equal(R.normCode('AB1KQ'), null);
  assert.equal(R.normCode('ABCD'), null);
  assert.equal(R.normCode(''), null);
});

test("hôte : le premier arrivé, le même pour tout le monde, et un remplaçant s'il part", () => {
  const ps = [{ id: 'b', name: 'B', at: 20 }, { id: 'a', name: 'A', at: 10 }, { id: 'c', name: 'C', at: 10 }];
  assert.equal(R.electHost(ps), 'a');
  assert.equal(R.electHost(ps.filter(p => p.id !== 'a')), 'c');
  assert.equal(R.electHost([]), null);
  const d = R.dedupe([{ id: 'x', name: '<b>Yo</b>', at: 5 }, { id: 'x', name: 'Yo', at: 3 }, { id: '', name: 'vide' }, null]);
  assert.equal(d.length, 1); assert.equal(d[0].at, 3);
  assert.equal(R.cleanName('<script>'), 'script');
  assert.equal(R.cleanName('   '), 'Invité');
});

test("horloge : garde l'aller-retour le plus court", () => {
  const c = new R.ClockSync();
  c.add(1000, 6050, 1100); // rtt 100, offset 5000
  c.add(2000, 7400, 2600); // rtt 600 (lent) : ignoré
  assert.equal(c.offset, 5000);
  assert.equal(c.toLocal(9000), 4000);
  assert.equal(c.toHost(4000), 9000);
  c.add(3000, 8015, 3020); // rtt 20 : plus fiable
  assert.equal(c.offset, 5005);
  c.add(NaN, 1, 2); assert.equal(c.s.length, 3);
});

const rounds = [
  { track: { id: 't1', title: 'Un', artist: 'Roh' }, start: 30, choices: [{ id: 't2', title: 'Deux', artist: 'X' }, { id: 't1', title: 'Un', artist: 'Roh' }, { id: 't3', title: 'Trois', artist: 'Y' }, { id: 't4', title: 'Quatre', artist: 'Z' }] },
  { track: { id: 't2', title: 'Deux', artist: 'X' }, start: 0, choices: [{ id: 't2', title: 'Deux', artist: 'X' }, { id: 't1', title: 'Un', artist: 'Roh' }, { id: 't3', title: 'Trois', artist: 'Y' }, { id: 't4', title: 'Quatre', artist: 'Z' }] },
];

test('partie : une seule réponse par manche, bonus au premier, classement', () => {
  const m = new R.Match(rounds, { guess: 'title', len: 10 });
  assert.equal(m.answer('a', 0, 1, 500), null); // pas encore de manche
  m.next();
  assert.equal(m.rightIdx(), 1);
  const a = m.answer('a', 0, 1, 2000);
  assert.equal(a.ok, true); assert.equal(a.pts, 100 + 80 + 25);
  assert.equal(m.answer('a', 0, 0, 100), null); // deuxième réponse refusée
  const b = m.answer('b', 0, 1, 1000); // plus rapide mais second
  assert.equal(b.pts, 100 + 90);
  assert.equal(m.answer('c', 0, 0, 100).pts, 0);
  assert.equal(m.answer('d', 0, 9, 100), null); // choix inexistant
  assert.equal(m.answer('d', 1, 1, 100), null); // mauvaise manche
  assert.ok(m.allAnswered(['a', 'b', 'c']));
  assert.ok(!m.allAnswered(['a', 'b', 'c', 'd']));
  m.close(['a', 'b', 'c', 'd']);
  assert.deepEqual(m.standings().map(s => s.id), ['a', 'b', 'c']);
  // reprise par un nouvel hôte
  const m2 = R.Match.from(JSON.parse(JSON.stringify(m.snapshot())));
  assert.equal(m2.i, 0); assert.equal(m2.sc.a.score, 205);
  m2.next(); assert.ok(m2.done);
  assert.equal(m2.answer('b', 1, 0, 0).pts, 100 + 100 + 25);
  assert.equal(m2.standings()[0].id, 'b');
});

test("mode artiste : un autre son du même artiste est accepté ; un joueur absent apparaît au classement", () => {
  const rr = [{ track: { id: 't1', title: 'Un', artist: 'Rôh' }, start: 0, choices: [{ id: 't9', title: 'Neuf', artist: 'roh' }, { id: 't3', title: 'Trois', artist: 'Y' }] }];
  const m = new R.Match(rr, { guess: 'artist', len: 15 }); m.next();
  assert.ok(m.answer('a', 0, 0, 0).ok);
  assert.deepEqual(m.standings([{ id: 'z', name: 'Z', at: 1 }]).map(s => s.id), ['a', 'z']);
});

test('messages : forme vérifiée', () => {
  assert.ok(R.valid({ t: 'ans', from: 'a', i: 0, c: 1, ms: 300 }));
  assert.ok(!R.valid({ t: 'ans', from: 'a', i: '0', c: 1, ms: 300 }));
  assert.ok(!R.valid({ t: 'hack', from: 'a' }));
  assert.ok(!R.valid({ t: 'state', from: 'a', v: 1 }));
  assert.ok(R.valid({ t: 'state', from: 'a', v: 1, st: {} }));
  assert.ok(!R.valid(null));
});

test('Jam : le code dit le type, la position suit l\'horloge du DJ', () => {
  for (let i = 0; i < 100; i++) { assert.equal(R.codeKind(R.makeCode(Math.random, 'jam')), 'jam'); assert.equal(R.codeKind(R.makeCode(Math.random, 'salon')), 'salon'); }
  assert.equal(R.normCode('https://x/#/jam/nq7ab'), 'NQ7AB');
  assert.equal(R.jamPos({ id: 't', pos: 30, at: 1000, paused: false }, 6000), 35);
  assert.equal(R.jamPos({ id: 't', pos: 30, at: 1000, paused: true }, 6000), 30);
  assert.equal(R.jamPos({ id: null }, 6000), 0);
  assert.equal(R.cleanChat('  salut\n  toi  '), 'salut toi');
  assert.ok(R.valid({ t: 'chat', from: 'a', x: 'yo' }));
  assert.ok(!R.valid({ t: 'chat', from: 'a', x: '   ' }));
  assert.ok(R.valid({ t: 'cmd', from: 'a', a: 'next' }));
  assert.ok(!R.valid({ t: 'cmd', from: 'a', a: 'rm -rf' }));
  assert.ok(R.valid({ t: 'sug', from: 'a', id: 't1' }));
});
