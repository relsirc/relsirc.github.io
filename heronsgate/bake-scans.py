#!/usr/bin/env python3
"""python3 bake-scans.py <folder with the source JPGs> [preview.jpg]

Builds scans.pack (desktop) and scans-lo.pack (phones): the scanned stone, wood,
slate, plaster, grass, rock and pebbles the town is faced with. Needs Pillow and numpy.

Sources are from Poly Haven (https://polyhaven.com), CC0, 1k JPG, three files each
(<name>_diff_1k.jpg, <name>_nor_gl_1k.jpg, <name>_arm_1k.jpg):
cobblestone_floor_08 white_rough_plaster roof_slates_03
weathered_planks rock_face_03 leafy_grass ganges_river_pebbles

Walls and roofs are tinted by vertex colour, so every scan is brought to the mean
colour the town was painted for; only its detail is kept.
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image

SRC, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
load = lambda n, k: np.asarray(Image.open(f'{SRC}/{n}_{k}_1k.jpg').convert('RGB'), np.float32) / 255
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
lum = lambda c: c @ np.array([.3, .59, .11], np.float32)

def match(c, mean, keep=1.0, chroma=1.0):
    """Linear colour -> sRGB with the given mean; keep scales contrast, chroma the colour variation."""
    m = c.mean((0, 1)); r = c / m; g = lum(r)[..., None]; r = g + (r - g) * chroma
    r = np.clip(r, 1e-3, None) ** keep
    for _ in range(3): r = np.clip(r, 0, 1 / np.array(mean)); r /= r.mean((0, 1))
    return np.clip(srgb(r * np.array(mean)), 0, 1)

def resize(a, w, h=None):
    h = h or w; im = [Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS) for i in range(a.shape[2])]
    return np.stack([np.asarray(i) for i in im], -1)

def noise(S, f, oct, seed):  # tiling value noise, 0..1
    rs, out, amp = np.random.RandomState(seed), np.zeros((S, S), np.float32), 1.
    for _ in range(oct):
        g = rs.rand(f, f); u = np.arange(S) / S * f; i = u.astype(int); t = u - i; t = t * t * (3 - 2 * t); j = (i + 1) % f
        a = g[np.ix_(i, i)] * (1 - t) + g[np.ix_(i, j)] * t; b = g[np.ix_(j, i)] * (1 - t) + g[np.ix_(j, j)] * t
        out += amp * (a * (1 - t[:, None]) + b * t[:, None]); amp *= .5; f *= 2
    return (out - out.min()) / (out.max() - out.min())

def normals(H, metres, relief):  # image rows run down, +y is up
    s = relief * H.shape[0] / metres / 2
    return np.stack([(np.roll(H, 1, 1) - np.roll(H, -1, 1)) * s, (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * s], -1)

def pack_n(xy): l = np.sqrt((xy ** 2).sum(-1) + 1); return np.stack([xy[..., 0] / l, xy[..., 1] / l, 1 / l], -1) * .5 + .5
def slopes(n): n = n * 2 - 1; s = n[..., :2] / np.clip(n[..., 2:], .25, None); return s - s.mean((0, 1))

def walls():
    """Hand-cut blocks laid in our own courses, each cut from a different piece of the scans."""
    S, M, N = 1536, 4.0, 8; px = S / M; rs = np.random.RandomState(8)
    rock, rn, ra = lin(load('rock_face_03', 'diff')), slopes(load('rock_face_03', 'nor_gl')), load('rock_face_03', 'arm')
    rock = rock / rock.mean((0, 1))
    k = int(2.4 * px); rock, rn, ra = np.clip(resize(rock, k), .02, None), resize(rn, k), np.clip(resize(ra, k), 0, 1)
    col, nor, H, ao, ro = np.zeros((S, S, 3), np.float32), np.zeros((S, S, 2), np.float32), np.zeros((S, S), np.float32), np.ones((S, S), np.float32), np.ones((S, S), np.float32)
    b, fine, wob = noise(S, 22, 4, 3), noise(S, 150, 2, 4), noise(S, 9, 3, 5)
    Y, X = np.mgrid[0:S, 0:S].astype(np.float32); ch = S / N
    pal = np.array([[1.08, 1.06, 1.02], [1., .99, .98], [.9, .92, .95], [1.1, 1.02, .9], [.93, .9, .88], [1.04, .97, .9], [.86, .86, .86]])
    for r in range(N):
        cuts = [rs.rand() * .4]
        while cuts[-1] < M - .5: cuts.append(cuts[-1] + .48 + rs.rand() * .62)
        if cuts[0] + M - cuts[-1] < .4: cuts.pop()
        y0 = int(r * ch) - 8; ys = np.arange(y0, y0 + int(ch) + 16) % S
        for i, a in enumerate(cuts):
            e = cuts[i + 1] if i + 1 < len(cuts) else cuts[0] + M; x0 = int(a * px) - 8; w = int((e - a) * px) + 16; xs = np.arange(x0, x0 + w) % S; I = np.ix_(ys, xs)
            lx = (np.arange(w) - w / 2)[None] + (b[I] - .5) * 6; ly = (np.arange(len(ys)) - len(ys) / 2)[:, None] + (wob[I] - .5) * 5
            hw, hh, R = (w - 16) / 2 - 2.2, ch / 2 - 2.2, 8 + rs.rand() * 9; qa, qb = np.abs(lx) - hw + R, np.abs(ly) - hh + R
            d = (R - np.hypot(np.maximum(qa, 0), np.maximum(qb, 0)) - np.minimum(np.maximum(qa, qb), 0)) / px - np.maximum(0, b[I] - .64) * .16
            f = ss(0, .024, d); j = ss(-.004, .006, d); oy, ox = rs.randint(k), rs.randint(k); P = np.ix_((ys + oy) % k, (xs + ox) % k); flip = 1 if rs.rand() < .5 else -1
            ru, sl = rs.rand(), rock[P]; g = lum(sl)[..., None]; st = (g + (sl - g) * .55) ** (.34 + .36 * ru) * pal[rs.randint(len(pal))] * (.84 + rs.rand() * .3) * (.9 + .2 * b[I])[..., None]
            edge = 1 + .1 * ss(.034, .012, d) * f - .22 * ss(.012, 0., d)
            J = j[..., None]; col[I] = col[I] * (1 - J) + st * edge[..., None] * J; nor[I] = nor[I] * (1 - J) + rn[P] * (.4 + .45 * ru) * J
            tilt = (rs.rand() - .5) * lx / w * .5 + (rs.rand() - .5) * ly / ch * .5; H[I] = np.maximum(H[I], f * (.75 + tilt * .5 + (rs.rand() - .5) * .22 + (b[I] - .5) * .2)); ao[I] = np.minimum(ao[I], 1) * (1 - j) + j * (.62 + .38 * ss(0, .05, d)) * ra[P][..., 0]; ro[I] = ro[I] * (1 - j) + j * np.clip(ra[P][..., 1] * 1.04, 0, 1)
    mort = np.array([.66, .6, .52]) * (.6 + .6 * fine + .3 * (b - .5))[..., None];
    joint = ss(.2, .04, H)[..., None]; col = col * (1 - joint) + mort * joint; ao = np.where(H < .04, .78, ao)
    col *= (.35 + .65 * ao)[..., None]; H += joint[..., 0] * fine * .1
    nor = nor + normals(H, M, .036); return dict(m=[M, M], c=match(col, [.566, .518, .455], .95), n=pack_n(nor), r=ro)

def plain(name, metres, mean, keep=1., chroma=1., ao=.6, bump=1., rough=(1., 0.), crop=None):
    c, n, a = lin(load(name, 'diff')), slopes(load(name, 'nor_gl')), load(name, 'arm'); m = [metres, metres]
    if crop:
        y0, y1 = crop; m[1] = metres * (y1 - y0) / 1024; c, n, a = (resize(q[y0:y1], 1024) for q in (c, n, a))
    c = c * (1 - ao + ao * a[..., :1]); return dict(m=m, c=match(np.clip(c, 1e-4, None), mean, keep, chroma), n=pack_n(n * bump), r=np.clip(a[..., 1] * rough[0] + rough[1], 0, 1))

def slate_rows():  # the scan starts with a ridge; start below it and end on a whole course
    g = lum(load('roof_slates_03', 'diff')).mean(1); g = g - np.convolve(np.pad(g, 20, mode='edge'), np.ones(41) / 41, 'valid'); e = [y for y in range(90, 1015) if g[y] == g[max(0, y - 14):y + 15].min()]; return e[0], e[-1]

T = {
    'ashlar': walls(),
    'setts': plain('cobblestone_floor_08', 2.3, [.503, .458, .382], 1.05, .75, .8, 1.15, (1.05, .06)),
    'plaster': plain('white_rough_plaster', 3.1, [.71, .678, .62], .5, .8, .4, .9, (.6, .42)),
    'scales': plain('roof_slates_03', 3.3, [.54, .53, .525], .78, .8, .6, 1.7, (1.1, .06), slate_rows()),
    'wood': plain('weathered_planks', 1.9, [.5, .43, .35], .95, .8, .8, 1.2, (1., .02)),
    'grass': plain('leafy_grass', 2.6, [.6, .6, .4], .85, .9, .7, .8, (1., .1)),
    'rock': plain('rock_face_03', 4.2, [.33, .27, .205], 1.25, .8, .9, 1.5),
    'pebbles': plain('ganges_river_pebbles', 2.4, [.26, .245, .2], .95, .8, .9, 1., (1., 0.)),
}
img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
def write(out, scale, qc, qn):
    head, blobs, o = {}, [], 0
    for k, t in T.items():
        S = int(t['c'].shape[0] * scale); head[k] = {'m': [round(v, 4) for v in t['m']]}
        for z, s, q in (('c', S, qc), ('n', min(S, int(1024 * scale)), qn), ('r', S // 2 if S < 1200 else S // 3, 70)):
            if k in ('pebbles', 'grass') and z == 'r' : continue
            b = io.BytesIO(); img(t[z]).resize((s, s), Image.LANCZOS).save(b, 'WEBP', quality=q, method=6); b = b.getvalue(); head[k][z] = [o, len(b)]; blobs.append(b); o += len(b)
    h = json.dumps(head).encode(); open(os.path.join(HERE, out), 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blobs)); print(out, round((o + len(h)) / 1e6, 2), 'MB')
write('scans.pack', 1, 76, 80); write('scans-lo.pack', .75, 74, 78)
if len(sys.argv) > 2:
    W = Image.new('RGB', (1800, 1350))
    for i, (k, t) in enumerate(T.items()): W.paste(img(t['c']).resize((450, 450)), (i % 4 * 450, i // 4 * 450))
    W.paste(img(T['ashlar']['n']).resize((450, 450)), (0, 900)); W.paste(img(T['ashlar']['r']).resize((450, 450)).convert('RGB'), (450, 900)); W.paste(img(np.tile(T['scales']['c'], (2, 1, 1))).resize((450, 450)), (900, 900)); W.paste(img(T['scales']['n']).resize((450, 450)), (1350, 900)); W.save(sys.argv[2])
    print('slate rows', slate_rows())
