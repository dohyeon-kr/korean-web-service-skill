#!/usr/bin/env node
// 글자 배치 검사: 화면을 실제로 열어 줄바꿈, 끊긴 금액과 낱말, 테두리에 닿은 글, 잘린 글, 겹친 글, 높이가 다른 버튼을 찾는다.
//   node textcheck.mjs https://example.com            한 주소
//   node textcheck.mjs http://localhost:3000 /a /b    한 사이트의 여러 화면
//   node textcheck.mjs https://example.com --config textcheck.json --out result
// 자세한 쓰는 법: node textcheck.mjs --help
import { readFile, writeFile, mkdir, rm, readdir, rename } from 'node:fs/promises'; import { existsSync, readFileSync } from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { createRequire } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url';
import { report, RULES } from './report.mjs';
const HELP = `node textcheck.mjs 주소 [화면 주소...] [고르기]
  --config 파일      볼 화면, 누르지 않을 곳, 괜찮은 것과 그 까닭 (기본: 지금 폴더의 textcheck.json)
  --out 폴더         결과를 둘 곳 (기본: textcheck-result)
  --widths 320,390   볼 폭 (기본: 320,360,390,430,768,1024,1440). 휴대폰 폭은 높이 650에서도 이름표와 떠 있는 막대를 봐요
  /sitemap.xml       화면 주소 대신 적으면 사이트맵에 있는 화면을 모두 보기
  --quick            설정의 quick에 적은 화면과 폭만
  --changed 파일,파일  고친 파일로 바뀌는 화면만 (설정의 changed에 적은 대로. - 는 파일 이름을 이어 받기)
  --minutes 4        이만큼 지나면 멈추고, 못 본 화면을 적은 뒤 실패로 끝내기
  --more 3           그때 남은 화면이 넷에 하나를 넘지 않으면 이만큼 더 보기
  --only 글자,글자   주소에 이 글자가 든 화면만
  --continue         끊긴 검사를 같은 --out에서 이어 하기
  --tabs 3           한꺼번에 여는 탭 (많아도 4)
  --presses 80       한 화면에서 누르는 수
  --no-press         처음 화면만
  --host 이름=주소   이 이름을 다른 주소로 열기
  --warn             볼 만한 것만 있어도 실패로 끝내기
바깥 주소에서는 지우기, 결제, 신청, 보내기 같은 버튼을 누르지 않고, 무엇도 보내지 않아요.
끝날 때의 수: 0 괜찮음, 1 문제를 찾음, 3 열지 못한 화면이 있음, 4 시간이 모자람(본 화면에서는 문제 없음).
Playwright가 있어야 해요. 지금 폴더에 없으면 PLAYWRIGHT=/경로/playwright/index.mjs 로 알려 주세요.`;
const args = process.argv.slice(2), opt = { widths: null, out: 'textcheck-result', tabs: 3, presses: 80, hosts: [] }, given = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i], v = () => { const x = args[++i]; if (x === undefined) stop(`${a} 뒤에 값이 있어야 해요.`); return x; };
  if (a === '--help' || a === '-h') { console.log(HELP); process.exit(0); } else if (a === '--config') opt.config = v(); else if (a === '--out') opt.out = v(); else if (a === '--widths') opt.widths = v().split(',').map(Number); else if (a === '--quick') opt.quick = true; 
  else if (a === '--only') opt.only = v(); else if (a === '--tabs') opt.tabs = Math.min(4, Math.max(1, +v())); else if (a === '--presses') opt.presses = +v(); else if (a === '--no-press') opt.presses = 0; else if (a === '--host') opt.hosts.push(v().split('=')); else if (a === '--warn') opt.warn = true; else if (a === '--continue') opt.again = true; else if (a === '--changed') opt.changed = v(); else if (a === '--minutes') opt.minutes = +v(); else if (a === '--more') opt.more = +v(); else if (a === '--trace') opt.trace = true; else if (a.startsWith('--')) stop(`${a}은(는) 모르는 말이에요. --help를 보세요.`); else given.push(a);
}
function stop(t) { console.error(t); process.exit(2); }
if (!given.length) stop(HELP);
const first = new URL(/^https?:/.test(given[0]) ? given[0] : `http://${given[0]}`), site = first.origin, file = opt.config ?? (existsSync('textcheck.json') ? 'textcheck.json' : null);
const config = file ? JSON.parse(await readFile(file, 'utf8')) : {}, LOCAL = /^(localhost|127\.|0\.0\.0\.0|\[::1\]|.*\.localhost$)/.test(first.hostname);
for (const a of config.allow ?? []) { if (!a.why?.trim()) stop(`빼 두려면 까닭(why)을 적어야 해요: ${JSON.stringify(a)}`); if (a.rule && !RULES[a.rule]) stop(`모르는 규칙이에요: ${a.rule}. 쓸 수 있는 이름: ${Object.keys(RULES).join(', ')}`); if (!a.text && !a.path) stop(`무엇을 뺄지 text나 path로 적어야 해요: ${JSON.stringify(a)}`); }
const set = opt.quick ? { ...config, ...config.quick } : config, widths = opt.widths ?? set.widths ?? [320, 360, 390, 430, 768, 1024, 1440], limit = set.presses && opt.presses === 80 ? set.presses : opt.presses, alike = set.alike ?? 12;
// 바깥 주소에서 누르지 않는 말
const RISKY = /삭제|지우|지워|비우|탈퇴|해지|결제|구매|주문|신청|보내|전송|제출|등록|저장|발송|예약|로그아웃|로그인|가입|구독|동의|확정|승인|초대|게시|올리기|업로드|문의하기|delete|remove|\bpay|buy|order|submit|send|log ?out|sign ?(out|up|in)|subscribe|checkout|confirm|save|publish/i;

