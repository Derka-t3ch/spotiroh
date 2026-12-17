import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const M = require('../js/v4/mp3-export.js');

// l'encodeur LAME tel que le navigateur le charge (script classique qui déclare « lamejs »)
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../js/vendor/lame.min.js', import.meta.url), 'utf8') + ';this.lamejs = lamejs;', ctx);
function encodeSine(sec = 1, rate = 44100, ch = 2) {
  const n = sec * rate, f = new Float32Array(n);
  for (let i = 0; i < n; i++) f[i] = 0.5 * Math.sin(2 * Math.PI * 440 * i / rate);
  const pcm = M.toInt16(f), enc = new ctx.lamejs.Mp3Encoder(ch, rate, 192);
  const a = ch === 2 ? enc.encodeBuffer(pcm, pcm) : enc.encodeBuffer(pcm), b = enc.flush();
  const out = new Uint8Array(a.length + b.length); out.set(a); out.set(b, a.length); return out;
}
const readId3 = u8 => {   // relit les cadres d'une étiquette ID3v2.3 : { id: contenu }
  const end = M.id3v2Size(u8), r = {}; let i = 10;
  while (i + 10 <= end) {
    const id = String.fromCharCode(...u8.subarray(i, i + 4)), n = (u8[i + 4] << 24) | (u8[i + 5] << 16) | (u8[i + 6] << 8) | u8[i + 7];
    const body = u8.subarray(i + 10, i + 10 + n);
    r[id] = id[0] === 'T' ? new TextDecoder('utf-16le').decode(body.subarray(3)) : body; i += 10 + n;
  }
  return r;
};

test('MP3 encodé par LAME : reconnu comme MP3, en stéréo comme en mono', () => {
  const st = encodeSine(1, 44100, 2), mo = encodeSine(1, 48000, 1);
  assert.ok(st.length > 10000 && M.isMp3(st));
  assert.ok(mo.length > 5000 && M.isMp3(mo));
});

test('isMp3 : un M4A, un WAV ou de l\'AAC brut ne passent pas pour du MP3', () => {
  const m4a = Uint8Array.of(0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20, ...new Array(64).fill(0));
  const wav = new Uint8Array([...'RIFF\0\0\0\0WAVEfmt '].map(c => c.charCodeAt(0)).concat(new Array(64).fill(0)));
  const adts = Uint8Array.of(0xFF, 0xF1, 0x50, 0x80, 0x02, 0x1F, 0xFC, ...new Array(64).fill(0));
  assert.equal(M.isMp3(m4a), false); assert.equal(M.isMp3(wav), false); assert.equal(M.isMp3(adts), false);
});

test('stripTags : les anciennes étiquettes ID3v2 (même deux) et ID3v1 sont retirées, le son reste intact', () => {
  const audio = encodeSine(1);
  const v1 = new Uint8Array(128); v1.set([0x54, 0x41, 0x47]);
  const file = new Uint8Array([...M.id3({ title: 'Ancien' }), ...M.id3({ artist: 'Vieux' }), ...audio, ...v1]);
  assert.deepEqual(M.stripTags(file), audio);
  assert.ok(M.isMp3(file));
  assert.deepEqual(M.stripTags(audio), audio);
});

test('id3 : titre, artiste, album, année et pochette, accents compris', () => {
  const cover = Uint8Array.of(0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 0xFF, 0xD9);
  const tag = M.id3({ title: 'Avant l\'aube — Néon', artist: 'Lina, Malo', album: 'Spotiroh', year: 2026, cover: { mime: 'image/jpeg', bytes: cover } });
  assert.deepEqual([...tag.subarray(0, 4)], [0x49, 0x44, 0x33, 3]);
  assert.equal(M.id3v2Size(tag), tag.length);
  const f = readId3(tag);
  assert.equal(f.TIT2, 'Avant l\'aube — Néon'); assert.equal(f.TPE1, 'Lina, Malo');
  assert.equal(f.TALB, 'Spotiroh'); assert.equal(f.TYER, '2026');
  assert.equal(String.fromCharCode(...f.APIC.subarray(1, 11)), 'image/jpeg');
  assert.equal(f.APIC[12], 3, 'image de couverture (avant)');
  assert.deepEqual(f.APIC.subarray(14), cover);
  // une grosse pochette : la taille « syncsafe » de l'en-tête tient
  const big = M.id3({ title: 'x', cover: { mime: 'image/jpeg', bytes: new Uint8Array(300000) } });
  assert.equal(M.id3v2Size(big), big.length);
});

test('fileName : « Artiste - Titre.mp3 », sans caractère interdit', () => {
  assert.equal(M.fileName('Néon Club', 'Minuit'), 'Néon Club - Minuit.mp3');
  assert.equal(M.fileName('Lina', 'Et toi ?'), 'Lina - Et toi.mp3');
  assert.equal(M.fileName('A/B', 'C:D*"E"<>|'), 'A B - C D E.mp3');
  assert.equal(M.fileName('', 'Seul'), 'Seul.mp3');
  assert.equal(M.fileName('', ''), 'Spotiroh.mp3');
  assert.ok(M.fileName('x', 'y'.repeat(300)).length <= 124);
  assert.equal(M.fileName('Malo', '...Retour...'), 'Malo - Retour.mp3');
});

test('toInt16 : bornes et saturation', () => {
  assert.deepEqual([...M.toInt16(Float32Array.of(0, 1, -1, 2, -2, 0.5))], [0, 32767, -32768, 32767, -32768, 16383]);
});
