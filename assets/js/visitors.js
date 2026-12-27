/* 방문자 수: 사이트 전체를 모든 페이지에서 세고, 숫자는 첫 페이지에만 보여 줌. 같은 브라우저는 하루에 한 번만 셈. 집계는 Abacus(무료 공개 서비스)를 씀 */
(async () => {
  const box = document.querySelector('[data-visitors]');
  const live = location.hostname === 'goeast29.github.io';
  const space = live ? 'goeast29-github-io' : 'preview-64638171';
  const base = 'https://abacus.jasoncameron.dev';
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
  const read = async (how, key) => {
    const r = await fetch(`${base}/${how}/${space}/${key}`, { referrerPolicy: 'no-referrer', cache: 'no-store' });
    if (r.status === 404) return 0;
    if (!r.ok) throw new Error(r.status);
    return (await r.json()).value;
  };
  let seen = null;
  try { seen = localStorage.getItem('visit'); } catch { /* 저장이 막힌 브라우저 */ }
  const how = seen === today ? 'get' : 'hit';
  if (!box && how === 'get') return;
  try {
    const [day, all] = await Promise.all([read(how, `day-${today}`), read(how, 'total')]);
    if (how === 'hit') try { localStorage.setItem('visit', today); } catch { /* 무시 */ }
    if (!box) return;
    box.querySelector('[data-day]').textContent = day.toLocaleString('ko-KR');
    box.querySelector('[data-all]').textContent = all.toLocaleString('ko-KR');
    box.hidden = false;
  } catch { /* 집계 서비스가 멈추면 표시하지 않음 */ }
})();
