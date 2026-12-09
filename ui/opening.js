import { HANDS } from '../engine/opening.js?v=202612020300';
const labels = {rock:'바위', paper:'보', scissors:'가위'};
const S='fill="#f7c9a3" stroke="#1d2433" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const CUFF='<path d="M38 100h44v14H38z" fill="#e8341f" stroke="#1d2433" stroke-width="5" stroke-linejoin="round"/>';
const SH='<path d="M30 40q6-6 10-1M50 33q6-6 11-1M70 33q6-6 11-1M89 40q5-5 9-1" fill="none" stroke="#1d2433" stroke-width="0"/>';
const ART={
 rock:`<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M30 58c0-8 6-13 13-13h42c9 0 15 6 15 14v22c0 12-8 20-20 20H48c-11 0-18-8-18-18z" ${S}/><path d="M43 47v20M60 45v22M77 47v20" stroke="#1d2433" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M28 62c-8 2-12 10-8 17 4 7 12 8 20 4" ${S}/><path d="M36 96h50v10H36z" fill="none"/>${CUFF}</svg>`,
 paper:`<svg viewBox="0 0 120 120" aria-hidden="true"><rect x="26" y="20" width="14" height="46" rx="7" ${S}/><rect x="43" y="10" width="14" height="54" rx="7" ${S}/><rect x="60" y="12" width="14" height="52" rx="7" ${S}/><rect x="77" y="22" width="14" height="44" rx="7" ${S}/><path d="M24 62c-10-4-16 6-10 14l14 18c6 8 14 10 26 10h22c12 0 20-8 20-20V62z" ${S}/><path d="M26 64h66" stroke="#1d2433" stroke-width="0"/>${CUFF}</svg>`,
 scissors:`<svg viewBox="0 0 120 120" aria-hidden="true"><rect x="36" y="6" width="15" height="58" rx="7.5" transform="rotate(-14 43 64)" ${S}/><rect x="62" y="6" width="15" height="58" rx="7.5" transform="rotate(14 70 64)" ${S}/><path d="M28 68c0-8 6-12 14-12h40c9 0 14 6 14 14v14c0 14-8 24-22 24H48c-12 0-20-8-20-20z" ${S}/><path d="M44 76c8 4 20 4 30 0" stroke="#1d2433" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M26 74c-8 0-12 8-8 14s12 6 18 2" ${S}/>${CUFF}</svg>`
};

export function drawOpening(root, v, me, send) {
  const other = 1-me;
  const result = v.last ? `나: ${labels[v.last[me]]} · 상대: ${labels[v.last[other]]}` : '';
  root.innerHTML = `<section class="intro opening" aria-live="polite"><small class="mut">대전 준비 · ${v.handReviewed ? '첫 패를 보며 선택' : '첫 패를 받기 전'}</small><div class="opening-leads mut"></div><h2></h2><p></p><div class="filters"></div></section>`;
  const h = root.querySelector('h2'), p = root.querySelector('p'), actions = root.querySelector('.filters');
  if (v.leaders?.length === 2) root.querySelector('.opening-leads').textContent = `내 리더: ${v.leaders[me]} · 상대 리더: ${v.leaders[other]}`;
  function button(text,a) { const b = document.createElement('button'); b.type='button'; b.className='pri'; b.textContent=text; b.style.minHeight='44px'; b.onclick=()=>{ for (const child of actions.children) child.disabled=true; send({...a,round:v.round}); }; actions.append(b); }
  if (v.winner === null) {
    h.textContent = v.mine ? `${labels[v.mine]}를 냈어. 상대를 기다리는 중` : v.last ? '비겼어! 다시 골라봐' : '가위바위보, 무엇을 낼까?';
    p.textContent = [result, v.coach !== false && '이긴 사람이 선공과 후공 중 하나를 골라.'].filter(Boolean).join(' · ');
    if (!v.mine) { actions.classList.add('rps'); for (const hand of HANDS) { button(labels[hand],{kind:'throw',hand}); const b=actions.lastChild; b.classList.add('rps-btn'); b.innerHTML=ART[hand]+'<span>'+labels[hand]+'</span>'; b.setAttribute('aria-label',labels[hand]); } }
  } else {
    h.textContent = v.winner === me ? '이겼어! 먼저 할까, 나중에 할까?' : '상대가 이겼어. 순서를 고르는 중이야';
    p.textContent = [result, v.coach !== false && '선공 첫 턴: 드로우 없이 두웅!! 1장. 후공 첫 턴: 드로우 1장과 두웅!! 2장.'].filter(Boolean).join(' · ');
    if (v.winner === me) { button('선공으로 시작',{kind:'order',first:me}); button('후공으로 시작',{kind:'order',first:other}); }
  }
}
