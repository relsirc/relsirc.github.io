// Runs only in the single-file export (export.mjs), inside an app's web view.
// Talks to the host through webkit.messageHandlers.heronsgate:
//   { type: 'ready' } | { type: 'failed' } | { type: 'close' } | { type: 'haptic', style: 'light' | 'medium' | 'heavy' }
// The host sets window.HeronsgateInitOptions = { demo: Boolean } before the page loads.
const post = (m) => { try { window.webkit.messageHandlers.heronsgate.postMessage(m); } catch { /* opened in an ordinary browser */ } };
const root = document.documentElement, x = document.createElement('button'); root.classList.add('app');
x.id = 'leave'; x.setAttribute('aria-label', 'Close Heronsgate'); x.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
x.onclick = () => { post({ type: 'close' }); }; document.body.append(x);

// the demo panel folds away behind one button, so it never covers a fight
const demo = document.querySelector('#demo'), fold = () => { const t = document.createElement('button'); t.className = 'fold'; t.textContent = 'Demo'; t.setAttribute('aria-expanded', 'false'); const set = (on) => { demo.classList.toggle('open', on); t.setAttribute('aria-expanded', on); }; t.onclick = (e) => { e.stopPropagation(); set(!demo.classList.contains('open')); }; demo.prepend(t); demo.addEventListener('click', () => set(false)); };
if (!demo.hidden) fold(); else { const o = new MutationObserver(() => { if (!demo.hidden) { o.disconnect(); queueMicrotask(fold); } }); o.observe(demo, { attributes: true, attributeFilter: ['hidden'] }); } // the game fills the panel while it loads

let told = false, was = 0;
const watch = () => {
  if (!told && (window.__ready || root.classList.contains('failed'))) { told = true; post({ type: window.__ready ? 'ready' : 'failed' }); }
  const g = window.__gate, k = g ? Math.max(g.raid?.S.shake || 0, g.deep?.S.shake || 0) : 0; if (k > was + 0.25) post({ type: 'haptic', style: k > 0.95 ? 'heavy' : k > 0.5 ? 'medium' : 'light' }); was = k;
  requestAnimationFrame(watch);
}; watch();
