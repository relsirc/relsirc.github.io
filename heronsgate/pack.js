// Model files, packed small. Everything that can be guessed from what has
// already been read is stored as a difference from the guess, split into byte
// planes and deflated. unpack() rebuilds the plain layout the loaders expect,
// so nothing else needs to know. bake.mjs calls encode(); the page, fetchPack().
//
// A plain file is: uint32 JSON length, JSON list of meshes, typed arrays.
// p positions int16x3 · q normal+cavity int8x4 (int16x4 if wide) · a, k, b, w
// bytes x4 · u uint16x2 · x indices (uint32 if long)
const BYTES = ['a', 'k', 'b', 'w'], zig = (d) => (d << 1) ^ (d >> 31), zag = (v) => (v >>> 1) ^ -(v & 1), { round, sqrt, max, min } = Math;
const wrap = (d, w) => (d << (32 - 8 * w)) >> (32 - 8 * w);

// Area-weighted normals from the mesh itself: the guess the stored ones are measured against.
function guess(p, x, n, scale) {
  const a = new Float64Array(n * 3), out = new Int32Array(n * 3);
  for (let i = 0; i < x.length; i += 3) { const A = x[i] * 3, B = x[i + 1] * 3, C = x[i + 2] * 3, ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; a[A] += nx; a[A + 1] += ny; a[A + 2] += nz; a[B] += nx; a[B + 1] += ny; a[B + 2] += nz; a[C] += nx; a[C + 1] += ny; a[C + 2] += nz; }
  for (let i = 0; i < n * 3; i += 3) { const l = sqrt(a[i] * a[i] + a[i + 1] * a[i + 1] + a[i + 2] * a[i + 2]) || 1; for (let k = 0; k < 3; k++) out[i + k] = round((a[i + k] / l) * scale); }
  return out;
}

/* ---------- writing ---------- */
export function encode(buf, { pos = 4, nor = 2, wide = 48 } = {}) {
  if (wide < 4) throw new Error('wide normals need a step of 4 or more'); // the difference has to fit in two bytes
  const view = new DataView(buf), hl = view.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), o = 4 + hl, out = [], meta = [];
  const planes = (v, w) => { const n = v.length, b = new Uint8Array(n * w); for (let i = 0; i < n; i++) for (let k = 0; k < w; k++) b[k * n + i] = (v[i] >>> (8 * k)) & 255; out.push(b); };
  const deltas = (a, st, w) => { const n = a.length / st; for (let c = 0; c < st; c++) { const v = new Uint32Array(n); let p = 0; for (let i = 0; i < n; i++) { const q = a[i * st + c]; v[i] = zig(wrap(q - p, w)); p = q; } planes(v, w); } };
  for (const h of head) {
    const n = h.n, P = new Int16Array(buf, o + h.p, n * 3), X = new (h.long ? Uint32Array : Uint16Array)(buf, o + h.x, h.i), q = new Int32Array(n * 3); for (let i = 0; i < n * 3; i++) q[i] = round(P[i] / pos);
    // triangles came in pairs, one quad each; sort the quads by shape so their corners step evenly
    const bins = new Map(), rest = []; for (let i = 0; i < X.length; ) { const t = X.subarray(i, i + 6); if (t.length === 6 && t[0] === t[3]) { let f = -1, A = t[0], B, C, D; if (t[2] === t[4]) { f = 0; B = t[1]; C = t[2]; D = t[5]; } else if (t[1] === t[5]) { f = 1; B = t[2]; C = t[1]; D = t[4]; } if (f >= 0) { const key = f + (A - B === 1 ? 0 : A - D === 1 ? 2 : 4); if (!bins.has(key)) bins.set(key, []); bins.get(key).push([A, B, C, D]); i += 6; continue; } } rest.push(X[i], X[i + 1], X[i + 2]); i += 3; }
    const m = { q: [], r: rest.length }, order = [], w = h.long ? 3 : 2; for (const f of [0, 1, 2, 3, 4, 5]) { const l = (bins.get(f) || []).sort((a, b) => a[0] - b[0] || a[1] - b[1]); m.q.push(l.length); const s = [[], [], [], []]; let a = 0, b = 0, c = 0, d = 0; for (const [A, B, C, D] of l) { const e = [A - B, B - C, A - D]; s[0].push(zig(wrap(A - a, 4))); s[1].push(zig(e[0] - b)); s[2].push(zig(e[1] - c)); s[3].push(zig(e[2] - d)); a = A; [b, c, d] = e; if (f % 2) order.push(A, C, B, A, D, C); else order.push(A, B, C, A, C, D); } s.forEach((v) => planes(v, w)); } deltas(rest, 3, w); order.push(...rest);
    deltas(q, 3, 2);
    const sc = h.wide ? 32767 : 127, st = h.wide ? wide : nor, N = new (h.wide ? Int16Array : Int8Array)(buf, o + h.q, n * 4), g = guess(q, order, n, sc), nw = h.wide ? 2 : 1; for (let k = 0; k < 3; k++) { const v = new Uint32Array(n); for (let i = 0; i < n; i++) v[i] = zig(wrap(round((N[i * 4 + k] - g[i * 3 + k]) / st), 2)) ; planes(v, 2); } { const v = new Int32Array(n); for (let i = 0; i < n; i++) v[i] = N[i * 4 + 3]; deltas(v, 1, nw); }
    for (const k of BYTES) if (h[k] >= 0) deltas(new Uint8Array(buf, o + h[k], n * 4), 4, 1); if (h.u >= 0) deltas(new Uint16Array(buf, o + h.u, n * 2), 2, 2);
    meta.push(m);
  }
  const size = out.reduce((a, b) => a + b.length, 0), body = new Uint8Array(size); let at = 0; for (const b of out) { body.set(b, at); at += b.length; }
  const j = new TextEncoder().encode(JSON.stringify({ v: 1, pos, nor, wide, head, meta, total: buf.byteLength })), file = new Uint8Array(4 + j.length + size); new DataView(file.buffer).setUint32(0, j.length, true); file.set(j, 4); file.set(body, 4 + j.length); return file; // still to be deflated
}

