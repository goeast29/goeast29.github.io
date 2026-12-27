const root = document.documentElement, body = document.body;
root.classList.add('js');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const scenes = [...document.querySelectorAll('.scene')];
const sky = window.makeSky(document.querySelector('.sky'));
if (sky) root.classList.add('gl');

/* 휴대폰과 태블릿은 창 대신 main 안에서 스크롤함. 창이 스크롤되면 사파리 주소창이 접히며 화면 높이가 바뀌어 넘기기가 어긋남 */
const touch = matchMedia('(pointer: coarse)').matches;
root.classList.toggle('touch', touch);
const main = document.querySelector('#main');
const inner = () => touch && scenes.length > 0 && root.classList.contains('paged');
const place = () => (inner() ? main.scrollTop : scrollY);
const view = () => (inner() ? main.clientHeight : innerHeight);
const jump = (y) => { if (inner()) main.scrollTop = y; else scrollTo(0, y); };

const sunLetter = document.querySelector('.word .o');
const progress = () => (scenes.length ? Math.max(0, Math.min(scenes.length - 1, place() / view())) : 2);

/* 하늘 그리기 */
let stale = true, clock = 0;
const frame = (ms) => {
  clock = still.matches ? 0 : ms;
  if (!still.matches || stale) { sky.draw(progress(), clock); stale = false; }
  requestAnimationFrame(frame);
};
const fit = () => { if (sky) { sky.size(sunLetter, place()); sky.draw(progress(), clock); } stale = true; };
if (sky) { fit(); requestAnimationFrame(frame); document.fonts.ready.then(fit); }

