#!/usr/bin/env node
// 후보 기사 수집(PULSE 12/25): 브랜드별 구글 뉴스 한국판 RSS에서 최근 3일 기사를 받아 data/research/candidates-날짜.json에 저장합니다.
// 키는 필요 없어요. 국내 출처 허용 목록(check-data.js와 같은 규칙)으로 거릅니다. 사용: node scripts/collect-news.js [--days 3]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const BRANDS = ['스타벅스', '맥도날드', '버거킹', '롯데리아', '맘스터치', 'KFC', '노브랜드버거', '쉐이크쉑', '프랭크버거', '투썸플레이스', '메가MGC커피', '컴포즈커피', '빽다방', '이디야', '파스쿠찌', '할리스', '공차', '더벤티', '매머드커피', '폴바셋', '텐퍼센트커피', '던킨', '배스킨라빈스', '파리바게뜨', '뚜레쥬르', '성심당', '교촌치킨', 'BBQ', 'bhc', '굽네치킨', '푸라닭', '도미노피자', '피자헛', '파파존스', '엽기떡볶이'];
const days = Number((process.argv.indexOf('--days') > 0 && process.argv[process.argv.indexOf('--days') + 1]) || 3);
// check-data.js의 국내 출처 규칙을 그대로 읽어 씁니다(규칙이 두 곳으로 갈라지지 않게).
const cd = fs.readFileSync(path.join(ROOT, 'scripts', 'check-data.js'), 'utf8');
const krLine = cd.match(/const KR_NON_KR = new Set\((\[[^\]]*\])\)/)[1], ovLine = cd.match(/const OVERSEAS = (\[[^\]]*\])/)[1];
const KR_NON_KR = vm.runInNewContext(krLine), OVERSEAS = vm.runInNewContext(ovLine);
const hostOk = (u) => { let h = ''; try { h = new URL(u).hostname.replace(/^(www|m|n|biz|weekly|news)\./, ''); } catch (e) { return false; } if (OVERSEAS.some((o) => h === o || h.endsWith('.' + o))) return false; return /\.kr$/.test(h) || KR_NON_KR.some((o) => h === o || h.endsWith('.' + o)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const unesc = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
async function get(url) {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FoodysseyBot/1.0; +https://foodyssey.co.kr)', 'Accept-Language': 'ko-KR,ko;q=0.9' } }); if (r.ok) return await r.text(); if (r.status !== 429 && r.status < 500) return null; } catch (e) { /* 재시도 */ }
    await sleep(3000 * (i + 1));
  }
  return null;
}
(async () => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
  const out = { date: today, days, brands: BRANDS.length, searched: 0, failed: [], candidates: [], dropped: { overseas: 0, old: 0 } };
  const seen = new Set();
  for (const b of BRANDS) {
    const q = encodeURIComponent(`${b} 신메뉴`) + `+when:${days}d`;
    const xml = await get(`https://news.google.com/rss/search?q=${q}&hl=ko&gl=KR&ceid=KR:ko`);
    if (xml == null) { out.failed.push(b); await sleep(1500); continue; }
    out.searched++;
    for (const it of xml.split('<item>').slice(1)) {
      const g = (t) => { const m = it.match(new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>')); return m ? unesc(m[1]) : ''; };
      const link = g('link'), src = it.match(/<source url="([^"]*)"/), srcUrl = src ? unesc(src[1]) : '';
      const pub = g('pubDate') ? new Date(g('pubDate')) : null;
      const title = g('title').replace(/\s-\s[^-]*$/, '');
      if (pub && (Date.now() - pub.getTime()) / 864e5 > days + 1) { out.dropped.old++; continue; }
      if (!hostOk(srcUrl || link)) { out.dropped.overseas++; continue; }
      if (seen.has(title)) continue; seen.add(title);
      out.candidates.push({ brand: b, title, link, source: g('source'), sourceUrl: srcUrl, published: pub ? new Date(pub.getTime() + 9 * 36e5).toISOString().slice(0, 16).replace('T', ' ') + ' KST' : '' });
    }
    await sleep(1200);
  }
  const dir = path.join(ROOT, 'data', 'research'); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `candidates-${today}.json`);
  fs.writeFileSync(f, JSON.stringify(out, null, 1) + '\n');
  console.log(`${today}: 브랜드 ${out.searched}/${BRANDS.length}곳 검색, 국내 후보 ${out.candidates.length}건, 실패 ${out.failed.length}곳 → ${path.relative(ROOT, f)}`);
  if (out.searched < BRANDS.length * 0.6) { console.error('::warning title=후보 수집 부족::검색에 성공한 브랜드가 60% 미만이에요(구글 뉴스 차단 가능)'); }
})();
