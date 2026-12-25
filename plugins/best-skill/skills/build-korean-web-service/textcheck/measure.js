// 화면 안에서 도는 부분: 글이 놓인 자리를 재고, 누를 것을 찾고, 그림을 찍을 자리로 옮긴다. 어떤 파일도 불러오지 않는다.
// 글은 "흐름"으로 묶는다. 한 흐름은 줄이 저절로 바뀔 수 있는 글 한 덩어리라, <br>이나 다른 상자에서 바뀐 줄은 문제로 보지 않는다.
(() => {
  const HAN = /[\uac00-\ud7a3]/, WORD = /[\p{L}\p{N}]/u, CJK = /[\u3040-\u30ff\u4e00-\u9fff]/;
  const CONTROL = 'button,[role=button],[role=tab],[role=radio],[role=checkbox],[role=option],[role=menuitem],[role=switch],summary,a[href],label';
  const BUTTON = 'button,[role=button],[role=tab],[role=radio],[role=option],[role=menuitem],[role=switch],a[href],label';
  const PRESS = 'summary,button,[role=button],[role=tab],[role=radio],[role=checkbox],[role=option],[role=menuitem],[role=switch],input[type=radio],input[type=checkbox],input[type=submit],input[type=button],[aria-expanded],[aria-haspopup],a[href^="#"]';
  const HEAD = 'h1,h2,h3,h4,h5,h6,[role=heading],legend,caption';
  const CODE = 'code,pre,kbd,samp,[contenteditable]', NOT = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'OBJECT', 'CANVAS', 'VIDEO', 'AUDIO', 'TEXTAREA', 'SELECT', 'OPTION', 'HEAD', 'svg', 'math']);
  // 숫자 뒤에 붙어야 하는 말
  const PARTICLE = '(?=$|[\\s.,)~·!?/:…]|[은는이가을를의에도로과와만씩쯤째]|까지|부터|이나|마다|보다|이에|이며|이면|으로|에서|동안|안에|이내|이상|이하)';
  const UNIT = new RegExp(`^(?:(?:천|백|십)?[만억조]?\\s?(?:원|달러|엔|유로)|[만억조천백]|개월|개|명|일|주|월|년|시간|시|분|초|평|층|번째|번|회|장|곳|건|살|세|배|호|권|벌|마리|대|칸|쪽|줄|점|위|자|글자|가지|단계|단어|m|cm|mm|km|㎡|kg|g|mg|L|ml|px|%|[KMG]B)${PARTICLE}`);
  const NUMBER = /(?:^|[^\w-])[\d][\d,.]*\s?(?:[천백십]?[만억조천백])?$/;
  const AMOUNT = /\d[\d,.]*\s?[천백십]?[만억조천백]?\s?(?:원|달러|개월|개|명|일|주|월|년|시간|시|분|초|평|층|번|회|장|곳|건|살|세|배|%|kg|g|m|cm)$/;
  const TAIL = /^(?:(?:더|덜)(?! [\uac00-\ud7a3])|(?:이상|이하|미만|초과|까지|부터|정도|안팎|할인|추가|그대로|쯤|씩|만|남음|안에|이내|차이|절약|무료|적게|많게|싸게)(?![\uac00-\ud7a3]{2,}))/; // ‘7일 더 줘요’의 더는 뒤의 말에 붙는다
  const PRICE = /(?:금액|가격|요금|비용|값|견적)$/, SAME = /^(?:그대로|추가|없음|무료|포함|별도|더)(?![\uac00-\ud7a3]{2,})/;

  let refs = [], styles, boxes, clips;
  const style = e => { let s = styles.get(e); if (!s) styles.set(e, s = getComputedStyle(e)); return s; };
  const up = e => e.assignedSlot || e.parentElement || e.getRootNode().host || null;
  const near = (e, q) => { for (let x = e; x; x = up(x)) if (x.matches(q)) return x; return null; };
  const holds = (a, b) => { for (let x = b; x; x = up(x)) if (x === a) return true; return false; };
  const inline = d => d === 'inline' || d === 'contents' || d.startsWith('ruby');
  const alpha = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return c === 'transparent' ? 0 : 1; const p = m[1].split(/[,/ ]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
  const units = t => [...t].reduce((a, c) => a + (HAN.test(c) || CJK.test(c) ? 1 : c === ' ' ? .3 : .56), 0);
  const tidy = t => t.replace(/\s+/g, ' ').trim();

  function* walk(root) {
    for (const e of root.children) {
      if (NOT.has(e.tagName) || e.inert || style(e).display === 'none') continue;
      yield e; if (e.shadowRoot) yield* walk(e.shadowRoot); yield* walk(e);
    }
  }
  const behind = e => { for (let x = up(e); x; x = up(x)) { const s = style(x); if (s.backgroundImage !== 'none') return 'image'; if (alpha(s.backgroundColor) > .5) return s.backgroundColor; } return 'rgb(255, 255, 255)'; };
  const solidBack = e => alpha(style(e).backgroundColor) > .5 || style(e).backgroundImage !== 'none';
  function hit(x, y) { let e = document.elementFromPoint(x, y); while (e?.shadowRoot) { const n = e.shadowRoot.elementFromPoint(x, y); if (!n || n === e) break; e = n; } return e; }
  // 눈에 보이는 테두리: 선, 안쪽 그림자로 그린 선(아래에만 있으면 밑줄이라 뺀다), 뒤와 다른 바탕색. 쪽마다 두께를 준다(없으면 null)
  function box(e) {
    if (boxes.has(e)) return boxes.get(e);
    const s = style(e), side = { top: null, right: null, bottom: null, left: null }; let fill = false;
    for (const k in side) { const K = k[0].toUpperCase() + k.slice(1), w = parseFloat(s[`border${K}Width`]); if (w > 0 && s[`border${K}Style`] !== 'none' && alpha(s[`border${K}Color`]) > .05) side[k] = w; }
    if (s.boxShadow !== 'none') for (const part of s.boxShadow.split(/,(?![^(]*\))/)) {
      const color = part.match(/rgba?\([^)]+\)|color\([^)]+\)|#\w+/)?.[0] ?? '', [x = 0, y = 0, blur = 0, spread = 0] = (part.replace(color, '').match(/-?[\d.]+(?=px)/g) ?? []).map(Number);
      if (alpha(color) < .1) continue;
      const w = { left: spread + x, right: spread - x, top: spread + y, bottom: spread - y };
      if (part.includes('inset')) { if (blur < 3 && !(w.bottom > 0 && w.top <= 0 && w.left <= 0 && w.right <= 0)) for (const k in side) if (w[k] > 0) side[k] = Math.max(side[k] ?? 0, w[k]); } else if (blur === 0) for (const k in side) if (spread > 0) side[k] ??= 0;
    }
    if (!inline(s.display) && ((alpha(s.backgroundColor) > .06 && s.backgroundColor !== behind(e)) || (s.backgroundImage.includes('gradient') && s.backgroundSize === 'auto')) && !/text/.test(s.webkitBackgroundClip)) { fill = true; for (const k in side) side[k] ??= 0; }
    const n = Object.values(side).filter(x => x !== null).length, out = { side, fill, any: n > 0, full: n > 2 }; boxes.set(e, out); return out;
  }
  // 넘겨 볼 수 있는 방향으로는 바깥 상자가 자르는 것이 아니다. 넘기면 나온다
  const beyond = (l, x, y) => l.map(h => ({ el: h.el, x: h.x && !x, y: h.y && !y })).filter(h => h.x || h.y);
  const panel = (e, s) => e.matches('dialog,[role=dialog],[aria-modal=true],[role=menu],[role=listbox],[role=tooltip]') || (/absolute|fixed/.test(s.position) && !e.matches(BUTTON) && e.offsetHeight > 100 && e.offsetWidth > 120 && solidBack(e));
  // 이 요소를 자르는 상자들. 넘기면 볼 수 있는 것(scroll)과 볼 수 없는 것(hidden)을 나눈다
  function clip(e) {
    if (clips.has(e)) return clips.get(e);
    const s = style(e), out = { hidden: [], scroll: null, layer: null, gone: false }; let p = up(e);
    if (s.position === 'fixed') { out.layer = e; p = null; } else if (s.position === 'absolute') while (p && style(p).position === 'static' && style(p).transform === 'none' && style(p).containerType === 'normal') p = up(p);
    if (p) {
      const a = clip(p), c = style(p); out.hidden = a.hidden; out.scroll = a.scroll; out.layer = a.layer; out.gone = a.gone;
      if (p !== document.body && p !== document.documentElement) {
        const x = c.overflowX, y = c.overflowY;
        if (x !== 'visible' || y !== 'visible') {
          const sx = /auto|scroll/.test(x), sy = /auto|scroll/.test(y);
          out.hidden = beyond(a.hidden, sx, sy); if (sx || sy) out.scroll = { el: p, x: sx, y: sy, before: a.scroll };
          if (!sx || !sy) out.hidden = [...out.hidden, { el: p, x: !sx && x !== 'visible', y: !sy && y !== 'visible' }];
        }
      }
    }
    // 위에 뜬 창과 판은 뒤의 글을 덮는 것이 제 일이다
    if (s.position === 'sticky' || panel(e, s)) out.layer = e;
    if (/inset\((50|100)%/.test(s.clipPath) || (e.offsetWidth <= 1 && e.offsetHeight <= 1 && s.overflow !== 'visible')) out.gone = true;
    clips.set(e, out); return out;
  }
  // 요소 안의 글을 자르는 상자들: 요소 자신도 글을 자른다
  function inside(e) {
    const a = clip(e), s = style(e), x = s.overflowX, y = s.overflowY; if (inline(s.display) || (x === 'visible' && y === 'visible') || e === document.body || e === document.documentElement) return a;
    const sx = /auto|scroll/.test(x), sy = /auto|scroll/.test(y); return { ...a, scroll: sx || sy ? { el: e, x: sx, y: sy, before: a.scroll } : a.scroll, hidden: !sx || !sy ? [...beyond(a.hidden, sx, sy), { el: e, x: !sx && x !== 'visible', y: !sy && y !== 'visible' }] : beyond(a.hidden, sx, sy) };
  }
  const rect = r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
  const inner = e => { const r = e.getBoundingClientRect(), s = style(e), n = k => parseFloat(s[k]) || 0; return { left: r.left + n('borderLeftWidth'), right: r.right - n('borderRightWidth'), top: r.top + n('borderTopWidth'), bottom: r.bottom - n('borderBottomWidth') }; };
  // 넘기는 상자에서 지금 보이는 부분. 안 보이면 null
  const seenPart = (i, c) => { let r = i; for (let q = c.scroll; q; q = q.before) { const b = inner(q.el); r = { left: Math.max(r.left, b.left), right: Math.min(r.right, b.right), top: Math.max(r.top, b.top), bottom: Math.min(r.bottom, b.bottom) }; } return r.right - r.left > 1 && r.bottom - r.top > 1 ? r : null; };
  const join = l => ({ left: Math.min(...l.map(r => r.left)), right: Math.max(...l.map(r => r.right)), top: Math.min(...l.map(r => r.top)), bottom: Math.max(...l.map(r => r.bottom)) });

  // 글자가 실제로 칠해지는 높이. 줄 상자는 글자보다 커서 그대로 쓰면 닿지 않은 것도 닿았다고 나온다
  const pen = document.createElement('canvas').getContext('2d'), inks = new Map();
  function ink(text, r, s) {
    const font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, key = font + text; let m = inks.get(key);
    if (!m) { pen.font = font; const t = pen.measureText(text); inks.set(key, m = { a: t.fontBoundingBoxAscent, d: t.fontBoundingBoxDescent, ta: t.actualBoundingBoxAscent, td: t.actualBoundingBoxDescent }); }
    const h = r.bottom - r.top, k = m.a + m.d > 0 ? h / (m.a + m.d) : 0; if (!k) return rect(r);
    return { left: r.left, right: r.right, top: r.top + (m.a - m.ta) * k, bottom: r.top + (m.a + m.td) * k };
  }

  // ---- 흐름과 줄
  const plain = e => { const s = style(e); return s.display === 'inline-block' && s.position !== 'absolute' && s.position !== 'fixed' && !box(e).any && !e.matches(CONTROL); };
  const root = e => { const s = style(e); return !inline(s.display) && !(plain(e) && !/flex|grid/.test(style(up(e) ?? e).display)); };
  function runs(r) {
    const out = [[]], flex = /flex|grid/.test(style(r).display), cut = () => { if (out.at(-1).length) out.push([]); };
    const visit = p => { for (const n of p.childNodes) {
      if (n.nodeType === 3) { if (n.data.trim()) { if (flex && p === r) cut(); out.at(-1).push(n); if (flex && p === r) cut(); } else if (out.at(-1).length) out.at(-1).push(' '); }
      else if (n.nodeType === 1) {
        if (n.tagName === 'BR') { cut(); continue; } if (n.tagName === 'WBR') continue; if (NOT.has(n.tagName) || n.shadowRoot) { continue; }
        const s = style(n); if (s.display === 'none' || s.position === 'absolute' || s.position === 'fixed') continue;
        if (s.float !== 'none') continue;
        if (inline(s.display) || plain(n)) visit(n); else if (s.display.startsWith('inline')) out.at(-1).push(' '); else cut();
      } } };
    visit(r); return out.filter(x => x.some(n => n !== ' '));
  }
  const range = document.createRange(), rects = (n, a, b) => { range.setStart(n, a); range.setEnd(n, b); return [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0); };
  // 글 한 도막을 줄이 바뀌는 곳에서 나눈다
  function pieces(run) {
    const out = []; let gap = false, forced = false;
    for (const n of run) {
      if (n === ' ') { gap = true; continue; }
      const e = n.parentElement, s = style(e), t = n.data; if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const pre = /pre|break-spaces/.test(s.whiteSpace); if (/^\s/.test(t)) gap = true;
      const add = (a, b, r) => { out.push({ text: t.slice(a, b), r, ink: ink(t.slice(a, b), r, s), e, gap, forced, size: parseFloat(s.fontSize) }); gap = forced = false; };
      const all = rects(n, 0, t.length), one = all.length && Math.max(...all.map(r => r.top)) - Math.min(...all.map(r => r.top)) < 2;
      if (one && !(pre && t.includes('\n'))) { const a = t.search(/\S/), b = t.trimEnd().length; add(a, b, join(rects(n, a, b).concat())); if (/\s$/.test(t)) gap = true; continue; }
      for (const m of t.matchAll(/\S+/g)) {
        const between = t.slice(0, m.index).match(/\s*$/)[0]; if (between) gap = true; if (pre && between.includes('\n')) forced = true;
        const l = rects(n, m.index, m.index + m[0].length); if (!l.length) continue;
        if (l.length === 1 || Math.max(...l.map(r => r.top)) - Math.min(...l.map(r => r.top)) < 2) { add(m.index, m.index + m[0].length, join(l)); continue; }
        let from = m.index, last = null, rs = [];
        for (let i = m.index; i < m.index + m[0].length; i++) {
          const low = t.charCodeAt(i) >= 0xdc00 && t.charCodeAt(i) < 0xe000; if (low) continue; const r = rects(n, i, i + (t.codePointAt(i) > 0xffff ? 2 : 1))[0]; if (!r) continue;
          if (last && r.top > last.top + last.height * .4 && r.left < last.right) { add(from, i, join(rs)); from = i; rs = []; } rs.push(r); last = r;
        }
        if (rs.length) add(from, m.index + m[0].length, join(rs));
      }
      if (/\s$/.test(t)) gap = true;
    }
    return out;
  }
  function lines(ps) {
    const out = [];
    for (const p of ps) {
      const l = out.at(-1), q = l?.ps.at(-1), mid = r => (r.top + r.bottom) / 2;
      if (!l || (p.r.left < q.r.right - 1 && mid(p.r) > mid(q.r) + Math.min(p.r.bottom - p.r.top, q.r.bottom - q.r.top) * .3)) out.push({ ps: [p], text: p.text, soft: !!l && !p.forced, gap: p.gap });
      else { l.ps.push(p); l.text += (p.gap ? ' ' : '') + p.text; }
    }
    for (const l of out) { l.r = join(l.ps.map(p => p.r)); l.ink = join(l.ps.map(p => p.ink)); }
    return out;
  }
  const path = e => { const out = []; for (let x = e; x && out.length < 4 && x !== document.body; x = up(x)) { const c = [...x.classList].filter(k => /^[a-zA-Z][\w-]{0,24}$/.test(k) && !/^(is|on|open|active|selected|ing|still)\b/.test(k)).slice(0, 2); out.unshift(x.id && !/\d/.test(x.id) ? `#${x.id}` : x.tagName.toLowerCase() + c.map(k => `.${k}`).join('')); if (x.id && !/\d/.test(x.id)) break; } return out.join(' > '); };

  // ---- 재기. opt.end: 끝까지 내렸을 때 아래 줄이 마지막 글을 가리는지도 본다
  function measure(opt = {}) {
    styles = new Map(); boxes = new Map(); clips = new Map(); refs = [];
    const vw = document.documentElement.clientWidth, found = new Map(), flows = [], controls = [];
    const add = (f, e, rule, level, data = {}) => {
      const target = f.control && !['page'].includes(rule) ? f.control : e; let g = found.get(f);
      if (!g) { found.set(f, g = { ref: refs.length, text: f.text, lines: f.lines?.map(l => l.text) ?? [], path: path(target), kind: f.kind, problems: [], marks: [] }); refs.push({ el: target, f }); }
      if (!g.problems.some(p => p.rule === rule && p.say === data.say)) g.problems.push({ rule, level, ...data });
    };
    const inputs = [];
    for (const e of walk(document.body)) {
      if (e.tagName === 'INPUT') { inputs.push(e); continue; }
      if (e.matches(CONTROL) && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) controls.push(e);
      if (!root(e) || !e.firstChild) continue;
      const w = style(e).writingMode; if (w.startsWith('vertical') || w.startsWith('sideways')) continue;
      if (clip(e).gone) continue;
      for (const run of runs(e)) { let ps = pieces(run); if (!ps.length || clip(ps[0].e).gone) continue; flows.push({ e, ps }); }
    }
    document.querySelectorAll('textarea').forEach(t => inputs.push(t));
    // 잘린 글을 먼저 가려낸다: 다 잘린 글은 안 보이는 글이라 빼고, 일부만 잘린 글은 문제로 남긴다
    const kept = [], top = curtain();
    for (const f of flows) {
      f.ps.forEach(p => { p.cut = null; for (const h of inside(p.e).hidden) { const b = inner(h.el), w = p.ink.right - p.ink.left, t = p.ink.bottom - p.ink.top; const ox = h.x ? Math.max(b.left - p.ink.left, p.ink.right - b.right, 0) : 0, oy = h.y ? Math.max(b.top - p.ink.top, p.ink.bottom - b.bottom, 0) : 0; if (ox >= w - .5 || oy >= t - .5) p.cut = { all: true, by: h.el }; else if ((ox > 1.5 || oy > 1.5) && !p.cut) p.cut = { all: false, by: h.el, ox, oy }; } });
      if (f.ps.every(p => p.cut?.all) || (top && !holds(top, f.e) && !clip(f.e).layer)) continue;
      f.lines = lines(f.ps); f.text = tidy(f.lines.map(l => (l.gap ? ' ' : '') + l.text).join('')); f.units = units(f.text); f.soft = f.lines.filter(l => l.soft).length;
      f.r = join(f.lines.map(l => l.r)); if (f.r.right <= 0 || f.r.bottom + scrollY <= 0) continue;
      const c = near(f.e, CONTROL); f.control = c && (!inline(style(c).display)) ? c : null; f.head = near(f.e, HEAD); f.size = Math.max(...f.ps.map(p => p.size)); kept.push(f);
    }
    const byControl = new Map(); for (const f of kept) if (f.control) byControl.set(f.control, [...byControl.get(f.control) ?? [], f]);
    const card = c => { const l = byControl.get(c) ?? []; return !!c.querySelector('img,picture,video') || (l.length > 1 && l.some(f => f.units > 18)) || c.getBoundingClientRect().height > 150; };
    // 위아래로 늘어선 메뉴나 목록의 한 줄은 버튼처럼 생겨도 글이 길면 두 줄이 자연스럽다
    const listed = c => { if (!/^(start|left)$/.test(style(c).textAlign)) return false; const m = near(up(c), 'nav,ul,ol,[role=menu],[role=listbox]') ?? up(up(c)), r = c.getBoundingClientRect(), k = m.getBoundingClientRect(); return r.width > k.width * .7 && [...m.querySelectorAll(BUTTON)].filter(b => Math.abs(b.getBoundingClientRect().left - r.left) < 2).length > (m.matches('nav,ul,ol,[role]') ? 1 : 3); };
    const buttonish = c => c.matches(BUTTON) && !listed(c) && (box(c).full || c.matches('[role=tab]') || !!near(c, 'nav,[role=tablist]'));

    for (const f of kept) {
      const { e, control: c } = f, s = style(e), big = !f.head && !c && f.size >= 22 && f.units <= 60, tight = !!c && buttonish(c) && !card(c);
      const all = [...e.children].length ? tidy(e.innerText ?? '') : f.text, tag = !c && !f.head && box(e).full && f.units <= 12 && units(all) <= 14 && !e.matches('p,li,dd,blockquote');
      const note = !!c && (byControl.get(c) ?? []).some(g => g !== f && g.r.bottom <= f.r.top + 2 && g.r.left < f.r.right);
      f.kind = tight ? 'button' : c ? 'row' : f.head ? 'head' : tag ? 'tag' : big ? 'big' : e.matches('th,dt,td') ? 'cell' : 'body';
      const vis = f.lines.filter(l => !l.ps.every(p => p.cut?.all)), code = near(e, CODE);
      // 정보 둘이 든 버튼에서 둘 사이로만 줄이 바뀌었으면 뜻은 지켜졌다
      const sense = f.soft > 0 && f.lines.every((l, i) => !l.soft || (l.gap && l.ps[0].e !== f.lines[i - 1].ps.at(-1).e && f.lines.length === 2));
      // 1. 짧은 글이 여러 줄
      if (f.soft && !code) {
        const n = f.lines.length, u = f.units;
        if (note) { if (u <= 6) add(f, e, 'wrap', 'warn', { n }); } else if (tight) { if (u <= 18) add(f, e, 'wrap', sense ? 'warn' : 'fail', { n }); else if (u <= 28) add(f, e, 'wrap', 'warn', { n }); }
        else if (tag) add(f, e, 'wrap', u <= 10 ? 'fail' : 'warn', { n });
        else if (c && !card(c)) { if (u <= 8) add(f, e, 'wrap', 'fail', { n }); else if (u <= 14) add(f, e, 'wrap', 'warn', { n }); }
        else if (c && !note && u <= 7) add(f, e, 'wrap', 'warn', { n });
        else if (f.kind === 'cell' && u <= 6) add(f, e, 'wrap', 'warn', { n });
      }
      // 2~4. 줄이 바뀐 자리
      const short = tight || tag || f.head || big || !!c;
      f.lines.forEach((l, i) => {
        if (!l.soft || code) return; const a = f.lines[i - 1].text, b = l.text, x = a.at(-1), y = b[0], at = [a.split(' ').slice(-3).join(' '), b.split(' ').slice(0, 3).join(' ')];
        const num = NUMBER.test(a) && UNIT.test(b) || (/\d\s?[만억조천]$/.test(a) && /^\d[\d,]*\s?(?:[천백십]?[만억조천]|원)/.test(b));
        if (num) add(f, e, 'unit', 'fail', { at });
        else if (AMOUNT.test(a) && TAIL.test(b)) { if (short || !/^(안에|이내|까지|부터)/.test(b)) add(f, e, 'unit', short ? 'fail' : 'warn', { at, tail: true }); }
        else if ((tight || tag || c) && PRICE.test(a) && SAME.test(b)) add(f, e, 'unit', 'fail', { at, tail: true });
        else if (!l.gap && !/^"/.test(getComputedStyle(l.ps[0].e, '::before').content) && WORD.test(x) && WORD.test(y) && !CJK.test(x) && !CJK.test(y)) { const w = a.split(' ').at(-1) + b.split(' ')[0]; if (HAN.test(x) || HAN.test(y) || (w.length < 22 && !/[/@_.:=]/.test(w))) add(f, e, 'word', 'fail', { at: [a.split(' ').at(-1), b.split(' ')[0]] }); }
      });
      // 3. 마지막 줄에 조금만 남은 것
      const last = f.lines.at(-1);
      if (last.soft && !code && !(sense && [...last.text].length > 2) && (f.head || big || c || tag)) {
        const t = last.text.replace(/[^\p{L}\p{N}]/gu, ''), wide = Math.max(...f.lines.map(l => l.r.right - l.r.left)), part = (last.r.right - last.r.left) / wide;
        // 길게 이어지는 글은 끝줄에 낱말 하나가 남아도 자연스럽다. 한두 글자만 남은 것은 볼 만하다
        const long = (c && !tight && f.units > 18) || note; if ([...t].length <= (note ? 1 : 2)) add(f, e, 'orphan', long ? 'warn' : 'fail', { at: [last.text] });
        else if (!last.text.includes(' ') && part < .36 && !long) add(f, e, 'orphan', tight ? 'fail' : 'warn', { at: [last.text] });
      }
      // 5. 상자 밖, 테두리에 닿음, 잘림, 말줄임
      let dots = null; for (let x = e; x && !dots; x = up(x)) { const k = style(x); if (k.textOverflow === 'ellipsis' && k.overflowX !== 'visible' && x.scrollWidth > x.clientWidth + 1) dots = x; if (k.webkitLineClamp !== 'none' && x.scrollHeight > x.clientHeight + 2) dots = x; if (x === c || x.offsetWidth > e.offsetWidth * 2) break; }
      if (dots) add(f, e, 'dots', tight || f.head || tag ? 'fail' : 'warn');
      else { const p = f.ps.find(p => p.cut); if (p) { const moved = style(p.cut.by.firstElementChild ?? p.cut.by).transform !== 'none'; add(f, e, 'cut', moved ? 'warn' : 'fail', { px: p.cut.all ? 0 : Math.round(Math.max(p.cut.ox, p.cut.oy)) }); } }
      if (vis.length && !dots && !f.ps.some(p => p.cut)) {
        const t = join(vis.map(l => l.ink)), todo = new Set(['top', 'right', 'bottom', 'left']); let worst = null;
        for (let x = e; x && x !== document.body && todo.size; x = up(x)) {
          const b = box(x), r = x.getBoundingClientRect(), k = style(x); if (inline(k.display)) continue;
          if (/auto|scroll/.test(k.overflowY) && x.scrollHeight > x.clientHeight) { todo.delete('top'); todo.delete('bottom'); } if (/auto|scroll/.test(k.overflowX) && x.scrollWidth > x.clientWidth) { todo.delete('left'); todo.delete('right'); }
          for (const side of [...todo]) if (b.side[side] !== null) {
            todo.delete(side); const w = b.side[side], d = side === 'top' || side === 'left' ? t[side] - r[side] : r[side] - t[side], gap = d - w;
            // 바탕색만 다른 상자는 글이 조금 비어져 나와도 티가 덜 나서, 닿은 것만 본다
            if (gap < (w > 0 ? 1.5 : .5)) { const level = 'fail', o = { side, gap: Math.round(gap * 10) / 10, out: d < -1, by: x }; if (!worst || o.gap < worst.gap) worst = o; } else if (gap < 3 && w > 0 && (tight || tag) && (side === 'left' || side === 'right')) worst ??= { side, gap: Math.round(gap * 10) / 10, out: false, near: true };
          }
          if (/absolute|fixed|sticky/.test(k.position)) break;
          if (/auto|scroll|hidden|clip/.test(k.overflowY)) { todo.delete('top'); todo.delete('bottom'); } if (/auto|scroll|hidden|clip/.test(k.overflowX)) { todo.delete('left'); todo.delete('right'); }
        }
        if (worst) add(f, e, worst.out ? 'out' : 'edge', worst.near ? 'warn' : 'fail', { side: worst.side, px: Math.abs(worst.gap) });
      }
      // 6. 화면 밖
      const scroll = inside(f.ps[0].e).scroll, canX = (() => { for (let q = scroll; q; q = q.before) if (q.x) return true; return false; })();
      if (!canX && vis.length) { const t = { ...join(vis.map(l => l.ink)) }; if (dots) { const d = dots.getBoundingClientRect(); t.left = Math.max(t.left, d.left); t.right = Math.min(t.right, d.right); } if ((t.right > vw + 1 && t.left < vw) || (t.left < -1 && t.right > 0)) add(f, e, 'page', 'fail', { px: Math.round(Math.max(t.right - vw, -t.left)) }); }
    }
    // 6. 겹친 글
    const seg = kept.flatMap(f => f.ps.filter(p => !p.cut).map(p => { const l = inside(p.e); return { f, p, i: seenPart(p.ink, l), l }; })).filter(x => x.i).sort((a, b) => a.i.top - b.i.top), layer = l => l.layer ?? l.scroll?.el ?? null;
    for (let i = 0; i < seg.length; i++) for (let j = i + 1; j < seg.length && seg[j].i.top < seg[i].i.bottom; j++) {
      const a = seg[i], b = seg[j]; if (a.f === b.f || (layer(a.l) !== layer(b.l) && !(start(a) && start(b)))) continue;
      const w = Math.min(a.i.right, b.i.right) - Math.max(a.i.left, b.i.left), h = Math.min(a.i.bottom, b.i.bottom) - Math.max(a.i.top, b.i.top); if (w < 2.5 || h < 2.5) continue;
      const small = Math.min((a.i.right - a.i.left) * (a.i.bottom - a.i.top), (b.i.right - b.i.left) * (b.i.bottom - b.i.top)); if (w * h < small * .08 || a.p.text === b.p.text) continue;
      if (!shown(a) || !shown(b)) continue; add(a.f, a.f.e, 'over', 'fail', { by: b.f.text.slice(0, 40) });
    }
    // 바탕 없이 떠 있는 위 줄과 본문: 넘기지 않은 처음 자리에서 겹치면 겹친 것이다. 바탕이 있으면 밑으로 지나가는 글이라 뺀다
    function start({ p, l, i }) { if (scrollY > 0 || i.top < 0 || i.bottom > innerHeight) return false; for (let q = l.scroll; q; q = q.before) if (q.el.scrollTop > 0) return false; const end = layer(l); for (let x = p.e; x && x !== document.body; x = up(x)) { if (solidBack(x)) return false; if (x === end) break; } return true; }
    // 불투명한 상자가 글 전체를 덮으면 뒤에 숨은 화면이라 겹쳐 보이지 않는다. 화면 안에 있을 때만 알 수 있다
    function shown({ f, p, i }) { const x = (i.left + i.right) / 2, y = (i.top + i.bottom) / 2; if (x < 0 || y < 0 || x > vw || y > innerHeight) return true; for (let h = hit(x, y); h && !holds(h, p.e) && !holds(p.e, h); h = up(h)) { const r = h.getBoundingClientRect(); if (solidBack(h) && !h.matches(BUTTON) && r.left <= f.r.left && r.right >= f.r.right && r.top <= f.r.top && r.bottom >= f.r.bottom) return false; } return true; }
    // 화면을 거의 다 덮은 창이 있으면 뒤의 글은 지금 안 보이는 글이다
    function curtain() { let e = hit(vw / 2, innerHeight / 2), out = null; for (; e && e !== document.body; e = up(e)) { const r = e.getBoundingClientRect(), s = style(e); if (s.position === 'fixed' && solidBack(e) && r.width * r.height > vw * innerHeight * .7) out = e; } return out; }
    // 6. 버튼이 덮은 글
    const solid = controls.filter(c => c.matches(BUTTON) && box(c).full && !card(c) && !clip(c).gone);
    for (const c of solid) {
      const r = seenPart(rect(c.getBoundingClientRect()), clip(c)), l = layer(clip(c)); if (!r) continue;
      for (const { f, p, i, l: k } of seg) {
        if (i.top > r.bottom) break; if (layer(k) !== l || holds(c, p.e) || holds(p.e, c) || f.control === c) continue;
        const w = Math.min(i.right, r.right) - Math.max(i.left, r.left), h = Math.min(i.bottom, r.bottom) - Math.max(i.top, r.top); if (w < 3 || h < 3) continue;
        const was = c.getBoundingClientRect(), from = p.e.getBoundingClientRect(), old = keepScroll(c); c.scrollIntoView({ block: 'center', behavior: 'instant' }); const q = c.getBoundingClientRect() , to = p.e.getBoundingClientRect(), dx = q.left - was.left, dy = q.top - was.top; if (Math.abs(to.left - from.left - dx) > 1 || Math.abs(to.top - from.top - dy) > 1) { old(); continue; } // 버튼만 딸려 온 것은 글을 덮은 것이 아니다
        const e = hit((Math.max(i.left, r.left) + Math.min(i.right, r.right)) / 2 + dx, (Math.max(i.top, r.top) + Math.min(i.bottom, r.bottom)) / 2 + dy); old();
        if (e && holds(c, e)) add(f, f.e, 'over', 'fail', { by: tidy(c.innerText).slice(0, 40), button: true });
      }
    }
    // 7. 나란한 버튼
    const rows = new Map(); for (const c of controls) { if (!c.matches(BUTTON) || !box(c).full || !byControl.has(c) || card(c) || clip(c).gone || style(c).position === 'absolute' || style(up(c)).position === 'absolute') continue; const p = up(c), g = p?.matches('li,[role=listitem],[role=none],[role=presentation]') ? up(p) : p; rows.set(g, [...rows.get(g) ?? [], c]); }
    for (const l of rows.values()) {
      const left = l.map(c => ({ c, r: c.getBoundingClientRect(), fs: byControl.get(c) })).sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left);
      while (left.length) {
        const a = left.shift(), row = [a]; for (let i = 0; i < left.length;) { const b = left[i], o = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (o > Math.min(a.r.height, b.r.height) * .5 && (b.r.left >= a.r.right - 1 || a.r.left >= b.r.right - 1)) row.push(...left.splice(i, 1)); else i++; }
        if (row.length < 2) continue; const n = row.map(b => Math.max(...b.fs.map(f => f.lines.length))), soft = row.some(b => b.fs.some(f => f.soft)), h = row.map(b => b.r.height), u = row.map(b => b.fs.reduce((t, f) => t + f.units, 0)); if (Math.max(...u) > 32) continue;
        const f = row[h.indexOf(Math.max(...h))].fs.find(f => f.soft) ?? row.find(b => b.fs.some(f => f.soft))?.fs.find(f => f.soft) ?? row[h.indexOf(Math.max(...h))].fs[0], names = row.map(b => tidy(b.c.innerText).slice(0, 24));
        if (soft && new Set(n).size > 1) add(f, f.e, 'row', 'fail', { say: 'lines', n, names });
        else if (Math.max(...h) - Math.min(...h) > 2.5) { const same = new Set(row.map(b => b.c.tagName + (b.c.classList[0] ?? ''))).size === 1; add(f, f.e, 'row', same ? 'fail' : 'warn', { say: 'height', n: h.map(Math.round), names }); }
      }
    }
    // 입력 칸 안내 글
    for (const i of inputs) {
      if (!i.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || i.value || !i.placeholder || i.offsetWidth < 20 || clip(i).gone) continue; const s = style(i); pen.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      const w = pen.measureText(i.placeholder).width + (parseFloat(s.letterSpacing) || 0) * i.placeholder.length, room = i.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); if (i.tagName === 'INPUT' && w > room + 1) add({ text: i.placeholder, kind: 'input', lines: [{ text: i.placeholder, ink: null }] }, i, 'hint', 'warn', { px: Math.round(w - room) });
    }
    // 6. 가로로 넘친 화면
    const d = document.scrollingElement; if (d.scrollWidth > d.clientWidth + 1 && !/hidden|clip/.test(getComputedStyle(document.documentElement).overflowX + (getComputedStyle(document.body).overflowX))) {
      let far = null; for (const e of walk(document.body)) { const r = e.getBoundingClientRect(); if (r.width && r.right > vw + 1 && !clip(e).hidden.some(h => h.x) && !clip(e).scroll?.x && (!far || r.right >= far.r.right)) far = { e, r }; }
      if (far) add({ text: tidy(far.e.innerText ?? '').slice(0, 60) || path(far.e), kind: 'page', lines: [] }, far.e, 'wide', 'fail', { px: d.scrollWidth - d.clientWidth });
    }
    if (opt.end) end(kept, add, hit);
    return { flows: kept.length, vw, found: [...found.values()].map(g => ({ ...g, level: g.problems.some(p => p.level === 'fail') ? 'fail' : 'warn' })) };
  }
  function keepScroll(e) { const l = []; for (let x = up(e); x; x = up(x)) l.push([x, x.scrollLeft, x.scrollTop]); return () => l.forEach(([x, a, b]) => { if (x.scrollLeft !== a) x.scrollLeft = a; if (x.scrollTop !== b) x.scrollTo({ top: b, behavior: 'instant' }); }); }
  const tall = e => { for (let x = e; x && x !== document.body; x = up(x)) if (/absolute|fixed|sticky/.test(style(x).position) && x.getBoundingClientRect().height > innerHeight * .4) return true; return e.getBoundingClientRect().height > innerHeight * .4; };
  function end(kept, add, hit) {
    const by = new Map(); for (const f of kept) { const c = inside(f.ps[0].e); if (c.layer) continue; const s = c.scroll?.y ? c.scroll.el : document.scrollingElement; by.set(s, [...by.get(s) ?? [], f]); }
    for (const [s, l] of by) {
      if (s.scrollHeight <= s.clientHeight + 4 || s.clientWidth < innerWidth * .3) continue; const was = s.scrollTop; s.scrollTo({ top: s.scrollHeight, behavior: 'instant' });
      for (const f of l.slice(-6)) { const p = f.ps.at(-1), r = p.e.getBoundingClientRect(), q = rectsOf(f).at(-1); if (!q) continue; const x = (q.left + q.right) / 2, y = (q.top + q.bottom) / 2; if (x < 0 || y < innerHeight / 2 || x > innerWidth || y > innerHeight || !r.width) continue; const h = hit(x, y); if (!h || h === document.documentElement || h === document.body || holds(h, p.e) || holds(p.e, h) || (f.control && holds(f.control, h))) continue;
        let cover = h; while (cover && !solidBack(cover) && !holds(cover, p.e)) cover = up(cover); if (!cover || holds(cover, p.e) || tall(cover) || cover.getBoundingClientRect().bottom < Math.min(innerHeight, s === document.scrollingElement ? innerHeight : s.getBoundingClientRect().bottom) - 60) continue;
        add(f, f.e, 'over', 'fail', { by: tidy(cover.innerText ?? '').slice(0, 40), end: true }); }
      s.scrollTo({ top: was, behavior: 'instant' });
    }
  }
  const rectsOf = f => { if (!f.ps?.length) return []; const l = []; for (const p of f.ps) { if (!p.e.isConnected) continue; range.selectNodeContents(p.e); l.push(...range.getClientRects()); } return l.filter(r => r.width > 1 && r.height > 1).map(rect); };

  // ---- 그림 찍기: 가운데로 옮기고, 버튼이나 글의 자리를 준다
  let back = null;
  function show(ref, end, loose) {
    const { el, f } = refs[ref]; if (!el.isConnected) return null; back = keepScroll(el);
    if (f.at) { const [s, y] = f.at, was = s.scrollTop, m = f.mark; back = () => s.scrollTo({ top: was, behavior: 'instant' }); s.scrollTo({ top: y, behavior: 'instant' }); return { mark: m, wide: { ...m, left: 0, right: innerWidth, top: m.top - 60 }, vw: document.documentElement.clientWidth, vh: innerHeight }; }
    if (end) { const s = inside(f.ps[0].e).scroll?.el ?? document.scrollingElement; s.scrollTo({ top: s.scrollHeight, behavior: 'instant' }); } else el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const own = rect(el.getBoundingClientRect()), l = rectsOf(f), t = l.length ? join(l) : own, big = own.bottom - own.top > 150, r = !f.ps?.length || (!loose && !big) ? own : big ? t : join([own, t]), row = f.control ? up(el) : null; let wide = r;
    if (row && box(el).full) { const q = row.getBoundingClientRect(); if (q.height < 170) wide = join([r, rect(q)]); }
    if (f.photo) wide = join([r, rect(f.photo.getBoundingClientRect())]); // 이름표가 어느 사진에서 나갔는지 보이게
    return { mark: r, wide, vw: document.documentElement.clientWidth, vh: innerHeight };
  }
  const hide = () => { back?.(); back = null; };

  // ---- 누르기
  const name = e => { const l = e.matches('input') ? e.labels?.[0] : null; return tidy(e.getAttribute('aria-label') || (l ?? e).innerText || e.value || e.title || '').slice(0, 60); };
  const spot = e => { const out = []; for (let x = e; x && x !== document.body; x = up(x)) { if (x.id) { out.unshift('#' + x.id); break; } const p = x.parentNode, k = p?.children ? [...p.children].indexOf(x) : 0; out.unshift(`${x.tagName}:${k}`); } return out.join('>'); };
  let targets = [];
  function pressable(skip = []) {
    targets = [];    styles = new Map(); boxes = new Map(); clips = new Map(); const out = [], q = skip.filter(Boolean).join(',');
    for (const e of walk(document.body)) {
      if (!e.matches(PRESS) || e.disabled || e.getAttribute('aria-disabled') === 'true' || (e.tagName === 'SUMMARY' && e.parentElement.open) || (q && near(e, q))) continue;
      const v = e.matches('input') ? e.labels?.[0] ?? e : e; if (!v.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || (clip(v).gone && v === e)) continue;
      const n = name(e); const submit = e.matches('[type=submit]') || (e.tagName === 'BUTTON' && e.type === 'submit' && !!e.form), quiet = e.matches('summary,[role=tab],[role=radio],[role=option],input[type=radio],a') || (e.hasAttribute('aria-expanded') && !submit);
      const on = e.checked === true && e.type === 'radio' || e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-selected') === 'true' || (!!e.getAttribute('aria-current') && e.getAttribute('aria-current') !== 'false');
      const at = spot(e), kin = at.replace(/:\d+/g, '') + (e.className && typeof e.className === 'string' ? '.' + e.classList[0] : ''); targets.push(e);
      out.push({ i: out.length, key: `${at}|${n}`, kin, name: n, submit, quiet, on, leave: /^(닫기|취소|돌아가기|뒤로|처음으로|이전|×|✕|close|cancel|back)/i.test(n) || e.matches('[data-close]') });
    }
    return out;
  }
  // 접힌 글은 하나씩 누르지 않고 한꺼번에 편다. 하나만 펴지게 묶인 것(name)도 풀어서 다 편다
  function unfold(skip = []) { styles = new Map(); boxes = new Map(); clips = new Map(); let n = 0; const q = skip.join(','); for (const e of [...walk(document.body)]) if (e.tagName === 'DETAILS' && !e.open && !(q && near(e, q)) && e.checkVisibility()) { e.removeAttribute('name'); e.open = true; n++; } return n; }
  const press = i => { targets[i]?.click(); };
  // 빈칸에 그럴듯한 값을 넣는다. 오류 다음 화면까지 보려는 것이라 이 컴퓨터의 화면에서만 쓴다
  function fill() { let n = 0; for (const e of walk(document.body)) if (e.tagName === 'INPUT' || e.shadowRoot || e.querySelector?.(':scope > textarea')) for (const i of e.tagName === 'INPUT' ? [e] : e.querySelectorAll?.(':scope > textarea') ?? []) {
    if (i.value || i.readOnly || i.disabled || /^(radio|checkbox|hidden|file|search|submit|button|range|color)$/.test(i.type)) continue; const about = `${i.type} ${i.name} ${i.id} ${i.autocomplete} ${i.inputMode}`;
    const v = /tel|phone/.test(about) ? '010-0000-0000' : /mail/.test(about) ? 'example@example.com' : /pass/.test(about) ? 'Example-1234-word' : /date/.test(i.type) ? '2027-01-15' : /numeric|number|otp|code/.test(about) ? '123456' : '예시 글이에요';
    Object.getOwnPropertyDescriptor(i.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype, 'value').set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true, composed: true })); i.dispatchEvent(new Event('change', { bubbles: true, composed: true })); n++;
  } return n; }
  // ---- 낮은 화면(메신저 안의 브라우저처럼 아래위가 줄어든 화면)에서 한 번 더 보는 두 가지
  const picture = e => /^(IMG|CANVAS|VIDEO)$/.test(e.tagName) || /url\(/.test(style(e).backgroundImage), shown = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), says = e => tidy(e.innerText ?? '');
  async function low() {
    styles = new Map(); boxes = new Map(); clips = new Map(); refs = []; const out = [], all = [...walk(document.body)], put = (el, rule, data, f = {}) => { out.push({ ref: refs.length, text: says(el).slice(0, 60), lines: [], path: path(el), kind: 'tag', level: 'fail', problems: [{ rule, level: 'fail', ...data }] }); refs.push({ el, f }); };
    // 이름표가 사진 옆으로 튀어나옴: 겹친 사진이 여럿이면 하나에라도 들어 있으면 괜찮다. 셋에 하나도 안 걸친 것은 사진의 이름표가 아니라 곁에 놓인 버튼이다. 위로 솟은 것은 책갈피처럼 일부러 그런 것이다
    const pics = [], tags = [], cropped = e => { const q = rect(e.getBoundingClientRect()); for (const h of clip(e).hidden) { const b = h.el.getBoundingClientRect(); if (h.x) { q.left = Math.max(q.left, b.left); q.right = Math.min(q.right, b.right); } if (h.y) { q.top = Math.max(q.top, b.top); q.bottom = Math.min(q.bottom, b.bottom); } } return { ...q, width: q.right - q.left, height: q.bottom - q.top }; };
    for (const e of all) { const q = picture(e) ? cropped(e) : e.getBoundingClientRect(); if (q.width < 24 || q.height < 12 || q.right <= 0 || q.left >= innerWidth || !shown(e)) continue; if (picture(e) && q.width >= 120 && q.height >= 100) pics.push([e, q]); else if (q.height <= 64 && q.width <= innerWidth * .7 && solidBack(e) && says(e).length > 1) tags.push([e, q]); }
    for (const [e, q] of tags) {
      let least = Infinity, side, photo; for (const [p, b] of pics) { if (holds(e, p) || Math.min(q.right, b.right) - Math.max(q.left, b.left) < q.width / 3 || Math.min(q.bottom, b.bottom) - Math.max(q.top, b.top) < -2) continue; let a = up(p), n = 0; while (a && n++ < 6 && !holds(a, e)) a = up(a); if (!a || a === document.body || !holds(a, e)) continue; const l = b.left - q.left, r = q.right - b.right, px = Math.max(l, r); if (px < least) { least = px; photo = p; side = l > r ? 'left' : 'right'; } }
      if (least >= 8 && least < Infinity) put(e, 'off', { side, px: Math.round(least) }, { photo });
    }
    // 떠 있는 막대 둘레로 글이 비침: 화면 끝에 붙은 줄은 괜찮다. 굴려도 제자리에 있는 막대만 본다
    const fixed = (e, s) => { for (let x = e; x && x !== s; x = up(x)) if (/fixed|sticky|absolute/.test(style(x).position)) return true; return false; }, edge = q => q.left < 4 && innerWidth - q.right < 4;
    const screens = [document.scrollingElement, ...all.filter(e => /auto|scroll/.test(style(e).overflowY))].filter(e => e.scrollHeight > e.clientHeight + 40 && e.clientWidth >= innerWidth * .8 && e.clientHeight >= innerHeight * .5), go = (s, y) => s.scrollTo({ top: y, behavior: 'instant' });
    for (const s of screens) {
      const bars = all.filter(e => { if (holds(e, s) || style(e).pointerEvents === 'none' || !solidBack(e) || !fixed(e, s) || !(e.matches('a[href],button') || e.querySelector('a[href],button'))) return false; const q = e.getBoundingClientRect(); return q.width >= innerWidth * .6 && q.height >= 36 && q.height <= innerHeight * .4 && !(edge(q) && (parseFloat(getComputedStyle(e).bottom) || 0) < 4); }).filter((e, i, l) => !l.some(x => x !== e && holds(x, e)));
      if (!bars.length) continue; const was = s.scrollTop, words = (s === document.scrollingElement ? all : [...walk(s)]).filter(e => !bars.some(b => holds(b, e)) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())), got = new Set();
      for (let y = 0, k = 0; k < 24 && got.size < bars.length; k++, y += innerHeight * .6) {
        go(s, y); await new Promise(r => setTimeout(r, 300)); const at = s.scrollTop, now = bars.map(e => [e, e.getBoundingClientRect()]).filter(([e, q]) => !got.has(e) && q.top > innerHeight * .5 && q.top < innerHeight - 30 && holds(e, hit((q.left + q.right) / 2, (q.top + q.bottom) / 2)));
        go(s, at > 12 ? at - 12 : at + 12); const still = now.filter(([e, q]) => Math.abs(e.getBoundingClientRect().top - q.top) < 2); go(s, at);
        for (const [e, q] of still) for (const t of words) {
          const b = t.getBoundingClientRect(); if (b.bottom < q.top || b.top > innerHeight || style(t).position === 'fixed') continue; range.selectNodeContents(t);
          const l = [...range.getClientRects()].find(l => { const under = l.bottom > q.bottom + 4 && l.top < innerHeight - 4, x = under ? (l.left + l.right) / 2 : l.left < q.left - 8 ? (l.left + q.left) / 2 : l.right > q.right + 8 ? (l.right + q.right) / 2 : null; if (x === null || (!under && (l.bottom < q.top + 4 || l.top > q.bottom - 4))) return false; const h = hit(x, under ? Math.min(innerHeight - 2, Math.max(q.bottom + 2, (l.top + l.bottom) / 2)) : (l.top + l.bottom) / 2); return h && holds(t, h); });
          if (l) { got.add(e); put(e, 'float', { by: tidy(t.textContent).slice(0, 40) }, { at: [s, at], mark: rect(q) }); break; }
        }
        if (at + s.clientHeight >= s.scrollHeight - 2) break;
      }
      go(s, was);
    }
    return out;
  }
  // 화면이 멈출 때까지: 움직임을 끝으로 보내고, 바뀌는 것이 잠잠하고, 글꼴이 다 올 때까지
  async function settle(max = 1500, quiet = 70) {
    const t0 = performance.now(), frame = () => new Promise(r => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); r(); }); }); let last = t0; const o = new MutationObserver(() => { last = performance.now(); }); o.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    do { await frame(); for (const a of document.getAnimations()) { const e = a.effect?.getComputedTiming?.().endTime; if (Number.isFinite(e) && a.playState !== 'finished') try { a.finish(); } catch { /* 끝이 없는 움직임 */ } } if (document.fonts.status === 'loading') { last = performance.now(); await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 4000))]); } } while (performance.now() - last < quiet && performance.now() - t0 < max);
    o.disconnect(); return [...document.fonts].filter(f => f.status === 'error').map(f => f.family.replace(/["']/g, ''));
  }
  // 끝까지 한 번 내려 본다. 보일 때 받거나 자리를 잡는 것이 그제야 제자리를 찾는다
  async function tour() {
    const l = [document.scrollingElement]; styles = new Map(); boxes = new Map(); clips = new Map(); for (const e of walk(document.body)) if (e.scrollHeight > e.clientHeight + 40 && e.clientWidth > innerWidth * .5 && e.clientHeight > innerHeight * .3 && /auto|scroll/.test(style(e).overflowY)) l.push(e);
    for (const e of l) { const was = e.scrollTop, step = Math.max(e.clientHeight * .8, e.scrollHeight / 40); for (let y = 0; y < e.scrollHeight; y += step) { e.scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => { const t = setTimeout(r, 80); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); }); } e.scrollTo({ top: was, behavior: 'instant' }); }
  }
  globalThis.__textcheck = { tour, measure, low, element: r => refs[r].el, show, hide, pressable, unfold, press, fill, settle };
})();
