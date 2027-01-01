const root = document.documentElement, body = document.body;
root.classList.add('js');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const scenes = [...document.querySelectorAll('.scene')];
const canvas = document.querySelector('.sky');
let sky = window.makeSky?.(canvas);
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
const progress = () => {
  if (!scenes.length) return 2;
  const y = place(), end = scenes.length - 1;
  if (root.classList.contains('paged')) return Math.max(0, Math.min(end, y / view()));
  /* 한 장면이 화면보다 길 때: 실제 장면 위치에 맞추고, 다음 장면이 꽤 올라온 뒤에 하늘을 바꿈 */
  const i = Math.max(0, scenes.findLastIndex((s) => s.offsetTop <= y + 1));
  if (i === end) return end;
  return i + Math.max(0, ((y - scenes[i].offsetTop) / (scenes[i + 1].offsetTop - scenes[i].offsetTop) - 0.3) / 0.7);
};

/* 하늘 그리기 */
let stale = true, clock = 0, drawn = 0;
const frame = (ms) => {
  clock = still.matches ? 0 : ms;
  /* 배터리 절약: 자료실은 바뀔 때만, 첫 페이지는 가만히 있을 때 1초에 30번만 그림 */
  if (sky && (stale || (scenes.length && !still.matches && ms - drawn > 30))) { sky.draw(progress(), clock); stale = false; drawn = ms; }
  requestAnimationFrame(frame);
};
const fit = () => { if (sky) { sky.size(sunLetter, place()); sky.draw(progress(), clock); } stale = true; };
if (sky) { fit(); requestAnimationFrame(frame); document.fonts.ready.then(fit); }
/* 그리는 도중 그래픽이 끊기면 바탕색으로 바꾸고, 돌아오면 다시 그림 */
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); sky = null; root.classList.remove('gl'); });
canvas.addEventListener('webglcontextrestored', () => { sky = window.makeSky?.(canvas); if (sky) { root.classList.add('gl'); fit(); } });

