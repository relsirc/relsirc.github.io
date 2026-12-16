// node bake.mjs  ->  *.pack: statues, critters, people, knight, raid, drake, tiger, undertow.
// People and raiders come in two files: name.pack (seen from a distance, all a
// phone needs) and name-near.pack (close up, desktop only). See pack.js.
// Meshes every figure in sculpt.js once, so visitors download geometry
// instead of waiting for it. Re-run after changing sculpt.js.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { encode, decode } from './pack.js';
import { fileURLToPath } from 'node:url';
import { FIGURES, mesh } from './sculpt.js';

import { CRITTERS } from './critters.js';
let sum = 0, plain = 0;
function save(file, raw) {
  const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), packed = encode(ab), z = deflateSync(packed, { level: 9, memLevel: 9 }); if (decode(packed).byteLength !== raw.length) throw new Error(file + ' does not unpack');
  writeFileSync(fileURLToPath(new URL(file.replace('.bin', '.pack'), import.meta.url)), z); sum += z.length; plain += raw.length; console.log(`  ${file.replace('.bin', '.pack')} ${(z.length / 1e6).toFixed(2)} MB, from ${(raw.length / 1e6).toFixed(2)}`);
}
function bake(file, figures, cellOf) {
  const head = [], chunks = []; let at = 0;
  const push = (t) => { const b = Buffer.from(t.buffer, t.byteOffset, t.byteLength), o = at; chunks.push(b); at += b.length; const pad = (4 - (at % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); at += pad; } return o; };
  for (const name in figures) {
    const fig = typeof figures[name] === 'function' ? figures[name]() : figures[name], m = mesh(fig, cellOf(name, fig)), n = m.position.length / 3;
    if (n > 65535) throw new Error(name + ' needs 32-bit indices');
    // positions in 1/10000 units, normals + cavity as signed bytes
    const p = new Int16Array(n * 3), q = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) { p[i * 3 + a] = Math.round(m.position[i * 3 + a] * 1e4); q[i * 4 + a] = Math.round(m.normal[i * 3 + a] * 127); } q[i * 4 + 3] = Math.round(m.cavity[i] * 127); }
    head.push({ name, n, i: m.index.length, p: push(p), q: push(q), x: push(Uint16Array.from(m.index)) });
  }
  let j = JSON.stringify(head); while ((j.length + 4) % 4) j += ' ';
  const len = Buffer.alloc(4); len.writeUInt32LE(j.length); save(file, Buffer.concat([len, Buffer.from(j), ...chunks]));
  console.log(file, head.map((h) => `${h.name} ${h.n}v`).join(', '), (at / 1e6).toFixed(2) + ' MB');
}
bake('./statues.bin', FIGURES, (name) => (name === 'heron' ? 0.026 : 0.0195));
bake('./critters.bin', CRITTERS, (name, f) => f.cell);

/* ---------- people.bin: the same idea, with dye regions and bone weights ---------- */
import { PEOPLE, bakePerson } from './wardrobe.js';
const TOWN = ['market', 'boatman', 'scholar'], RAID = ['warden', 'barnack', 'general', 'king'];
for (const [file, names, lods] of [['./people.bin', TOWN, [2.3]], ['./people-near.bin', TOWN, [1]], ['./knight.bin', ['knight'], [1]], ['./raid.bin', RAID, [2.3]], ['./raid-near.bin', RAID, [1]]]) {
  const head = [], chunks = []; let at = 0;
  const push = (t) => { const b = Buffer.from(t.buffer, t.byteOffset, t.byteLength), o = at; chunks.push(b); at += b.length; const pad = (4 - (at % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); at += pad; } return o; };
  for (const name of names) for (const lod of lods) {
    const m = bakePerson(name, lod); if (m.n > 65535 && name !== 'knight') throw new Error(name + ' needs 32-bit indices');
    const fine = name === 'knight', Q = fine ? 32767 : 127, q = new (fine ? Int16Array : Int8Array)(m.n * 4), x = new Uint8Array(m.n * 4), bi = Uint8Array.from(m.bi), bw = Uint8Array.from(m.bw.map((v) => Math.round(v * 255)));
    for (let i = 0; i < m.n; i++) { for (let a = 0; a < 3; a++) q[i * 4 + a] = Math.round(m.nor[i * 3 + a] * Q); x[i * 4] = m.dye[i]; x[i * 4 + 1] = Math.round(m.trim[i] * 255); x[i * 4 + 2] = Math.round(m.cav[i] * 255); x[i * 4 + 3] = Math.round(m.edge[i] * 255); }
    head.push({ name, lod: lod > 1 ? 1 : 0, wide: fine, n: m.n, i: m.idx.length, p: push(Int16Array.from(m.pos.map((v) => Math.round(v * 1e4)))), q: push(q), a: push(x), b: push(bi), w: push(bw), long: m.n > 65535, x: push((m.n > 65535 ? Uint32Array : Uint16Array).from(m.idx)) });
  }
  let j = JSON.stringify(head); while ((j.length + 4) % 4) j += ' ';
  const len = Buffer.alloc(4); len.writeUInt32LE(j.length); save(file, Buffer.concat([len, Buffer.from(j), ...chunks]));
  console.log(head.map((h) => `${h.name} lod${h.lod} ${h.n}v ${h.i / 3}t`).join('\n'), '\n' + (at / 1e6).toFixed(2) + ' MB');
}

/* ---------- drake.bin: the mount. One skinned body, then rigid head, jaw and saddle ---------- */
import { bakeDrake } from './drake.js';
import { bakeTiger } from './tiger.js';
import { bakeUndertow } from './undertow-sculpt.js';
for (const [file, make] of [['./drake.bin', bakeDrake], ['./tiger.bin', bakeTiger], ['./undertow.bin', bakeUndertow]]) {
  const head = [], chunks = []; let at = 0;
  const push = (t) => { const b = Buffer.from(t.buffer, t.byteOffset, t.byteLength), o = at; chunks.push(b); at += b.length; const pad = (4 - (at % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); at += pad; } return o; };
  for (const { name, m, bi, bw, u, kind } of make()) {
    const n = m.position.length / 3, q = new Int8Array(n * 4), k = new Uint8Array(n * 4); if (n > 65535) throw new Error(file + name + ' needs 32-bit indices');
    for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) q[i * 4 + a] = Math.round(m.normal[i * 3 + a] * 127); k[i * 4] = kind[i]; k[i * 4 + 1] = Math.round(Math.max(0, Math.min(1, m.cavity[i])) * 255); }
    head.push({ name, n, i: m.index.length, p: push(Int16Array.from(m.position, (v) => Math.round(v * 5000))), q: push(q), k: push(k), u: push(Uint16Array.from(u, (v, i) => Math.round(v * (i % 2 ? 60000 : 1000)))), b: bi ? push(bi) : -1, w: bw ? push(bw) : -1, x: push(Uint16Array.from(m.index)) });
  }
  let j = JSON.stringify(head); while ((j.length + 4) % 4) j += ' ';
  const len = Buffer.alloc(4); len.writeUInt32LE(j.length); save(file, Buffer.concat([len, Buffer.from(j), ...chunks]));
  console.log(file, head.map((h) => `${h.name} ${h.n}v`).join(', '), (at / 1e6).toFixed(2) + ' MB');
}

console.log(`all models ${(sum / 1e6).toFixed(2)} MB packed, ${(plain / 1e6).toFixed(2)} MB plain`);
