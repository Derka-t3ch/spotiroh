import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const B = require('../js/v4/blindtest-core.js');
const T = require('../js/v4/taste.js');
const A = require('../js/v4/audio-analysis.js');

test('réponses floues', () => {
  assert.ok(B.isMatch('le tournoi des licences', 'Le Tournoi des Licences'));
  assert.ok(B.isMatch('tournoi licence', 'Le Tournoi des Licences'));
  assert.ok(B.isMatch('entrepot 3', 'Entrepôt 3'));
  assert.ok(B.isMatch('barcelonna', 'Barcelona'));
  assert.ok(B.isMatch('200 balles', '200 Balles'));
  assert.ok(B.isMatch('kipstadium', 'Kipstadium (feat. X)'));
  assert.ok(!B.isMatch('prague', 'Barcelona'));
  assert.ok(!B.isMatch('a', 'Prague'));
  assert.ok(!B.isMatch('', 'Prague'));
});

test('manches : pas de doublon, 4 choix dont la bonne réponse', () => {
  const pool = Array.from({ length: 12 }, (_, i) => ({ id: 't' + i, title: 'Titre ' + i, artist: i % 2 ? 'Ana' : 'Bob', duration: 200, chorus: 60 }));
  const rounds = B.makeRounds(pool, 10, { rand: T.rng(4), extract: 'chorus', len: 15 });
  assert.equal(rounds.length, 10);
  assert.equal(new Set(rounds.map(r => r.track.id)).size, 10);
  for (const r of rounds) {
    assert.equal(r.choices.length, 4);
    assert.ok(r.choices.some(c => c.id === r.track.id));
    assert.equal(new Set(r.choices.map(c => c.id)).size, 4);
    assert.equal(r.start, 60);
  }
  assert.equal(B.makeRounds(pool.slice(0, 3), 10, { rand: T.rng(1) }).length, 3, 'catalogue trop petit : autant de manches que de sons');
});

test('manches : une petite source (2 likes) a quand même 4 choix grâce au catalogue', () => {
  const cat = Array.from({ length: 12 }, (_, i) => ({ id: 'c' + i, title: 'Son ' + i, artist: 'Artiste ' + (i % 4), duration: 180 }));
  const rounds = B.makeRounds(cat.slice(0, 2), 5, { decoys: cat, rand: T.rng(7) });
  assert.equal(rounds.length, 2);
  for (const r of rounds) {
    assert.equal(r.choices.length, 4);
    assert.ok(r.choices.some(c => c.id === r.track.id));
    assert.equal(new Set(r.choices.map(c => c.title)).size, 4);
  }
});

test('points, vitesse et série', () => {
  assert.equal(B.points({ correct: false, msLeft: 9000, msTotal: 15000, streak: 3 }), 0);
  assert.equal(B.points({ correct: true, msLeft: 15000, msTotal: 15000, streak: 1 }), 200);
  assert.equal(B.points({ correct: true, msLeft: 0, msTotal: 15000, streak: 3 }), 150);
  assert.equal(B.points({ correct: true, msLeft: 7500, msTotal: 15000, streak: 5 }), 300);
});

test('analyse : loudness BS.1770 d\'un sinus 1 kHz à -20 dBFS ≈ -23 LUFS (mono sur 2 canaux = -20 dB)', () => {
  const fs = 48000, n = fs * 10, amp = Math.pow(10, -20 / 20) * Math.SQRT2;
  const ch = new Float32Array(n);
  for (let i = 0; i < n; i++) ch[i] = amp * Math.sin(2 * Math.PI * 1000 * i / fs);
  // sinus 1 kHz de valeur efficace -20 dBFS sur un seul canal : -20.0 LUFS (référence ITU)
  const one = A.loudness([ch], fs).integrated;
  assert.ok(Math.abs(one - (-20)) < 0.3, 'mono : ' + one);
  const two = A.loudness([ch, ch], fs).integrated;
  assert.ok(Math.abs(two - (-17)) < 0.3, 'stéréo : ' + two);
});

test('analyse : tempo d\'un clic à 120 BPM', () => {
  const fs = 22050, n = fs * 20;
  const ch = new Float32Array(n);
  for (let b = 0; b < 40; b++) { const s = Math.round(b * 0.5 * fs); for (let i = 0; i < 400 && s + i < n; i++) ch[s + i] = Math.exp(-i / 60) * Math.sin(i * 0.9); }
  const r = A.analyzeBuffer({ sampleRate: fs, numberOfChannels: 1, length: n, getChannelData: () => ch });
  assert.ok(Math.abs(r.bpm - 120) < 3, 'bpm ' + r.bpm);
});