/* ---------- reading ---------- */
export function decode(file) {
  const jl = new DataView(file.buffer, file.byteOffset).getUint32(0, true), { pos, nor, wide, head, meta, total } = JSON.parse(new TextDecoder().decode(file.subarray(4, 4 + jl))); let at = 4 + jl;
  let hj = JSON.stringify(head); while ((hj.length + 4) % 4) hj += ' '; const o = 4 + hj.length, buf = new ArrayBuffer(total); new DataView(buf).setUint32(0, hj.length, true); new Uint8Array(buf, 4, hj.length).set(new TextEncoder().encode(hj));
  const planes = (n, w) => { const v = new Int32Array(n); for (let k = 0; k < w; k++) { const s = 8 * k; for (let i = 0; i < n; i++) v[i] |= file[at + i] << s; at += n; } return v; };
  const deltas = (a, st, w, mul = 1) => { const n = a.length / st; for (let c = 0; c < st; c++) { const v = planes(n, w); let p = 0; for (let i = 0; i < n; i++) { p = wrap(p + zag(v[i]), w); a[i * st + c] = p * mul; } } };
  head.forEach((h, z) => {
    const n = h.n, m = meta[z], w = h.long ? 3 : 2, X = new (h.long ? Uint32Array : Uint16Array)(buf, o + h.x, h.i); let t = 0;
    m.q.forEach((c, f) => { const s = [planes(c, w), planes(c, w), planes(c, w), planes(c, w)]; let A = 0, b = 0, c2 = 0, d = 0; for (let i = 0; i < c; i++) { A += zag(s[0][i]); b += zag(s[1][i]); c2 += zag(s[2][i]); d += zag(s[3][i]); const B = A - b, C = B - c2, D = A - d; if (f % 2) { X[t] = A; X[t + 1] = C; X[t + 2] = B; X[t + 3] = A; X[t + 4] = D; X[t + 5] = C; } else { X[t] = A; X[t + 1] = B; X[t + 2] = C; X[t + 3] = A; X[t + 4] = C; X[t + 5] = D; } t += 6; } }); deltas(X.subarray(t), 3, w);
    const q = new Int32Array(n * 3); deltas(q, 3, 2); const P = new Int16Array(buf, o + h.p, n * 3); for (let i = 0; i < n * 3; i++) P[i] = max(-32768, min(32767, q[i] * pos));
    const sc = h.wide ? 32767 : 127, st = h.wide ? wide : nor, N = new (h.wide ? Int16Array : Int8Array)(buf, o + h.q, n * 4), g = guess(q, X, n, sc); for (let k = 0; k < 3; k++) { const v = planes(n, 2); for (let i = 0; i < n; i++) N[i * 4 + k] = max(-sc, min(sc, g[i * 3 + k] + zag(v[i]) * st)); } { const v = new Int32Array(n); deltas(v, 1, h.wide ? 2 : 1); for (let i = 0; i < n; i++) N[i * 4 + 3] = v[i]; }
    for (const k of BYTES) if (h[k] >= 0) deltas(new Uint8Array(buf, o + h[k], n * 4), 4, 1); if (h.u >= 0) deltas(new Uint16Array(buf, o + h.u, n * 2), 2, 2);
  });
  return buf;
}

export async function fetchPack(url) {
  const el = document.querySelector(`script[data-pack="${url.split('?')[0]}"]`); // the single-file export carries its models in the page
  let r; if (el) { const s = atob(el.textContent), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); el.remove(); r = new Response(b); } else r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  let raw; if (typeof DecompressionStream === 'function') { try { raw = new Uint8Array(await new Response(r.clone().body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); } catch { raw = null; } } // zlib-wrapped, which every browser that has the API accepts
  if (!raw) { const { unzlibSync } = await import('three/addons/libs/fflate.module.js'); raw = unzlibSync(new Uint8Array(await r.arrayBuffer())); } // Safari before 16.4
  return decode(raw);
}
