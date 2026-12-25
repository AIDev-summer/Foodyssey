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
// 병합 관문(PULSE 12/25): 조사 기록이 '본문 확인 기사 0건'인데 후보 파일에 국내 기사가 3건 이상이면 병합을 보류합니다. 후보가 0~2건이면 정상입니다.
function gate(d) {
  const f = path.join(__dirname, '..', 'data', 'daily-log', d + '.md');
  if (!fs.existsSync(f)) return { ok: true, msg: d + ': 조사 기록 없음(관문 통과)' };
  const t = fs.readFileSync(f, 'utf8');
  const zero = t.split(/\r?\n/).some((l) => /본문|원문/.test(l) && /(확인|열어)/.test(l) && /(^|[^\d])0\s*건/.test(l));
  let n = 0; try { n = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'research', `candidates-${d}.json`), 'utf8')).candidates.length; } catch (e) { return { ok: true, msg: d + ': 후보 파일 없음(관문 통과)' }; }
  if (zero && n >= 3) return { ok: false, msg: `${d}: 본문 확인 기사 0건인데 후보 파일에 국내 기사 ${n}건이 있어요. 후보 기사 원문을 열어 확인한 뒤 다시 올려 주세요.` };
  return { ok: true, msg: `${d}: 관문 통과(본문 확인 0건 ${zero ? '예' : '아니오'}, 후보 ${n}건)` };
}
module.exports.gate = gate;
if (require.main === module && process.argv.includes('--gate')) {
  const d = process.argv.find((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)) || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
  const r = gate(d); console.log(r.msg); process.exit(r.ok ? 0 : 1);
}
if (require.main === module && !process.argv.includes('--gate')) {
  const d = process.argv[2] || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
  const f = path.join(__dirname, '..', 'data', 'daily-log', d + '.md');
  if (!fs.existsSync(f)) { console.log(d + ': 조사 기록 없음'); process.exit(0); }
  const r = check(fs.readFileSync(f, 'utf8'));
  console.log(r.problems.length ? `[조사 부족] ${d}: ${r.problems.join(', ')}` : `${d}: 조사 충분(검색 ${r.searches}회, 브랜드 ${r.brands}곳)`);
  process.exit(r.problems.length ? 1 : 0);
}
