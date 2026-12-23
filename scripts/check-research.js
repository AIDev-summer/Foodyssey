// 매일 조사 기록(data/daily-log/날짜.md)이 기준(검색 40회 이상, 개별 검색 브랜드 25곳 이상)을 채웠는지 점검합니다.
// 못 채우면 '[조사 부족]'으로 표시해 '새 메뉴 없음'으로 넘어가지 않게 합니다. 사용: node scripts/check-research.js [YYYY-MM-DD]
const fs = require('fs'), path = require('path');
const MIN_SEARCH = 40, MIN_BRANDS = 25;
function check(text) {
  const t = text.replace(/\r\n/g, '\n');
  let searches = null;
  const m = t.match(/검색(?:은|을)?\s*약?\s*(\d+)\s*회/) || t.match(/총\s*약?\s*(\d+)\s*회/);
  if (m) searches = Number(m[1]);
  else { const all = [...t.matchAll(/(\d+)\s*회/g)].map((x) => Number(x[1])); searches = all.length ? all.reduce((a, b) => a + b, 0) : 0; }
  const sec = t.match(/##\s*(?:①\s*)?개별 검색한 브랜드[^\n]*\n([\s\S]*?)(?=\n##|$)/);
  const brands = sec ? new Set(sec[1].split(/[,\n·]/).map((x) => x.replace(/^[-\s]*(개별 검색:)?/, '').replace(/\(.*?\)/g, '').trim()).filter((x) => x && x.length < 15 && !/묶음|회/.test(x))).size : 0;
  const problems = [];
  if (searches < MIN_SEARCH) problems.push(`검색 ${searches}회(기준 ${MIN_SEARCH}회 이상)`);
  if (brands < MIN_BRANDS) problems.push(`개별 검색 브랜드 ${brands}곳(기준 ${MIN_BRANDS}곳 이상)`);
  return { searches, brands, problems };
}
module.exports = { check, MIN_SEARCH, MIN_BRANDS };
if (require.main === module) {
  const d = process.argv[2] || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
  const f = path.join(__dirname, '..', 'data', 'daily-log', d + '.md');
  if (!fs.existsSync(f)) { console.log(d + ': 조사 기록 없음'); process.exit(0); }
  const r = check(fs.readFileSync(f, 'utf8'));
  console.log(r.problems.length ? `[조사 부족] ${d}: ${r.problems.join(', ')}` : `${d}: 조사 충분(검색 ${r.searches}회, 브랜드 ${r.brands}곳)`);
  process.exit(r.problems.length ? 1 : 0);
}