async function playwright() {
  const tries = [process.env.PLAYWRIGHT]; for (const from of [path.join(process.cwd(), 'x.js'), fileURLToPath(import.meta.url)]) for (const n of ['playwright', 'playwright-core', '@playwright/test']) try { tries.push(createRequire(from).resolve(n)); } catch { /* 없으면 다음 */ }
  for (const t of tries.filter(Boolean)) try { const m = await import(pathToFileURL(path.resolve(t)).href), c = m.chromium ?? m.default?.chromium; if (c) return c; } catch (e) { if (t === process.env.PLAYWRIGHT) stop(`PLAYWRIGHT를 열지 못했어요: ${e.message}`); }
  stop('Playwright를 찾지 못했어요. npm i -D playwright 를 하거나 PLAYWRIGHT=/경로/playwright/index.mjs 로 알려 주세요.');
}
// 맞는 판이 없으면 이 컴퓨터에 받아 둔 Chromium 가운데 가장 새것을 쓴다
async function browserPath(chromium) {
  if (process.env.CHROMIUM) return process.env.CHROMIUM; const own = chromium.executablePath(), shell = own.replace(/chromium-(\d+)\/chrome-linux\/chrome$/, 'chromium_headless_shell-$1/chrome-linux/headless_shell'); if (existsSync(own) || existsSync(shell)) return undefined;
  const dir = process.env.PLAYWRIGHT_BROWSERS_PATH ?? path.join(os.homedir(), '.cache/ms-playwright'); const l = (await readdir(dir).catch(() => [])).filter(n => /^chromium/.test(n)).sort((a, b) => b.match(/\d+/)[0] - a.match(/\d+/)[0]);
  for (const n of l) for (const f of ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/headless_shell', 'chrome-linux64/chrome', 'chrome-linux/chrome']) if (existsSync(path.join(dir, n, f))) return path.join(dir, n, f); return undefined;
}
try { os.setPriority(0, Math.max(os.getPriority(0), 10)); } catch { /* 못 바꿔도 돌아간다 */ }
const chromium = await playwright(), launch = { executablePath: await browserPath(chromium), args: opt.hosts.length ? [`--host-resolver-rules=${opt.hosts.map(([a, b]) => `MAP ${a} ${b}`).join(',')}`] : [] }, browser = await chromium.launch(launch);
const code = await readFile(new URL('./measure.js', import.meta.url), 'utf8'), out = path.resolve(opt.out), shots = path.join(out, 'img'), note = path.join(out, 'so-far.json'); if (!opt.again) { await rm(shots, { recursive: true, force: true }); await rm(note, { force: true }); } await mkdir(shots, { recursive: true });

// 이 컴퓨터의 서버를 막 띄웠으면 열릴 때까지 기다린다
if (LOCAL) for (let i = 0; i < 40; i++) { if (await fetch(site, { signal: AbortSignal.timeout(5000) }).then(() => true, () => false)) break; if (i === 39) { console.error(`${site}가 열리지 않아요.`); await browser.close(); process.exit(3); } await new Promise(r => setTimeout(r, 500)); }
// {이름}은 그 화면에 있는 고르기 [name=이름]의 값으로 채운다. 화면이 늘면 저절로 따라간다
async function expand(list) {
  const all = []; let page;
  for (const x of list) {
    const p = x.path ?? x, put = l => l.forEach(q => { if (!all.some(a => a.p === q)) all.push({ p: q, skip: x.skip ?? [], limit: x.presses ?? limit, near: !!x.near }); }), names = [...p.matchAll(/\{([\w-]+)\}/g)].map(m => m[1]);
    // 사이트맵을 적으면 거기 적힌 화면을 모두 본다
    if (/\.xml$/.test(p)) { page ??= await browser.newPage(); await page.goto(site, { waitUntil: 'commit' }); const xml = await page.evaluate(async u => (await fetch(u)).text(), p), l = [...xml.matchAll(/<loc>\s*([^<\s]+)/g)].map(m => { const u = new URL(m[1]); return u.pathname + u.search; }); if (!l.length) stop(`${p}에 적힌 화면이 없어요.`); put(l.filter(q => !(set.not ?? []).some(n => q.startsWith(n)))); continue; }
    if (!names.length) { put([p]); continue; }
    page ??= await browser.newPage(); await page.goto(site + p.split('?')[0], { waitUntil: 'load' }); let rows = [p];
    for (const n of names) { const v = await page.locator(`[name="${n}"]`).evaluateAll(l => l.map(x => x.value)); if (!v.length) stop(`${p}: 화면에 name="${n}"인 고르기가 없어요.`); rows = rows.flatMap(r => v.map(x => r.replaceAll(`{${n}}`, encodeURIComponent(x)))); }
    put(rows);
  }
  await page?.close(); return all;
}
const start = given.length > 1 || first.pathname !== '/' || !set.pages ? [first.pathname + first.search + first.hash, ...given.slice(1)] : set.pages; let pages = await expand(given.length > 1 && first.pathname === '/' ? given.slice(1) : start);
if (opt.only) pages = pages.filter(x => opt.only.split(',').some(o => x.p.includes(o)));
// 고친 파일이 어느 화면을 바꾸는지: 설정의 changed에 [파일 이름 모양, 화면 주소 모양]으로 적는다. 화면 주소가 빈 글이면 모든 화면, null이면 화면이 안 바뀐다.
// 적지 않은 파일은 모든 화면을 바꾼다고 본다. near라고 적은 화면은 그 화면을 바꾸는 파일을 고쳤을 때만 본다
if (opt.changed === undefined) pages = pages.filter(x => !x.near);
else {
  const names = (opt.changed === '-' ? readFileSync(0, 'utf8') : opt.changed).split(/[\n,]/).map(s => s.trim()).filter(Boolean), want = new Set(names.length ? [] : ['']);
  for (const n of names) { const m = (config.changed ?? []).map(([f, p]) => [n.match(new RegExp(f)), p]).find(([m]) => m); if (!m) want.add(''); else if (m[1] !== null) want.add(m[1].replace(/\$(\d)/g, (_, i) => m[0][i])); }
  // 고친 파일이 바로 바꾸는 화면을 먼저, 그다음 대표 화면. 너무 많으면 most개까지만 보고 나머지는 안 봤다고 적는다
  const near = [...want].filter(Boolean).map(w => new RegExp(w)), own = pages.filter(x => near.some(w => w.test(x.p))), all = [...own, ...(want.has('') ? pages.filter(x => !x.near && !own.includes(x)) : [])];
  pages = all.slice(0, set.most ?? all.length); console.error(`고친 파일 ${names.length}개, 바뀌는 화면 ${own.length}개, 볼 화면 ${pages.length}개${all.length > pages.length ? ` (${all.length - pages.length}개는 많아서 뺐어요)` : ''}`);
  if (!pages.length) { await browser.close(); console.log('바뀐 화면이 없어서 잴 것이 없어요.'); process.exit(0); }
}
// 빠른 검사가 안 보는 화면도 적어 둔다
const unseen = opt.quick && config.pages ? (await expand(config.pages)).map(x => x.p).filter(p => !pages.some(x => x.p === p)) : [];
// 휴대폰 폭은 한 번 눌러 폭만 바꿔 가며 잰다. 나머지는 폭마다 새로 연다
const groups = [widths.filter(w => w < 600), ...widths.filter(w => w >= 600).map(w => [w])].filter(l => l.length), jobs = groups.flatMap(ws => pages.map(x => ({ ws, w: ws[0], ...x }))), cards = new Map(), stat = { pages: pages.length, widths, looks: 0, texts: 0, pressed: 0, left: new Map(), fonts: new Set(), broken: [], full: [], slow: [], t0: Date.now() };
let shot = 0;
// 한 화면이 끝날 때마다 여기까지 잰 것을 적어 둔다. 끊기면 --continue로 나머지만 잰다. 하던 화면은 다시 재도 같은 것이 두 번 세어지지 않는다
const name = j => `${j.p} ${j.ws}`, ended = new Set(); let saving = Promise.resolve();
if (opt.again && existsSync(note)) { const s = JSON.parse(await readFile(note, 'utf8')); if (s.site !== site) stop(`${note}는 다른 주소(${s.site})를 재던 것이에요.`); s.ended.forEach(x => ended.add(x)); const kept = new Set(jobs.filter(j => ended.has(name(j))).flatMap(j => j.ws.map(w => `${j.p} ${w}`))), ok = x => kept.has(`${x.page} ${x.w}`); s.cards.forEach(c => { c.seen = c.seen.filter(ok); c.shots = c.seen.filter(x => x.img); if (c.seen.length) cards.set(c.key, c); }); shot = s.shot; Object.assign(stat, s.stat, { pages: pages.length, widths, broken: [], left: new Map(s.stat.left), fonts: new Set(s.stat.fonts), t0: Date.now() - s.spent }); console.error(`${jobs.filter(j => ended.has(name(j))).length}/${jobs.length} 화면은 이미 쟀어요. 나머지를 이어서 재요.`); }
const save = () => saving = saving.then(async () => { await writeFile(`${note}.new`, JSON.stringify({ site, ended: [...ended], cards: [...cards.values()], shot, spent: Date.now() - stat.t0, stat: { ...stat, left: [...stat.left], fonts: [...stat.fonts] } })); await rename(`${note}.new`, note); });

// 빠른 검사는 한 배로 그린다. 두 배면 폭을 바꿀 때마다 큰 그림을 다시 그리느라, 바쁜 컴퓨터에서 한 화면이 1분을 넘긴다
const phone = w => w < 600, view = w => ({ viewport: { width: w, height: phone(w) ? 800 : 900 }, deviceScaleFactor: phone(w) && !opt.quick ? 2 : 1, isMobile: phone(w), hasTouch: w < 1000, reducedMotion: 'reduce', locale: 'ko-KR', bypassCSP: true, serviceWorkers: 'block' });
async function look(page, job, steps, back = true) {
  for (const w of job.ws) { if (job.ws.length > 1) { page.tick('폭 바꾸기'); await page.setViewportSize(view(w).viewport); await page.evaluate(() => __textcheck.settle(600, 30)); } page.tick('재기'); await once(page, { ...job, w }, steps); }
  // 처음 폭으로 되돌리고 나서도 자리를 잡을 때까지 기다린다. 그 전에 누르면 앞 폭의 글이 그대로 남아 없는 문제가 나온다
  if (back && job.ws.length > 1) { page.tick('폭 바꾸기'); await page.setViewportSize(view(job.w).viewport); await page.evaluate(() => __textcheck.settle(1500)); } page.tick('누르기');
}
async function once(page, job, steps) {
  let r = await page.evaluate(o => __textcheck.measure(o), { end: true }); stat.looks++; stat.texts += r.flows;
  // 처음 보는 실패는 움직이는 도중일 수 있어서 잠깐 뒤에 한 번 더 재고, 그때도 있는 것만 적는다
  if (r.found.some(f => { const c = cards.get(`${f.path}|${f.text}`); return f.problems.some(p => p.level === 'fail' && !c?.problems.some(o => o.rule === p.rule)); })) { await page.waitForTimeout(700); await page.evaluate(() => __textcheck.settle()); r = await page.evaluate(o => __textcheck.measure(o), { end: true }); }
  if (page.lost) throw new Error(page.lost);
  await jot(page, job, r.found, steps);
}
// 메신저 안의 브라우저는 위아래 줄이 화면을 먹어서 낮다. 휴대폰 폭 하나를 그 높이로 줄여 이름표와 떠 있는 막대만 더 본다
async function squat(page, job) {
  const w = job.ws.reduce((a, b) => Math.abs(b - 390) < Math.abs(a - 390) ? b : a), ask = async () => { await page.evaluate(() => __textcheck.settle()); return page.evaluate(() => __textcheck.low()); };
  page.tick('낮은 화면'); await page.setViewportSize({ width: w, height: 650 }); let l = await ask(); if (l.length) { await page.waitForTimeout(700); l = await ask(); } await jot(page, { ...job, w }, l, ['낮은 화면'], '|낮은 화면');
}
async function jot(page, job, found, steps, more = '') {
  for (const f of found) {
    const key = `${f.path}|${f.text}${more}`; let c = cards.get(key); if (!c) cards.set(key, c = { key, text: f.text, path: f.path, kind: f.kind, problems: [], seen: [], shots: [] });
    for (const p of f.problems) { const o = c.problems.find(x => x.rule === p.rule && x.say === p.say); if (!o) c.problems.push({ ...p, widths: [job.w] }); else { if (p.level === 'fail') o.level = 'fail'; if (!o.widths.includes(job.w)) o.widths.push(job.w); } }
    const rules = f.problems.map(p => p.rule); let s = c.seen.find(s => s.page === job.p && s.w === job.w); if (s) { rules.forEach(x => s.rules.includes(x) || s.rules.push(x)); if (!s.missed) continue; } else c.seen.push(s = { page: job.p, w: job.w, steps: [...steps], lines: f.lines, rules });
    // 같은 글이 여러 화면에 나오면 폭마다 한 장, 모두 여섯 장까지만 찍는다
    if (!s.missed) { if (c.shots.length >= 6 || c.shots.some(x => x.w === job.w) || rules.every(x => x === 'wide')) continue; c.shots.push(s); } page.tick('그림'); await take(page, f, s); page.tick('재기');
  }
}
async function take(page, f, s) {
  try {
    const at = await page.evaluate(a => __textcheck.show(...a), [f.ref, f.problems.some(p => p.end), f.problems.some(p => /out|page|over/.test(p.rule))]); if (!at) return; const { mark: m, wide: q, vw, vh } = at, pad = 22, x = Math.max(0, Math.floor(q.left - pad)), y = Math.max(0, Math.floor(q.top - pad)), w = Math.min(vw, Math.ceil(q.right + pad)) - x, h = Math.min(vh, Math.ceil(q.bottom + pad), y + 420) - y;
    if (w > 4 && h > 4) { const name = `${++shot}.jpg`; await page.screenshot({ path: path.join(shots, name), clip: { x, y, width: w, height: h }, type: 'jpeg', quality: 82 }); Object.assign(s, { img: name, size: [w, h], mark: [m.left - x, m.top - y, m.right - m.left, m.bottom - m.top].map(n => Math.round(n)) }); }
    await page.evaluate(() => __textcheck.hide());
    delete s.missed; page.blind.delete(s);
  } catch (e) { await page.evaluate(() => __textcheck.hide()).catch(() => {}); s.missed = true; page.blind.set(s, `${s.page} ${s.w}: 그림을 찍지 못했어요 (${String(e.message).split('\n')[0]})`); }
}
const NET = /ERR_(NETWORK_CHANGED|NETWORK_IO|CONNECTION_\w+|EMPTY_RESPONSE|TIMED_OUT|INTERNET_DISCONNECTED)/;
async function run(context, job) {
  const page = await context.newPage(), known = new Map(), done = new Set(), count = new Map(); page.setDefaultTimeout(20000); page.blind = new Map(); const spent = {}, born = Date.now(); let stage = '열기', mark = born; page.tick = k => { const t = Date.now(); spent[stage] = (spent[stage] ?? 0) + t - mark; mark = t; stage = k; }; page.on('dialog', d => d.dismiss().catch(() => {})); page.on('popup', p => p.close().catch(() => {}));
  // 모양, 글꼴, 스크립트 파일을 못 받은 화면을 재면 없는 문제가 나온다. 그런 화면은 적지 않고 다시 연다
  page.on('requestfailed', q => { const e = q.failure()?.errorText ?? ''; if (/^(stylesheet|font|script)$/.test(q.resourceType()) && NET.test(e)) page.lost = `${e} (${q.url().split('?')[0].split('/').pop()})`; });
  let steps = [], guard = false, loads = 0, before = -1;
  const open = async () => { page.tick('열기'); loads++; if (guard) { await page.unroute('**/*'); guard = false; } const r = await page.goto(site + job.p, { waitUntil: 'load', timeout: 45000 }); if (r && r.status() >= 400 && !/404/.test(job.p)) throw new Error(`${r.status()} 응답`); await page.evaluate(code); page.tick('자리 잡기 기다리기'); await page.evaluate(() => __textcheck.settle(4000)); page.tick('끝까지 내려 보기'); await page.evaluate(() => __textcheck.tour()); page.tick('자리 잡기 기다리기'); (await page.evaluate(() => __textcheck.settle(4000))).forEach(f => stat.fonts.add(f)); steps = []; page.tick('누르기'); };
  const tally = () => { page.tick('끝'); stat.slow.push({ page: job.p, w: job.ws.join('·'), s: Math.round((Date.now() - born) / 1000), in: Object.fromEntries(Object.entries(spent).map(([k, v]) => [k, Math.round(v / 1000)])) }); };
  // 누르기 시작하면 다른 화면으로 넘어가지 않게 하고, 바깥 주소에서는 읽는 것 말고 무엇도 보내지 않는다
  const lock = async () => { if (guard) return; guard = true; await page.route('**/*', r => { const q = r.request(); return (q.isNavigationRequest() && q.frame() === page.mainFrame()) || (!LOCAL && !/^(GET|HEAD|OPTIONS)$/.test(q.method())) ? r.abort() : r.continue(); }); };
  try {
    await open(); await look(page, job, steps, !phone(job.w) && job.limit > 0); if (phone(job.w)) { await squat(page, job); if (job.limit) { page.tick('폭 바꾸기'); await page.setViewportSize(view(job.w).viewport); await page.evaluate(() => __textcheck.settle(1500)); } page.tick('누르기'); } let n = 0; const fresh = new Set(), skip = [...(set.skip ?? []), ...job.skip];
    while (n < job.limit) {
      if (late()) throw new Error('시간이 지나서 멈췄어요');
      if (await page.evaluate(s => __textcheck.unfold(s), skip)) { await page.evaluate(() => __textcheck.settle()); await look(page, job, [...steps, '접힌 글 모두']); }
      const now = await page.evaluate(s => __textcheck.pressable(s), skip), here = new Set(now.map(b => b.key));
      for (const b of now) { if (!known.has(b.key)) { known.set(b.key, b); if (steps.length) fresh.add(b.key); if (b.on) done.add(b.key); } }
      const ok = b => { if (done.has(b.key)) return false; if (!LOCAL && !b.quiet && (b.submit || RISKY.test(b.name))) { done.add(b.key); if (b.name) stat.left.set(b.name, (stat.left.get(b.name) ?? 0) + 1); return false; } if ((count.get(b.kin) ?? 0) >= alike) { done.add(b.key); return false; } return true; };
      const l = now.filter(ok), b = l.find(b => fresh.has(b.key) && !b.leave) ?? l.find(b => !b.leave) ?? l[0];
      if (!b) { if (loads < 10 && steps.length && [...known.values()].some(b => !here.has(b.key) && ok(b))) { if (before === n) break; before = n; await open(); continue; } break; } // 다시 열어도 누를 것이 없으면 끝
      await lock(); done.add(b.key); count.set(b.kin, (count.get(b.kin) ?? 0) + 1); n++; stat.pressed++; if (opt.trace) console.error(`  ${n} ${b.name}`);
      if (b.submit && LOCAL) { await page.evaluate(i => __textcheck.press(i), b.i); await page.evaluate(() => __textcheck.settle()); await look(page, job, [...steps, b.name]); if (await page.evaluate(() => __textcheck.fill())) { const again = (await page.evaluate(s => __textcheck.pressable(s), skip)).find(x => x.key === b.key); if (again) await page.evaluate(i => __textcheck.press(i), again.i); await page.waitForTimeout(set.wait ?? 1500); } }
      else await page.evaluate(i => __textcheck.press(i), b.i);
      steps.push(b.name || '이름 없는 버튼'); if (await page.evaluate(() => typeof __textcheck).catch(() => 'undefined') === 'undefined') { await page.waitForLoadState('load'); await page.evaluate(code); }
      await page.evaluate(() => __textcheck.settle()); await look(page, job, steps);
    }
    if (n >= job.limit && job.limit) stat.full.push(`${job.p} ${job.w}`);
  } catch (e) { tally(); if ((job.again ?? 0) < 3 && NET.test(e.message) && !late()) { await page.close().catch(() => {}); await wait(1000); return run(context, { ...job, again: (job.again ?? 0) + 1 }); } // 화면 탓이 아니라 네트워크가 잠깐 끊긴 것이라 다시 연다
    stat.broken.push(`${job.p} ${job.w}: ${String(e.message).split('\n')[0]}`); await page.close().catch(() => {}); return false; }
  tally(); await page.close().catch(() => {});
  // 재기는 했는데 찍기만 실패했으면 새 탭에서 한 번 더 본다. 그래도 안 되면 못 봤다고 적는다
  if (page.blind.size) { const l = [...page.blind.values()]; if (!job.blind && !late()) { console.error(`${l[0]}. 새 탭에서 다시 해 봐요.`); return run(context, { ...job, blind: true }); } stat.broken.push(...l); }
  return true;
}
// 시간이 다 되면 스스로 멈춘다. 밖에서 강제로 끊기면 검사 자리가 같이 죽을 수 있다. 응답 없는 화면이 있어도 20초 안에는 끝낸다
// 거의 다 봤으면(남은 것이 넷에 하나까지) --more만큼 한 번 더 준다. 한번 멈추기로 하면 되돌리지 않는다
let end = opt.minutes ? Date.now() + opt.minutes * 60000 : Infinity, longer = false, stopped = false, at = 0, over = 0, told = 0; const wait = ms => new Promise(r => setTimeout(r, ms));
const late = () => { if (stopped || Date.now() <= end) return stopped; const left = jobs.length - over; if (opt.more && !longer && left <= jobs.length / 4) { longer = true; end = Date.now() + opt.more * 60000; console.error(`${opt.minutes}분이 지났지만 ${left}/${jobs.length}만 남아서 ${opt.more}분까지 더 봐요.`); return false; } return stopped = true; };
const tell = () => { const p = Math.floor(++over / jobs.length * 10); if (p > told) { told = p; console.error(`${over}/${jobs.length} 화면, ${Math.round((Date.now() - stat.t0) / 1000)}초, 찾은 것 ${cards.size}`); } };
// 브라우저를 오래 켜 두면 메모리가 쌓여서, 화면 몇 개마다 새로 켠다. 쓰던 것은 마지막 화면이 끝나면 끈다
let now = { b: Promise.resolve(browser), used: 0, open: 0 }; const quit = x => x.b.then(b => b.close()).catch(() => {});
const borrow = () => { if (now.used >= 12) { const old = now; old.last = true; now = { b: chromium.launch(launch), used: 0, open: 0 }; if (!old.open) quit(old); } now.used++; now.open++; return now; }, give = x => { if (!--x.open && x.last) return quit(x); };
const work = Promise.all([...Array(Math.min(opt.tabs, jobs.length))].map(async () => { for (;;) { if (late()) break; const job = jobs[at++]; if (!job) break; if (ended.has(name(job))) { over++; continue; } const x = borrow(), c = await (await x.b).newContext(view(job.w)); if (await run(c, job)) ended.add(name(job)); await c.close().catch(() => {}); await give(x); await save(); tell(); } }));
await (opt.minutes ? Promise.race([work, (async () => { while (!late() || Date.now() < end + 20000) await wait(1000); })()]) : work); await Promise.race([quit(now), wait(10000)]);
const rest = jobs.filter(j => !ended.has(name(j))); const short = stopped && rest.length > 0, spentAll = opt.minutes + (longer ? opt.more : 0); if (short) stat.broken = [...stat.broken.filter(b => !/시간이 지나서 멈췄어요$/.test(b)), `${spentAll}분이 지나서 멈췄어요. 다 못 봤어요(${rest.length}/${jobs.length}): ${rest.map(j => `${j.p} ${j.ws.join('·')}`).join(', ')}`]; stat.slow.sort((a, b) => b.s - a.s).splice(5);

// 괜찮은 것 빼기. 까닭이 있어야 하고, 이제 안 나오는 것도 알려 준다
const used = new Set(), list = [...cards.values()], hit = (a, c, p, w) => (!a.rule || a.rule === p.rule) && (!a.text || c.text.includes(a.text)) && (!a.path || c.path.includes(a.path)) && (!a.widths || a.widths.includes(w));
for (const c of list) for (const p of c.problems) { const a = (config.allow ?? []).find(a => p.widths.every(w => hit(a, c, p, w))); if (a) { p.allowed = a.why; used.add(a); } }
const LEVEL = c => c.problems.every(p => p.allowed) ? 'allowed' : c.problems.some(p => p.level === 'fail' && !p.allowed) ? 'fail' : 'warn'; for (const c of list) { c.level = LEVEL(c); c.widths = [...new Set(c.seen.map(s => s.w))].sort((a, b) => a - b); c.shots.sort((a, b) => a.w - b.w); c.pages = [...new Set(c.seen.map(s => s.page))]; }
// 같은 자리에서 글만 바뀐 것은 한 번에 고치므로 하나로 센다. 이름(id)만 다른 되풀이 칸도 같은 자리다
const ORDER = ['fail', 'warn', 'allowed'], spots = new Map(); for (const c of list) { const k = `${c.level === 'allowed'}|${c.kind}|${c.path.replace(/^#[\w-]+(?= > .* > )/, '#').replace(/([\w#-]+(?:\.[\w-]+)?)(?:\.[\w-]+)*/g, '$1')}`; spots.set(k, [...spots.get(k) ?? [], c]); }
const places = [...spots.values()].map(l => { l.sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level) || b.problems.length - a.problems.length || b.seen.length - a.seen.length); const u = (f, s) => [...new Set(l.flatMap(f))].sort(s); return { level: l[0].level, items: l, rules: u(c => c.problems.filter(p => !p.allowed || c.level === 'allowed').map(p => p.rule)), widths: u(c => c.widths, (a, b) => a - b), pages: u(c => c.pages) }; }).sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level) || b.items[0].problems.length - a.items[0].problems.length || b.pages.length - a.pages.length);
const result = { site, when: new Date().toISOString(), title: config.title ?? first.hostname, pages: pages.map(x => x.p), unseen, stat: { ...stat, left: Object.fromEntries(stat.left), fonts: [...stat.fonts], seconds: Math.round((Date.now() - stat.t0) / 1000), t0: undefined }, unused: opt.quick || opt.only || opt.widths ? [] : (config.allow ?? []).filter(a => !used.has(a)), places };
await writeFile(path.join(out, 'result.json'), JSON.stringify(result)); await writeFile(path.join(out, 'index.html'), report(result)); if (!stat.broken.length) await rm(note, { force: true }); else if (opt.minutes) await saving.catch(() => {});
const num = l => places.filter(c => c.level === l).length, bad = num('fail');
for (const c of places.filter(c => c.level === 'fail').slice(0, 40)) console.log(`실패  ${c.items[0].text.slice(0, 50)}${c.items.length > 1 ? ` (같은 자리 ${c.items.length}개)` : ''}  |  ${c.rules.map(r => RULES[r].name).join(', ')}  |  폭 ${c.widths.join(' ')}  |  ${c.pages[0]}${c.pages.length > 1 ? ` 말고 ${c.pages.length - 1}곳 더` : ''}`);
if (bad > 40) console.log(`실패가 ${bad - 40}개 더 있어요. 결과 페이지에서 보세요.`);
console.log(`\n화면 ${pages.length}개 × 폭 ${widths.length}개, ${stat.pressed}번 누르고 ${stat.looks}번 쟀어요 (${result.stat.seconds}초).\n실패 ${bad}, 주의 ${num('warn')}, 까닭이 있어 뺀 것 ${num('allowed')}\n${path.join(out, 'index.html')}`);
if (unseen.length) console.log(`이번에 안 본 화면 ${unseen.length}개(전체 검사에서 봐요): ${unseen.join(' ')}`); for (const b of stat.broken) console.log(`못 본 것: ${b}`); for (const a of result.unused) console.log(`이제 안 나와요. 설정에서 지워도 돼요: ${a.text ?? a.path} (${a.why})`);
if (short || opt.trace || stat.slow[0]?.s >= 30) for (const x of stat.slow.slice(0, 3)) console.log(`오래 걸린 화면: ${x.page} 폭 ${x.w} ${x.s}초 (${Object.entries(x.in).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')})`);
// 마지막 한 줄만 보고도 고칠 글이 있는지, 시간이 모자랐을 뿐인지 알게 한다
const lack = short ? `${jobs.length}번 볼 것 가운데 ${rest.length}번을 못 봤어요` : '', [head, tail, leave] = bad ? ['글자 배치 문제를 찾았어요', `고칠 곳이 ${bad}곳 있어요.${lack ? ` 시간도 모자라서 ${lack}.` : ''}`, 1] : short ? ['시간이 모자랐어요. 문제를 찾은 것은 아니에요', `본 화면에서는 문제가 없었지만 ${lack}. 컴퓨터가 덜 바쁠 때 다시 돌려 주세요.`, 4] : stat.broken.length ? ['열지 못한 화면이 있어요', `${stat.broken.length}개를 못 봤어요. 찾은 문제는 없어요.`, 3] : opt.warn && num('warn') ? ['볼 만한 곳이 있어요', `${num('warn')}곳이에요.`, 1] : ['', '', 0];
if (leave) console.log(`\n${process.env.GITHUB_ACTIONS ? `::error title=${head}::` : `${head}. `}${tail}`);
process.exit(leave);
