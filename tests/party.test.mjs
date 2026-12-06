import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../js/v4/party-games.js');
const R = require('../js/v4/rooms-core.js');

let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const L = (pairs) => pairs.map(([t, text]) => ({ t, text }));
const songs = [
  { track: { id: 'a', title: 'Prague', artist: 'Roh' }, lines: L([[10, 'On roule la nuit dans Prague'], [14.5, 'Les lumières défilent sous mes yeux'], [19, 'Personne ne sait où on va'], [23.2, 'Mais on y va quand même ensemble']]) },
  { track: { id: 'b', title: 'Barcelona', artist: 'Roh' }, lines: L([[5, 'Soleil sur Barcelona ce matin'], [9, 'Le sable colle encore à mes pieds'], [13, 'On repart demain vers le nord']]) },
];

test('Complète les paroles : extrait qui s\'arrête juste avant la ligne, 4 choix dont la bonne', () => {
  const rs = P.lyricRounds(songs, 4, rand);
  assert.equal(rs.length, 4);
  for (const r of rs) {
    assert.equal(r.kind, 'lyrics');
    assert.equal(r.choices.length, 4);
    assert.equal(r.choices.filter(c => c.id === r.track.id).length, 1);
    assert.ok(r.audio.stop > r.audio.start + 2.4, 'extrait assez long');
    assert.ok(r.audio.stop < r.audio.start + 16.1, 'extrait pas trop long');
    const song = songs.find(s => s.track.id === r.audio.id);
    const idx = song.lines.findIndex(l => l.text === r.track.title);
    assert.ok(idx >= 1); assert.equal(r.prompt, song.lines[idx - 1].text);
    assert.ok(r.audio.stop < song.lines[idx].t, 'on n\'entend pas la réponse');
    assert.equal(new Set(r.choices.map(c => P.norm(c.title))).size, 4);
  }
  // les deux sons sont utilisés avant de reprendre le même
  assert.deepEqual(new Set(rs.slice(0, 2).map(r => r.audio.id)), new Set(['a', 'b']));
  assert.deepEqual(P.lyricRounds([songs[1]].map(s => ({ ...s, lines: s.lines.slice(0, 2) })), 3, rand), []);
});

const cat = [1, 2, 3, 4, 5].map(i => ({ id: 't' + i, title: 'Son ' + i, artist: 'Roh', plays: i === 5 ? 3 : i * 10, cover: i < 4 ? 'c' + i + '.jpg' : null }));
test('Pochette floue : seulement des sons avec pochette, titres distincts', () => {
  const rs = P.coverRounds(cat, 10, rand);
  assert.equal(rs.length, 3);
  rs.forEach(r => { assert.ok(r.cover); assert.equal(r.choices.length, 4); assert.ok(r.choices.some(c => c.id === r.track.id)); });
  assert.deepEqual(P.coverRounds(cat.slice(0, 3), 5, rand), []);
});

test("Pochette floue : une pochette d'album partagée ne sert qu'une fois et ne sert pas de leurre au même son", () => {
  const alb = ['a', 'b', 'c'].map(k => ({ id: k, title: 'Son ' + k, cover: 'album.jpg' }));
  const solo = ['d', 'e', 'f', 'g'].map(k => ({ id: k, title: 'Son ' + k, cover: k + '.jpg' }));
  const rs = P.coverRounds([...alb, ...solo], 10, rand);
  assert.equal(rs.length, 5);
  assert.equal(rs.filter(r => r.cover === 'album.jpg').length, 1);
  const r = rs.find(x => x.cover === 'album.jpg');
  const ids = r.choices.map(c => c.id).filter(id => id !== r.track.id);
  ids.forEach(id => assert.ok(!['a', 'b', 'c'].includes(id)));
});

test('Plus ou moins : deux sons aux écoutes différentes, le gagnant est le plus écouté', () => {
  const rs = P.moreRounds(cat, 6, rand);
  assert.equal(rs.length, 6);
  rs.forEach(r => {
    assert.equal(r.choices.length, 2);
    assert.notEqual(r.choices[0].plays, r.choices[1].plays);
    assert.equal(r.track.id, r.choices.reduce((a, b) => (b.plays > a.plays ? b : a)).id);
  });
  assert.equal(new Set(rs.map(r => r.choices.map(c => c.id).sort().join())).size, 6, 'pas deux fois la même paire');
  assert.deepEqual(P.moreRounds([{ id: 'x', title: 'X', plays: 1 }], 3, rand), []);
});

test('Qui écoute ça ? : il faut deux joueurs qui partagent ; le propriétaire ne répond pas', () => {
  const byId = id => cat.find(t => t.id === id);
  const players = [{ id: 'p1', name: 'Alex' }, { id: 'p2', name: 'Sam' }, { id: 'p3', name: 'Lina' }];
  assert.deepEqual(P.whoRounds({ p1: ['t1'] }, players, 3, byId, rand), []);
  const rs = P.whoRounds({ p1: ['t1', 't2', 't4'], p2: ['t3', 't1', 't5'] }, players, 4, byId, rand);
  assert.equal(rs.length, 4);
  rs.forEach(r => {
    assert.deepEqual(r.skip, [r.track.id]);
    assert.ok(r.choices.some(c => c.id === r.track.id));
    assert.ok(byId(r.audio.id));
  });
  assert.equal(new Set(rs.map(r => r.audio.id)).size, 4, 'un son ne repasse pas');
  // le joueur concerné ne peut pas répondre, et la manche se termine sans lui
  const m = new R.Match(rs, { guess: 'title', len: 15 }); m.next();
  const owner = rs[0].track.id, other = players.find(p => p.id !== owner).id;
  assert.equal(m.answer(owner, 0, 0, 100), null);
  assert.ok(m.answer(other, 0, 0, 100));
  assert.ok(m.allAnswered([owner, other]));
  assert.deepEqual(P.myTop([{ id: 'a', o: 'complete' }, { id: 'b', o: 'partial' }, { id: 'a', o: 'complete' }, { id: 'c', o: 'skip' }], ['b', 'z']), ['a', 'b', 'z']);
});

test('Transcription → .lrc : hallucinations et boucles retirées, longues lignes coupées, pauses notées', () => {
  const seg = (start, end, text, x = {}) => ({ start, end, text, ...x });
  const r = P.segmentsToLrc([
    seg(0, 3, 'Sous-titres réalisés par la communauté d\'Amara.org'),
    seg(12.5, 16, ' On roule la nuit dans Prague '),
    seg(16, 19, 'Encore'), seg(19, 21, 'Encore'), seg(21, 23, 'Encore'), seg(23, 25, 'Encore'), seg(25, 27, 'Encore'),
    seg(40, 48, 'Une très longue phrase qui raconte toute une histoire, avec des virgules partout, et encore une autre partie pour finir'),
    seg(50, 52, 'bruit', { nsp: 0.9, lp: -1 }),
  ]);
  const lines = r.lrc.split('\n');
  assert.equal(lines[0], '[00:12.50]On roule la nuit dans Prague');
  assert.equal(lines.filter(l => /Encore$/.test(l)).length, 3);
  assert.ok(lines.some(l => l === '[00:23.50]'), 'pause instrumentale');
  assert.ok(lines.filter(l => l.startsWith('[00:4')).length >= 2, 'phrase longue coupée');
  assert.ok(!/amara|bruit/i.test(r.lrc));
  assert.equal(r.dropped, 4);
});