if (scenes.length) {
  const links = [...document.querySelectorAll('.pager a')];
  const steps = [...document.querySelectorAll('.pager button')];
  let current = -1, moving = false, startedAt = 0, lastWheel = 0, ready = false;
  const kept = scenes[history.state?.scene];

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
    /* 다른 페이지에 갔다가 뒤로 오면 보던 화면을 다시 엶 */
    if (ready) try { history.replaceState({ scene: n }, ''); } catch { /* 기억하지 못해도 넘기기는 됨 */ }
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
  /* Tab 키로 다른 화면의 링크에 가면 그 화면에 딱 맞춤 */
  main.addEventListener('focusin', (e) => {
    const s = e.target.closest('.scene');
    if (!s || !root.classList.contains('paged') || !e.target.matches(':focus-visible')) return;
    const fix = () => { if (document.activeElement === e.target && Math.abs(place() - s.offsetTop) > 1) { moving = false; jump(s.offsetTop); } };
    fix(); requestAnimationFrame(fix);
  });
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
  const linked = kept ?? scenes.find((s) => `#${s.id}` === location.hash);
  if (linked && inner()) jump(linked.offsetTop);
  ready = true;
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

/* 자료실: 종류(수업 자료, 교실 놀이, 선생님 도구), 학년, 과목, 검색을 함께 적용하고 고른 조건을 주소에 남김 */
const q = document.querySelector('#q');
if (q) {
  const rows = [...document.querySelectorAll('[data-library] li')];
  const kinds = [...document.querySelectorAll('.kinds button')];
  const filters = document.querySelector('[data-filters]');
  const empty = document.querySelector('[data-empty]');
  const elsewhere = document.querySelector('[data-elsewhere]');
  const texts = new Map(rows.map((r) => [r, r.textContent.toLowerCase()]));
  const from = new URLSearchParams(location.search);
  const KINDS = {
    lesson: { name: '수업 자료', word: '자료', hint: '예: 6학년 사회', keys: ['grade', 'subject'] },
    play: { name: '교실 놀이', word: '놀이', hint: '놀이 이름', keys: [] },
    tool: { name: '선생님 도구', word: '도구', hint: '도구 이름', keys: [] },
  };
  /* 교실 놀이가 선생님 도구 안에 있을 때의 주소(category)도 새 탭으로 열림 */
  const asked = from.has('category') ? 'play' : from.get('kind');
  const state = { kind: Object.hasOwn(KINDS, asked) ? asked : 'lesson', grade: from.get('grade') || '', subject: from.get('subject') || '' };
  const SUBJECTS = ['국어', '도덕', '사회', '수학', '과학', '실과', '체육', '음악', '미술', '영어', '창체'];
  const order = { grade: (a, b) => a - b, subject: (a, b) => (SUBJECTS.indexOf(a) + 1 || 99) - (SUBJECTS.indexOf(b) + 1 || 99) || a.localeCompare(b, 'ko') };
  const lessons = rows.filter((r) => r.dataset.kind === 'lesson');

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
    const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found = (r) => words.every((w) => texts.get(r).includes(w));
    const fits = (r) => KINDS[r.dataset.kind].keys.every((k) => !state[k] || r.dataset[k] === state[k]);
    const { name, word, hint, keys } = KINDS[state.kind];
    const count = (kind) => rows.filter((r) => r.dataset.kind === kind && found(r)).length;
    let shown = 0;
    rows.forEach((r) => { r.hidden = !(r.dataset.kind === state.kind && fits(r) && found(r)); if (!r.hidden) shown += 1; });
    kinds.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.kind === state.kind));
      b.querySelector('[data-kind-count]').textContent = count(b.dataset.kind);
    });
    filters.hidden = false;
    filters.querySelectorAll('[data-for]').forEach((g) => { g.hidden = g.dataset.for !== state.kind || g.querySelectorAll('button').length < 2; });
    document.querySelector('[data-q-label]').textContent = `${word} 찾기`;
    q.placeholder = hint;
    document.querySelector('[data-count]').textContent = `${word} ${shown}개`;
    empty.hidden = shown > 0;
    empty.textContent = `찾는 ${word}가 아직 없습니다. 다른 낱말로 검색하시기 바랍니다.`;
    /* 여기에 없으면 다른 조건이나 다른 종류에서 찾은 것을 알려 줌 */
    const same = count(state.kind);
    const there = Object.keys(KINDS).filter((k) => k !== state.kind).sort((a, b) => count(b) - count(a))[0];
    const other = count(there);
    elsewhere.hidden = shown > 0 || !(same || (words.length && other));
    if (!elsewhere.hidden) {
      empty.textContent = same ? `고른 조건에는 없고, 전체에서 ${same}개를 찾았습니다.` : `${name}에는 없고, ${KINDS[there].name}에서 ${other}개를 찾았습니다.`;
      elsewhere.textContent = same ? '전체에서 보기' : `${KINDS[there].name}에서 보기`;
      elsewhere.onclick = () => { KINDS.lesson.keys.forEach((k) => { state[k] = ''; }); if (!same) state.kind = there; update(); q.focus(); };
    }
    const to = new URLSearchParams();
    if (state.kind !== 'lesson') to.set('kind', state.kind);
    keys.forEach((k) => { if (state[k]) to.set(k, state[k]); });
    history.replaceState(null, '', location.pathname + (`${to}` && `?${to}`) + location.hash);
  };
  kinds.forEach((b) => b.addEventListener('click', () => { state.kind = b.dataset.kind; update(); }));
  q.addEventListener('input', update);
  update();

  /* 올린 지 14일이 안 된 것에 표시 */
  rows.forEach((r) => {
    if (!(Date.now() - new Date(`${r.dataset.date}T00:00:00+09:00`) < 14 * 864e5)) return;
    const b = document.createElement('span');
    b.className = 'fresh'; b.textContent = `새 ${KINDS[r.dataset.kind].word}`;
    r.querySelector('h3').append(' ', b);
  });

  /* 이메일 주소 복사. 복사가 막힌 브라우저에서는 주소를 선택해 줌 */
  const copy = document.querySelector('[data-copy]');
  if (copy) {
    const mail = document.querySelector('[data-mail]'), done = document.querySelector('[data-copied]');
    let timer;
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(mail.textContent);
        done.textContent = '복사했습니다';
      } catch {
        getSelection().selectAllChildren(mail);
        done.textContent = '주소를 선택했습니다. 직접 복사하시기 바랍니다';
      }
      clearTimeout(timer); timer = setTimeout(() => { done.textContent = ''; }, 4000);
    });
  }

  /* 수업 안내: data-guide가 있는 자료에 단추를 만듦 */
  rows.forEach((r) => {
    const g = r.dataset.guide && document.getElementById(r.dataset.guide);
    if (!g) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'guide-open'; b.textContent = '수업 안내'; b.setAttribute('aria-haspopup', 'dialog');
    b.addEventListener('click', () => { g.showModal(); g.scrollTop = 0; });
    g.addEventListener('click', (e) => { if (e.target === g) g.close(); });
    r.querySelector('h3').parentElement.append(b);
  });

  /* QR코드: 링크가 있는 자료마다 단추를 만들고, 누르면 크게 보여 줌 */
  const box = document.createElement('dialog');
  box.className = 'qr'; box.setAttribute('aria-labelledby', 'qr-title');
  box.innerHTML = '<h2 id="qr-title"></h2><div class="qr__code" role="img" aria-label="QR코드"></div><p></p><button class="go" type="button">닫기</button>';
  document.body.append(box);
  box.querySelector('button').addEventListener('click', () => box.close());
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
  let maker;
  const load = () => (maker ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'assets/vendor/qrcode-generator-2.0.4.js'; s.onload = ok; s.onerror = () => { maker = undefined; no(); };
    document.head.append(s);
  }));
  rows.forEach((r) => {
    const a = r.querySelector('h3 a');
    if (!a) return;
    const b = document.createElement('button'), name = a.textContent;
    b.type = 'button'; b.className = 'qr-open'; b.textContent = 'QR코드'; b.setAttribute('aria-label', `${name} QR코드 보기`);
    b.addEventListener('click', async () => {
      const say = box.querySelector('p');
      box.querySelector('h2').textContent = name;
      try { await load(); } catch {
        box.classList.add('qr--lost'); say.textContent = 'QR코드를 만들지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주시기 바랍니다.';
        if (!box.open) box.showModal();
        return;
      }
      box.classList.remove('qr--lost');
      const code = window.qrcode(0, 'M');
      code.addData(a.href); code.make();
      box.querySelector('.qr__code').innerHTML = code.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
      say.textContent = a.href.replace(/^https:\/\/|\/$/g, '');
      if (!box.open) box.showModal();
    });
    r.querySelector('.file').before(b);
  });
}
