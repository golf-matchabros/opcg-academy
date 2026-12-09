// 대전판 오른쪽 패널: 카드 / 효과 / 로그 / 설정을 탭으로 (한 번에 하나만 크게 보여줌)
const TABS = [['card', '카드', '.desk-inspector'], ['fx', '효과', '.effect-archive'], ['log', '로그', '.match-log'], ['set', '설정', '.board-settings']];
function build(panel) {
  if (panel.querySelector(':scope > .pn-tabs')) return;
  const secs = Object.fromEntries(TABS.map(([k, , sel]) => [k, panel.querySelector(':scope > ' + sel)]));
  if (!secs.card) return;
  const bar = document.createElement('div'); bar.className = 'pn-tabs'; bar.setAttribute('role', 'tablist');
  const btns = {};
  const show = k => {
    for (const [key] of TABS) {
      const el = secs[key]; if (!el) continue;
      const on = key === k; el.classList.toggle('pn-on', on); el.hidden = !on;
      if (el.tagName === 'DETAILS') el.open = on;
      btns[key]?.setAttribute('aria-selected', String(on));
    }
    if (btns[k]) delete btns[k].dataset.new;
    panel.dataset.tab = k;
  };
  for (const [k, label] of TABS) {
    if (!secs[k]) continue;
    const b = document.createElement('button'); b.type = 'button'; b.role = 'tab'; b.textContent = label; b.onclick = () => show(k); btns[k] = b; bar.append(b);
  }
  const fs = panel.querySelector(':scope > .fs-hud');
  if (fs) { const f = document.createElement('button'); f.type = 'button'; f.className = 'pn-fs'; f.textContent = '전체화면'; f.onclick = () => fs.click(); bar.append(f); fs.hidden = true; }
  panel.prepend(bar); show(panel.dataset.tab || 'card');
  // 효과가 새로 기록되면 탭에 점 표시
  const reader = secs.fx?.querySelector('.effect-reader');
  if (reader) new MutationObserver(() => { if (panel.dataset.tab !== 'fx') btns.fx.dataset.new = '1'; }).observe(reader, { childList: true, subtree: true, characterData: true });
  const log = secs.log?.querySelector('.log');
  if (log) new MutationObserver(() => { if (panel.dataset.tab !== 'log') btns.log.dataset.new = '1'; }).observe(log, { childList: true });
}
const scan = () => document.querySelectorAll('.play-wrap > .panel').forEach(build);
new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
scan();