if (scenes.length) {
  const links = [...document.querySelectorAll('.pager a')];
  const steps = [...document.querySelectorAll('.pager button')];
  let current = -1, moving = false, startedAt = 0, lastWheel = 0;

  const mark = () => {
    const at = progress(), n = Math.round(at);
    stale = true;
    /* 터치에서는 글자가 손가락을 따라 바로 흐려지고 나타남 */
    if (touch) scenes.forEach((s, i) => { const d = Math.min(1, Math.max(0, (Math.abs(i - at) - 0.05) / 0.5)); s.style.setProperty('--seen', (1 - d * d * (3 - 2 * d)).toFixed(3)); });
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
    const was = place(), n = current;
    root.classList.add('paged');
    const fits = scenes.every((s) => s.offsetHeight <= view() + 2);
    root.classList.toggle('paged', fits);
    if (touch && Math.abs(place() - was) > 1) jump(inner() && n >= 0 ? scenes[n].offsetTop : was);
    current = -1; mark(); fit();
  };

  const go = (n) => {
    n = Math.max(0, Math.min(scenes.length - 1, n));
    const from = place(), to = scenes[n].offsetTop, box = inner() ? main : root;
    if (moving || Math.abs(to - from) < 2) return;
    if (still.matches) { jump(to); return; }
    moving = true; startedAt = performance.now();
    box.style.scrollSnapType = 'none';
    const time = 1150;
    const step = (now) => {
      if (!moving) { box.style.scrollSnapType = ''; return; }
      const p = Math.min(1, Math.max(0, now - startedAt) / time);
      const e = p < 0.5 ? 8 * p ** 4 : 1 - (-2 * p + 2) ** 4 / 2;
      jump(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
      else { moving = false; box.style.scrollSnapType = ''; }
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
  main.addEventListener('scroll', mark, { passive: true });

  /* 손가락이 닿으면 자동 넘김을 멈춤. 위쪽 메뉴나 점에서 시작한 밀기도 한 장면 넘김 */
  main.addEventListener('touchstart', () => { moving = false; }, { passive: true });
  document.querySelectorAll('.bar, .pager').forEach((el) => {
    let y0 = null;
    el.addEventListener('touchstart', (e) => { y0 = e.touches.length === 1 ? e.touches[0].clientY : null; }, { passive: true });
    el.addEventListener('touchend', (e) => {
      if (y0 === null || !inner()) return;
      const dy = y0 - e.changedTouches[0].clientY; y0 = null;
      if (Math.abs(dy) > 40) go(current + Math.sign(dy));
    }, { passive: true });
  });

  let last = innerWidth + 'x' + innerHeight, width = innerWidth;
  addEventListener('resize', () => {
    /* 터치 기기에서 높이만 바뀐 것은 주소창이 움직인 것이라 위치를 건드리지 않음 */
    if (touch && innerWidth === width) { fit(); return; }
    width = innerWidth;
    const size = innerWidth + 'x' + innerHeight; if (size === last) return; last = size;
    const n = current; measure(); if (!moving && (touch || root.classList.contains('paged'))) jump(scenes[n].offsetTop);
  });
  document.fonts.ready.then(measure);
  measure();
  const linked = scenes.find((s) => `#${s.id}` === location.hash);
  if (linked && inner()) jump(linked.offsetTop);
} else {
  let width = innerWidth;
  addEventListener('resize', () => { if (!touch || innerWidth !== width) { width = innerWidth; fit(); } });
}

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

/* 자료실: 종류(수업 자료, 선생님 도구), 학년, 과목, 분류, 검색을 함께 적용하고 고른 조건을 주소에 남김 */
const q = document.querySelector('#q');
if (q) {
  const rows = [...document.querySelectorAll('[data-library] li')];
  const kinds = [...document.querySelectorAll('.kinds button')];
  const filters = document.querySelector('[data-filters]');
  const empty = document.querySelector('[data-empty]');
  const from = new URLSearchParams(location.search);
  const state = { kind: from.get('kind') === 'tool' ? 'tool' : 'lesson', grade: from.get('grade') || '', subject: from.get('subject') || '', category: from.get('category') || '' };
  const KEYS = { lesson: ['grade', 'subject'], tool: ['category'] };
  const SUBJECTS = ['국어', '도덕', '사회', '수학', '과학', '실과', '체육', '음악', '미술', '영어', '창체'];
  const order = { grade: (a, b) => a - b, subject: (a, b) => (SUBJECTS.indexOf(a) + 1 || 99) - (SUBJECTS.indexOf(b) + 1 || 99) || a.localeCompare(b, 'ko'), category: (a, b) => a.localeCompare(b, 'ko') };
  const lessons = rows.filter((r) => r.dataset.kind === 'lesson');
  const tools = rows.filter((r) => r.dataset.kind === 'tool');

  const chips = (key, pool) => {
    const box = document.querySelector(`[data-filter="${key}"]`);
    const values = [...new Set(pool.map((r) => r.dataset[key]).filter(Boolean))].sort(order[key]);
    if (!values.includes(state[key])) state[key] = '';
    const focused = box.contains(document.activeElement) ? document.activeElement.value : null;
    box.replaceChildren(...['', ...values].map((v) => {
      const b = document.createElement('button');
      b.type = 'button'; b.value = v;
      b.textContent = v === '' ? '전체' : key === 'grade' ? `${v}학년` : v;
      b.setAttribute('aria-pressed', String(state[key] === v));
      b.addEventListener('click', () => { state[key] = v; update(); });
      return b;
    }));
    if (focused !== null) [...box.children].find((b) => b.value === focused)?.focus();
  };

  const update = () => {
    chips('grade', lessons);
    chips('subject', lessons.filter((r) => !state.grade || r.dataset.grade === state.grade));
    chips('category', tools);
    const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found = (r) => words.every((w) => r.textContent.toLowerCase().includes(w));
    const fits = (r) => KEYS[r.dataset.kind].every((k) => !state[k] || r.dataset[k] === state[k]);
    const tool = state.kind === 'tool';
    let shown = 0;
    rows.forEach((r) => { r.hidden = !(r.dataset.kind === state.kind && fits(r) && found(r)); if (!r.hidden) shown += 1; });
    kinds.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.kind === state.kind));
      b.querySelector('[data-kind-count]').textContent = rows.filter((r) => r.dataset.kind === b.dataset.kind && found(r)).length;
    });
    filters.hidden = false;
    filters.querySelectorAll('[data-for]').forEach((g) => { g.hidden = g.dataset.for !== state.kind || g.querySelectorAll('button').length < 2; });
    document.querySelector('[data-q-label]').textContent = tool ? '도구 찾기' : '자료 찾기';
    q.placeholder = tool ? '도구 이름' : '예: 6학년 사회';
    document.querySelector('[data-count]').textContent = `${tool ? '도구' : '자료'} ${shown}개`;
    empty.hidden = shown > 0;
    empty.textContent = tool && !tools.length ? '아직 올린 도구가 없습니다.' : `찾는 ${tool ? '도구가' : '자료가'} 아직 없습니다. 다른 낱말로 검색하시기 바랍니다.`;
    const to = new URLSearchParams();
    if (tool) to.set('kind', 'tool');
    KEYS[state.kind].forEach((k) => { if (state[k]) to.set(k, state[k]); });
    history.replaceState(null, '', location.pathname + (`${to}` && `?${to}`) + location.hash);
  };
  kinds.forEach((b) => b.addEventListener('click', () => { state.kind = b.dataset.kind; update(); }));
  q.addEventListener('input', update);
  update();
}
