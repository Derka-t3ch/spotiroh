import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const K = require('../js/v4/karaoke-core.js');
const R = require('../js/v4/rooms-core.js');

const E = (k, pid, id) => ({ k, pid, name: pid.toUpperCase(), id });

test('file de chant : chacun son tour, ordre des demandes gardé', () => {
  const q = [E('1', 'a', 's1'), E('2', 'a', 's2'), E('3', 'b', 's3'), E('4', 'a', 's4'), E('5', 'c', 's5'), E('6', 'b', 's6')];
  assert.deepEqual(K.fairQueue(q).map(e => e.k), ['1', '3', '5', '2', '6', '4']);
  // celui qui vient de chanter passe en dernier
  assert.deepEqual(K.fairQueue(q, 'a').map(e => e.k), ['3', '5', '1', '6', '2', '4']);
  assert.deepEqual(K.fairQueue([]), []);
});

test('file de chant : doublon, limite par joueur, retrait', () => {
  let q = [];
  ({ q } = K.addEntry(q, E('1', 'a', 's1')));
  assert.equal(K.addEntry(q, E('2', 'a', 's1')).err, 'dup');
  ({ q } = K.addEntry(q, E('2', 'a', 's2')));
  ({ q } = K.addEntry(q, E('3', 'a', 's3')));
  assert.equal(K.addEntry(q, E('4', 'a', 's4')).err, 'max');
  ({ q } = K.addEntry(q, E('5', 'b', 's5')));
  assert.deepEqual(q.map(e => e.k), ['1', '5', '2', '3']);
  assert.equal(K.removeEntry(q, '1', 'b', false).length, 4, 'un autre joueur ne retire pas ma demande');
  assert.equal(K.removeEntry(q, '1', 'b', true).length, 3, "l'hôte peut");
  assert.equal(K.removeEntry(q, '2', 'a', false).length, 3);
});

test('votes, points et classement', () => {
  assert.deepEqual(K.tally({ a: 5, b: 4, c: 4 }), { avg: 4.3, n: 3 });
  assert.deepEqual(K.tally({ a: 9, b: 0 }), { avg: null, n: 0 });
  assert.equal(K.perfPoints(4.3), 86);
  assert.equal(K.perfPoints(null), 0);
  const st = K.standings([{ k: '1', pid: 'a', name: 'A', id: 's', avg: 4, n: 2 }, { k: '2', pid: 'b', name: 'B', id: 's', avg: 5, n: 2 }, { k: '3', pid: 'a', name: 'A', id: 's', avg: 2, n: 2 }], [{ id: 'c', name: 'C' }]);
  assert.deepEqual(st.map(s => [s.id, s.pts]), [['a', 120], ['b', 100], ['c', 0]]);
  assert.ok(K.allVoted({ b: 3, c: 4 }, ['a', 'b', 'c'], 'a'));
  assert.ok(!K.allVoted({ b: 3 }, ['a', 'b', 'c'], 'a'));
  assert.ok(!K.allVoted({}, ['a'], 'a'), 'seul dans le salon : personne pour voter');
});

test('paroles : ligne en cours, avancement, décompte', () => {
  const L = [{ t: 8 }, { t: 10 }, { t: 12.5 }, { t: 25 }];
  assert.equal(K.lineAt(L, 3), -1);
  assert.equal(K.lineAt(L, 8), 0);
  assert.equal(K.lineAt(L, 11), 1);
  assert.equal(K.lineAt(L, 99), 3);
  assert.equal(K.lineProgress(L, 0, 8), 0);
  assert.ok(K.lineProgress(L, 0, 9) > 0.4 && K.lineProgress(L, 0, 9) < 0.6);
  assert.equal(K.lineProgress(L, 0, 20), 1);
  assert.equal(K.countIn(L, 5.2), 3, 'début : décompte avant la première ligne');
  assert.equal(K.countIn(L, 1), null, 'trop tôt');
  assert.equal(K.countIn(L, 9), null, 'pas de décompte entre deux lignes rapprochées');
  assert.equal(K.countIn(L, 22.5), 3, 'reprise après une longue pause');
});

test('retard du son envoyé et position du chanteur', () => {
  assert.equal(K.streamDelay(0.04, 0.01), 0.08);
  assert.equal(K.streamDelay(2, 0), 0.5, 'plafonné');
  assert.equal(K.streamDelay(undefined, NaN, 0), 0);
  assert.equal(K.singerPos(null, 0), 0);
  assert.equal(K.singerPos({ p: 10, at: 1000, run: true }, 3000, 0.25), 11.75);
  assert.equal(K.singerPos({ p: 10, at: 1000, run: false }, 3000), 10);
  assert.match(K.entryKey(() => 0.5), /^k[0-9a-z]{6}$/);
});

test('salons karaoké : code, lien et messages', () => {
  for (let i = 0; i < 100; i++) {
    assert.equal(R.codeKind(R.makeCode(Math.random, 'karaoke')), 'karaoke');
    assert.equal(R.codeKind(R.makeCode(Math.random, 'salon')), 'salon');
    assert.equal(R.codeKind(R.makeCode(Math.random, 'jam')), 'jam');
  }
  assert.equal(R.normCode('https://x/#/karaoke/lq7ab'), 'LQ7AB');
  assert.ok(R.valid({ t: 'kq', from: 'a', id: 't1' }));
  assert.ok(R.valid({ t: 'kv', from: 'a', k: 'k1', s: 5 }));
  assert.ok(!R.valid({ t: 'kv', from: 'a', k: 'k1', s: 6 }));
  assert.ok(R.valid({ t: 'kpos', from: 'a', k: 'k1', p: 3.2, at: 1e12, run: true }));
  assert.ok(R.valid({ t: 'rtc', from: 'a', to: 'b', k: 'k1', d: { type: 'offer', sdp: 'v=0' } }));
  assert.ok(R.valid({ t: 'rtc', from: 'a', to: 'b', k: 'k1', c: { candidate: 'candidate:1 1 udp', sdpMid: '0', sdpMLineIndex: 0 } }));
  assert.ok(!R.valid({ t: 'rtc', from: 'a', to: 'b', k: 'k1', d: { type: 'pranswer', sdp: 'x' } }));
  assert.ok(!R.valid({ t: 'rtc', from: 'a', to: 'b', k: 'k1', d: { type: 'offer', sdp: 'x'.repeat(30000) } }));
  assert.ok(!R.valid({ t: 'rtc', from: 'a', to: 'b', k: 'k1' }));
});
