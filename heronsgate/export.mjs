// node export.mjs <out.html>
// Packs the whole game into one HTML file that needs no network: code, three.js,
// phone models and fonts. Made for a web view inside an app (see app.js).
// First run fetches three.js (npm) and the two fonts (Google Fonts) into a cache.
// Set ESBUILD to an esbuild binary, or it is run through npx.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const here = fileURLToPath(new URL('.', import.meta.url)), out = process.argv[2], cache = process.env.CACHE || join(tmpdir(), 'heronsgate-export'), THREE = '0.170.0';
if (!out) { console.error('usage: node export.mjs <out.html>'); process.exit(1); }
mkdirSync(join(cache, 'three'), { recursive: true });
const three = join(cache, 'three/package');
if (!existsSync(three)) { execFileSync('npm', ['pack', `three@${THREE}`, '--silent'], { cwd: join(cache, 'three') }); execFileSync('tar', ['xzf', `three-${THREE}.tgz`], { cwd: join(cache, 'three') }); }

/* ---------- fonts: the Latin subset only ---------- */
const fontFile = join(cache, 'fonts.css');
if (!existsSync(fontFile)) {
  const css = await (await fetch('https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@400;500;700&family=Marcellus&display=swap', { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' } })).text(); let o = '';
  for (const [, face] of css.matchAll(/\/\* latin \*\/\s*(@font-face\s*\{[^}]*\})/g)) { const url = face.match(/url\(([^)]+)\)/)[1], b = Buffer.from(await (await fetch(url)).arrayBuffer()); o += face.replace(url, `data:font/woff2;base64,${b.toString('base64')}`).replace(/\s+/g, ' '); }
  if ((o.match(/@font-face/g) || []).length !== 4) throw new Error('expected four fonts'); writeFileSync(fontFile, o);
}

/* ---------- code ---------- */
const args = [join(here, 'main.js'), '--bundle', '--minify', '--format=esm', '--target=safari16.4', '--legal-comments=none', `--alias:three=${join(three, 'build/three.module.js')}`, `--alias:three/addons=${join(three, 'examples/jsm')}`, `--outfile=${join(cache, 'main.js')}`];
const run = (a) => (process.env.ESBUILD ? execFileSync(process.env.ESBUILD, a, { stdio: 'inherit' }) : execFileSync('npx', ['--yes', 'esbuild@0.25.12', ...a], { stdio: 'inherit' })); run(args);
const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'), code = safe(readFileSync(join(cache, 'main.js'), 'utf8')), app = safe(readFileSync(join(here, 'app.js'), 'utf8'));

/* ---------- page ---------- */
const PACKS = ['statues', 'critters', 'people', 'knight', 'raid', 'drake', 'tiger', 'undertow', 'scans-lo'], packs = PACKS.map((n) => `<script type="text/plain" data-pack="${n}.pack">${readFileSync(join(here, n + '.pack')).toString('base64')}</script>`).join('\n');
let h = readFileSync(join(here, 'index.html'), 'utf8'); const cut = (re, to = '') => { if (!re.test(h)) throw new Error('not found: ' + re); h = h.replace(re, () => to); };
cut(/<link rel="icon"[^>]*>\n/); cut(/<link rel="preconnect" href="https:\/\/cdn[^>]*>\n/); cut(/<link rel="preconnect" href="https:\/\/fonts\.googleapis[^\n]*\n/); cut(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>\n/); cut(/<link rel="preload" href="statues[^\n]*\n/); cut(/<script>\/\* one version for every module[\s\S]*?<\/script>\n/); cut(/<script type="module">import '\.\/main\.js';<\/script>\n/, '@@CODE@@\n');
cut(/<meta charset="utf-8">/, `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'none'">\n<!-- Built by relsirc.github.io/heronsgate/export.mjs. Do not edit here.\n     Includes three.js ${THREE} (MIT, (c) 2010-2024 three.js authors), fflate (MIT, (c) Arjun Barrett), and the fonts\n     Marcellus (c) Astigmatic and Alegreya Sans (c) The Alegreya Sans Project Authors, both SIL Open Font License 1.1. -->`);
cut(/<\/style>/, `
html.app,.app body{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
#leave{position:fixed;z-index:5;left:max(14px,env(safe-area-inset-left));top:max(12px,env(safe-area-inset-top));width:44px;height:44px;display:grid;place-items:center;border-radius:4px;background:rgba(18,48,58,.72)}.cine #leave{visibility:hidden}
.app #tally{left:calc(max(14px,env(safe-area-inset-left)) + 56px)}
.app #demo:not(.open) button:not(.fold){display:none}
@media (max-width:560px){.playing #leave{top:calc(max(12px,env(safe-area-inset-top)) + 50px)}.app #tally{top:calc(max(12px,env(safe-area-inset-top)) + 62px);gap:3px}.app #tally li{width:10px;height:16px}}
</style>
<style>${readFileSync(fontFile, 'utf8')}</style>`);
h = h.replace('@@CODE@@', () => `${packs}\n<script type="module">${code}</script>\n<script type="module">${app}</script>`);
const left = h.replace(/<script type="text\/plain"[^>]*>[^<]*<\/script>/g, '').match(/(?:src|href)="(?!data:|#)[^"]+"/g); if (left) throw new Error('still points outside: ' + left.join(' '));
writeFileSync(out, h); console.log(`${out}: ${(h.length / 1e6).toFixed(2)} MB (code ${(code.length / 1e6).toFixed(2)}, models ${(packs.length / 1e6).toFixed(2)})`);
