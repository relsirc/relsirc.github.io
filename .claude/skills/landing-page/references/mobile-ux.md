# Engaging UX that stays fast on a phone

Most visitors arrive on a phone, often from a search or an AI answer, and decide within a few seconds. The page has to show what the app does at once, then reward scrolling.

## Engagement patterns (what's working in late 2026, and what worked here)

Industry signals from mid-to-late 2026:
- 3D is mainstream now. A well-made 3D hero no longer stands out by itself, but a badly tuned one still does.
- The bar has moved to **one earned 3D moment per page** that carries the story, with scroll driving the narrative.
- Motion is selective: one or two tuned reveals, not everything animating on scroll.
- Kinetic, large typography carries the hero.
- Every immersive page has a static fallback that keeps the same look and the same conversion path.

Patterns that shipped here, ranked by how well they engage:

1. **Live data in the hero.** Hanabi's "next show" countdown and a map lit with every real festival. Visitors see the product's value (the data) before reading a word. Use real data, never placeholders.
2. **A hands-on toy of the core feature.** ORATI's interactive run-through (hold to speak, watch a block run long) and Train Nap's wake-radius slider. A ten-second play is worth a paragraph of features. Keep it to one gesture, and make it work by keyboard (`aria-pressed`, Space/Enter) and touch (`pointerdown` with pointer capture).
3. **A scroll-pinned story with 3–6 beats.** Hanabi's firework shell whose particles morph into each feature; Train Nap's night commute that ends at sunrise on the real wake screen. One idea per screen; the copy panel sits over the scene.
4. **The real app screen inside the 3D device.** Use App Store screenshots as textures; the payoff frame is the actual UI.
5. **A signature moment that echoes the product:** ORATI's coral "overrun" flash, the Dynamic Island close-up.
6. **Same CTA three times:** nav, hero, and a full-height final section, plus the Smart App Banner on iOS Safari.
7. **Proof and trust:** privacy in plain words ("on-device, no account"), FAQ, links to the support and privacy pages. Never fake ratings or download counts.

Also worth trying (not yet built here):
- A QR code beside the App Store badge on desktop.
- Typography that reacts to scroll.
- View Transitions between hub and detail pages.

## Mobile layout rules

- `html{overflow-x:clip}`, then check `scrollWidth <= innerWidth` at 375px.
- `viewport-fit=cover`, and pad fixed bars with `env(safe-area-inset-*)`.
- Copy sits in panels (`backdrop-filter` only on desktop; on phones use a solid panel, which is cheaper) above or below the 3D focal point, never on top of the device or map.
- Hide decorative HUDs and legends at ≤767px.
- Tap targets ≥ 44px. Primary CTA reachable without pinch.
- Pinned scroll sections: use slightly taller steps on phones (`min-height:108vh`, content aligned to the bottom) so text doesn't fight the scene.
- Test the `no-gl` and `rm` layouts on a phone width too. They're a full design, not a broken fallback.

## Performance budget

| Item | Target |
|---|---|
| LCP element | Text or a still image, never the WebGL canvas |
| First paint | No 3D or three.js on the critical path; scene module loads after `load` + `requestIdleCallback` |
| INP | Scroll handlers passive and cheap (store `scrollY`; read it in rAF). Interactions update CSS or state, never block on GPU work |
| DPR | ≤1.25 phone, ≤1.5 desktop |
| Fonts | `preconnect` + `display=swap`, at most 2 families |
| Images | Sized (`width`/`height`), `loading="lazy"` below the fold, compressed |
| Loops | Stop when off-screen (IntersectionObserver) or hidden (`visibilitychange`); halve the frame rate when idle |

## CSS-first motion

For reveals, parallax and progress bars, use native CSS scroll-driven animations (`animation-timeline: view()` / `scroll()`) or an IntersectionObserver that adds a class once. Only animate `transform` and `opacity`. Wrap motion in `@media (prefers-reduced-motion:no-preference)`. Turn `scroll-behavior:smooth` on only under that same query.

Sources (Dec 2026 research, mostly industry blogs; treat specific numbers as indicative):
- [Figma web design trends 2026](https://www.figma.com/resource-library/web-design-trends/)
- [Scrollytelling trends 2026](https://svilenkovic.com/3d/scrollytelling-trends-2026)
- [Best three.js websites 2026](https://www.utsubo.com/blog/best-threejs-websites-2026)
- [What's actually shipping](https://aidxn.com/blog/web-design-trends-2026/)
- [Core Web Vitals for animation-heavy sites](https://www.hontran.dev/blog/core-web-vitals-for-animation-heavy-sites)
- [WebGL on low-end devices](https://dark-moon.org/blog/webgl-performance-low-end-devices/)
- [Native scroll-driven animations and View Transitions](https://mintec.co/blog/scroll-driven-view-transitions-css-2026/)
