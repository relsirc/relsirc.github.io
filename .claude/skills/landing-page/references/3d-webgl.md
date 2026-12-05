# Ambitious 3D that ships

## What "ambitious" means here

The user asks for ambitious 3D every time. Ambitious doesn't mean more polygons. It means **the scene is the product's story, and you can play with it**:

- Hanabi Finder: a night map of Japan with one light pillar per real festival, a month scrubber, and a live countdown. Then a firework shell whose particles morph into each feature as you scroll.
- ORATI: a stage with a glowing rehearsal-timeline ring and an interactive run-through.
- Train Nap: a night commute scroll story, a Dynamic Island close-up, and a sunrise ending on the real wake screen.

Ask "what would make someone screenshot this?" Then aim for:

- **Real data** driving the geometry (festival lat/lng, dates, shell counts).
- **The real UI** as the payoff (App Store screenshots as textures).
- **An interaction** (scrub, hold, drag, slider), not only scroll.
- **Moments:** a morph, a reveal, an overrun flash, a sunrise.
- **Craft:** custom shaders, GPU particles, instancing, bloom tuned per scene, fog and colour grading that match the brand palette.

Propose three different metaphors (e.g. map vs object story vs abstract river), each with its own signature moment.

## Architecture (copy from `orati/`, `train-nap/`, `hanabi-finder/`)

1. **Head classifier**, inline in `<head>` before CSS:
   ```js
   (function(){
     var d=document.documentElement,rm=false,gl=false;
     try{rm=matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){}
     try{gl=!!document.createElement('canvas').getContext('webgl2');}catch(e){}
     d.className='js'+(gl?' gl':' no-gl')+(rm?' rm':'')+(gl&&!rm?' immersive':'');
     window.__fail=function(){d.classList.remove('gl','immersive','gl-ready');d.classList.add('no-gl');};
     window.__arm=function(ms){setTimeout(function(){if(!window.__ready&&d.classList.contains('gl'))window.__fail();},ms);};
   })();
   ```
   CSS then styles `html.immersive` (pinned scroll story), `html.no-gl` (CSS version of the scene), and `html:not(.immersive)` (cards flow normally).
2. **Importmap** pinning three: `three@0.170.0/build/three.module.min.js` and `three/addons/` from jsDelivr. Add `preconnect` to cdn.jsdelivr.net.
3. **Deferred loader** at the end of `<body>`. On `load`, call `requestIdleCallback(go,{timeout:1500})`. `go` arms a 15 s fallback timer, then appends `<script type="module" src="stage.js">` with `onerror = __fail`.
4. **`stage.js`**: `try { boot() } catch (e) { __fail() }`. Set `__ready = true` and add `gl-ready` after the first frame renders.
5. **One renderer, one active scene.** A second scene (e.g. the shell story) is created lazily when its section nears the viewport, with shaders pre-compiled via `renderer.compileAsync`.
6. **Render loop gating:**
   - Start and stop with IntersectionObserver on the canvas and `visibilitychange`.
   - Halve the frame rate when idle.
   - Reduced motion: render still frames on demand, with no loop.

## Mobile budget

- `MOBILE = innerWidth < 760 || (matchMedia('(pointer: coarse)').matches && innerWidth < 1100)`.
- Pixel ratio `min(devicePixelRatio, MOBILE ? 1.25 : 1.5)`. `antialias:false` (bloom hides it).
- On phones:
  - fewer particles and instances (roughly half);
  - half-resolution bloom;
  - shadows off;
  - no backdrop blur behind panels.
- Separate camera framing for portrait. Check that the focal object is visible and nothing covers the copy.

## Tuning pitfalls we hit (see mistakes.md for the full list)

- **Bloom blowout:**
  - UnrealBloomPass with threshold ~0.9 and strength 0.38 (mobile) to 0.45 (desktop).
  - Screen textures `toneMapped:false` with a colour multiplier below the threshold.
  - Clamp additive particle brightness.
  - Check the brightest frame of the story.
- **Scroll smoothing:**
  - `dt = min((now - last)/1000, 0.1)`.
  - `s += (target - s) * (1 - Math.exp(-dt * 6))`.
  - If `|target - s| > 1`, snap to `target - sign*0.3`.
  - A smaller `dt` cap makes slow devices lag badly.
- **Tone mapping:** ACESFilmic, exposure ~0.9. `outputColorSpace = SRGB`. End the composer with an OutputPass.
- **Text in 3D:** use CanvasTexture for labels. Keep real copy in HTML so it stays searchable and accessible.
- **Runtime fetches** (e.g. coastline TopoJSON): show the scene without them if they fail.

## Fallbacks are a design, not an error state

- **`no-gl`:** a CSS or SVG version of the same composition (gradient night sky with CSS light dots, a static device with the screenshot). Same copy, same CTAs.
- **Reduced motion:** a static, well-composed frame. Steps flow as cards instead of pinning.
- **Timeout (15 s):** same as `no-gl`. Nobody should ever see a blank hero.

## Accessibility

- The canvas is `aria-hidden="true"`. Every fact in the scene also exists in HTML.
- Interactive toys get keyboard support and `aria-pressed`/`aria-label`.
- Don't trap scroll. Pinned sections are plain tall sections with `position:sticky`.
