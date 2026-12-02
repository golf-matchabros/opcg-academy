// Learner progress kept on this device: rules primer, board lessons, AI and people matches.
const KEY = 'academy-progress';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || '') ?? d; } catch { return d; } };
export function readProgress() {
  const p = read(KEY, {}) || {};
  return { primer: !!p.primer, games: Array.isArray(p.games) ? p.games : [] };
}
function write(p) { try { localStorage.setItem(KEY, JSON.stringify({ primer: p.primer, games: p.games.slice(-80) })); } catch {} }
export function markPrimer() { const p = readProgress(); p.primer = true; write(p); }
// kind: 'ai' | 'hotseat' | 'online'
export function recordGame(g) { const p = readProgress(); p.games.push({ ...g, at: Date.now() }); write(p); }
export function lessonsDone() { return read('lessonsDone', {}) || {}; }

const count = (games, f) => games.filter(f).length;
// The learning road, from first contact to playing people.
export function journeySteps(db) {
  const p = readProgress(), done = lessonsDone(), g = p.games;
  const boardLessons = db.lessons || [];
  const lessonCount = boardLessons.filter(l => done[l.id]).length;
  const nextLesson = boardLessons.find(l => !done[l.id]);
  const coachGames = count(g, x => x.kind === 'ai' && x.coach);
  const basicWins = count(g, x => x.kind === 'ai' && !x.coach && x.level === 'basic' && x.win);
  const tacticalWins = count(g, x => x.kind === 'ai' && !x.coach && x.level === 'tactical' && x.win);
  const peopleGames = count(g, x => x.kind === 'hotseat' || x.kind === 'online');
  const firstDone = !!read('academy-first-hand-done',0) || p.primer;
  const steps = [
    { id: 'first-hand', no: 1, title: '상디를 내고 첫 공격 막아 보기', sub: '두웅!!을 써서 카드를 내고, 상대 공격을 막을지 직접 골라 봐.', done: firstDone, href: '#/first-hand', cta: firstDone ? '다시 해보기' : '내 첫 카드 내기', time: '두 장면' },
    { id: 'lessons', no: 2, title: '보드에서 한 수씩 따라 하기', sub: `코치가 시키는 대로 직접 카드를 내고 싸워 봐 · ${lessonCount}/${boardLessons.length} 완료`, done: boardLessons.length > 0 && lessonCount === boardLessons.length, href: nextLesson ? '#/lesson/' + encodeURIComponent(nextLesson.id) : '#/learn/lessons', cta: nextLesson ? (lessonCount ? '이어 하기' : '레슨 1 시작') : '복습하기', time: '레슨당 2~4분', progress: boardLessons.length ? lessonCount / boardLessons.length : 0 },
    { id: 'coach', no: 3, title: '코치와 함께 AI랑 한 판', sub: '추천 수와 이유를 보면서 처음부터 끝까지 한 게임', done: coachGames > 0, href: '#/practice/coach', cta: coachGames ? '한 판 더' : '코치와 대전', time: '10~15분' },
    { id: 'solo', no: 4, title: '혼자 입문 AI 이기기', sub: '추천 표시 없이 내 판단으로. 막히면 💡 힌트 버튼', done: basicWins > 0, href: '#/practice/basic', cta: basicWins ? `한 판 더 (${basicWins}승)` : '도전하기', time: '10~15분' },
    { id: 'tactical', no: 5, title: '실전 AI 이기기', sub: '블로커·카운터를 아끼고 계산해서 싸우는 AI', done: tacticalWins > 0, href: '#/practice/tactical', cta: tacticalWins ? `한 판 더 (${tacticalWins}승)` : '도전하기', time: '15분' },
    { id: 'people', no: 6, title: '사람과 대결하기', sub: '옆 사람과 한 기기로, 또는 친구에게 방 코드를 보내서', done: peopleGames > 0, href: '#/hotseat', cta: '대결하기', time: '15~25분' },
  ];
  const next = steps.find(s => !s.done) || null;
  steps.forEach(s => { s.current = s === next; });
  return { steps, next, lessonCount, stats: { coachGames, basicWins, tacticalWins, peopleGames, total: g.length } };
}
