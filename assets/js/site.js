const root = document.documentElement, body = document.body;
root.classList.add('js');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const scenes = [...document.querySelectorAll('.scene')];
const sky = window.makeSky(document.querySelector('.sky'));
if (sky) root.classList.add('gl');

const sunLetter = document.querySelector('.word .o');
const progress = () => (scenes.length ? Math.max(0, Math.min(scenes.length - 1, scrollY / innerHeight)) : 2);

/* 하늘 그리기 */
let stale = true;
const frame = (ms) => {
  if (!still.matches || stale) { sky.draw(progress(), still.matches ? 0 : ms); stale = false; }
  requestAnimationFrame(frame);
};
const fit = () => { if (sky) sky.size(sunLetter); stale = true; };
if (sky) { fit(); requestAnimationFrame(frame); document.fonts.ready.then(fit); }

if (scenes.length) {
  const links = [...document.querySelectorAll('.pager a')];
  const steps = [...document.querySelectorAll('.pager button')];
  let current = -1, moving = false, startedAt = 0, lastWheel = 0;

  const mark = () => {
    const n = Math.round(progress());
    stale = true;
    if (n === current) return;
    current = n;
    body.dataset.scene = n;
    body.dataset.tone = scenes[n].classList.contains('scene--day') ? 'day' : 'night';
    scenes.forEach((s, i) => s.classList.toggle('is-on', i === n || !root.classList.contains('paged')));
    links.forEach((a, i) => (i === n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    steps.forEach((b) => { b.disabled = !scenes[n + Number(b.dataset.step)]; });
  };

  /* 내용이 한 화면에 다 들어갈 때만 한 장면씩 넘김 */
  const measure = () => {
    root.classList.add('paged');
    const fits = scenes.every((s) => s.offsetHeight <= innerHeight + 2);
    root.classList.toggle('paged', fits);
    current = -1; mark(); fit();
  };

  const go = (n) => {
    n = Math.max(0, Math.min(scenes.length - 1, n));
    const from = scrollY, to = scenes[n].offsetTop;
    if (moving || Math.abs(to - from) < 2) return;
    if (still.matches) { scrollTo(0, to); return; }
    moving = true; startedAt = performance.now();
    root.style.scrollSnapType = 'none';
    const time = 1150;
    const step = (now) => {
      const p = Math.min(1, Math.max(0, now - startedAt) / time);
      const e = p < 0.5 ? 8 * p ** 4 : 1 - (-2 * p + 2) ** 4 / 2;
      scrollTo(0, from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
      else { moving = false; root.style.scrollSnapType = ''; }
    };
    requestAnimationFrame(step);
  };

  addEventListener('wheel', (e) => {
    if (!root.classList.contains('paged') || e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    e.preventDefault();
    const now = performance.now(), quiet = now - lastWheel > 160;
    lastWheel = now;
    /* 트랙패드 관성은 같은 동작으로 보고 한 장면만 넘김 */
    if (moving || Math.abs(e.deltaY) < 4 || !(quiet || (now - startedAt > 1500 && Math.abs(e.deltaY) >= 100))) return;
    go(current + Math.sign(e.deltaY));
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (!root.classList.contains('paged') || e.ctrlKey || e.metaKey || e.altKey) return;
    const onControl = e.target.closest('a, button, input');
    const to = { ArrowDown: current + 1, PageDown: current + 1, ArrowUp: current - 1, PageUp: current - 1, Home: 0, End: scenes.length - 1 }[e.key]
      ?? (e.key === ' ' && !onControl ? current + (e.shiftKey ? -1 : 1) : undefined);
    if (to === undefined) return;
    e.preventDefault(); go(to);
  });

  document.querySelectorAll('a[data-scene-link]').forEach((a) => a.addEventListener('click', (e) => {
    if (!root.classList.contains('paged')) return;
    e.preventDefault(); go(scenes.findIndex((s) => `#${s.id}` === a.hash));
  }));
  steps.forEach((b) => b.addEventListener('click', () => go(current + Number(b.dataset.step))));
  addEventListener('scroll', mark, { passive: true });
  let last = innerWidth + 'x' + innerHeight;
  addEventListener('resize', () => {
    const size = innerWidth + 'x' + innerHeight; if (size === last) return; last = size;
    const n = current; measure(); if (!moving && root.classList.contains('paged')) scrollTo(0, scenes[n].offsetTop);
  });
  document.fonts.ready.then(measure);
  measure();
} else addEventListener('resize', fit);

/* 자료실 보기 방식: 처음에는 썸네일, 고른 방식은 창을 닫을 때까지 기억 */
const views = [...document.querySelectorAll('.views button')];
if (views.length) {
  const show = (name) => {
    document.querySelector('[data-library]').className = name;
    views.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
  };
  views.forEach((b) => b.addEventListener('click', () => {
    show(b.dataset.view);
    try { sessionStorage.setItem('view', b.dataset.view); } catch { /* 저장이 막혀도 보기는 바뀜 */ }
  }));
  try { if (sessionStorage.getItem('view') === 'list') show('list'); } catch { /* 기본 보기 유지 */ }
}

/* 자료실 검색 */
const q = document.querySelector('#q');
if (q) {
  const rows = [...document.querySelectorAll('[data-library] li')];
  q.addEventListener('input', () => {
    const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    rows.forEach((r) => { const text = r.textContent.toLowerCase(); r.hidden = !words.every((w) => text.includes(w)); if (!r.hidden) shown += 1; });
    document.querySelector('[data-count]').textContent = `자료 ${shown}개`;
    document.querySelector('[data-empty]').hidden = shown > 0;
  });
}
