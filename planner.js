(() => {
'use strict';
const rawApi = window.api;
let noteT = null;
const flashSaved = () => { const n = document.getElementById('saveNote'); if (!n) return; n.classList.add('show'); clearTimeout(noteT); noteT = setTimeout(() => n.classList.remove('show'), 1700); };
const api = Object.assign({}, rawApi);              // 설정을 바꾸는 호출이 끝나면 "저장됨 ✓"을 잠깐 보여줌
for (const k of ['setNag', 'setBubble', 'setLines', 'setSize', 'setRest', 'setHeart', 'pickImage', 'clearImage']) {
  const f = rawApi[k]; api[k] = (...a) => { const r = f(...a); Promise.resolve(r).then(flashSaved); return r; };
}
window.addEventListener('error', (e) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;background:#fee;color:#900;padding:8px;font:12px monospace;z-index:99'; d.textContent = '오류: ' + e.message; document.body.append(d); });
const WD = ['월', '화', '수', '목', '금', '토', '일'];
const EN = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const SWATCHES = ['#7aa7e8', '#f08fa8', '#7cc8a0', '#f2c46d', '#b79be8', '#f4a37a', '#6fc7d1', '#a8a8a8'];

let data = { categories: [], tasks: [], notes: {} };
let settings = { images: {}, size: 120 };
let layout = 'cols';
let view = 'week', anchor = new Date(), filterCat = null;
let lastCat = null, focusDay = null, justStamped = null, justChecked = null, justAdded = null, editingCat = null, pickColor = SWATCHES[0];

// ---------- 유틸 ----------
const pad = (n) => String(n).padStart(2, '0');
const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const mondayOf = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const uid = () => Math.random().toString(36).slice(2, 9);
const $ = (id) => document.getElementById(id);
const catOf = (id) => data.categories.find((c) => c.id === id) || { id: null, name: '기타', color: '#a8a8a8' };

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(c)); }
  return e;
}
function save() { api.save(data); }

// ---------- 통계 ----------
const tasksOn = (k) => data.tasks.filter((t) => t.date === k).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0));   // 끝낸 할 일은 아래로 (나머지는 원래 순서 유지)
const isComplete = (k) => { const t = tasksOn(k); return t.length > 0 && t.every((x) => x.done); };
function range() {
  if (view === 'week') { const s = mondayOf(anchor); return [s, addDays(s, 6)]; }
  return [new Date(anchor.getFullYear(), anchor.getMonth(), 1), new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)];
}
function tasksInRange() {
  const [a, b] = range(), ka = key(a), kb = key(b);
  return data.tasks.filter((t) => t.date >= ka && t.date <= kb);
}
function streak() {
  let d = new Date(); if (!isComplete(key(d))) d = addDays(d, -1);
  let n = 0; while (isComplete(key(d))) { n++; d = addDays(d, -1); }
  return n;
}
function renderStats() {
  const [a, b] = range();
  const lab = $('rangeLabel'), yr = a.getFullYear() !== new Date().getFullYear() ? a.getFullYear() + ' ' : '';   // 올해면 연도 생략
  lab.textContent = '';
  lab.append(`${yr}${a.getMonth() + 1}월`);
  if (view === 'week') lab.append(h('small', null, `${a.getMonth() + 1}.${a.getDate()} – ${b.getMonth() + 1}.${b.getDate()}`));
  const ts = tasksInRange(), done = ts.filter((t) => t.done).length;
  const pct = ts.length ? Math.round((done / ts.length) * 100) : 0;
  $('barFill').style.width = pct + '%';
  $('statText').textContent = ts.length ? `${done}/${ts.length} 완료 · ${pct}%` : '아직 할 일이 없어요';
  const s = streak();
  $('streak').textContent = s ? `${s}일 연속 올클` : '오늘 첫 올클을 노려봐요';
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
}

// ---------- 사이드바 ----------
function renderCats() {
  const ts = tasksInRange(), ul = $('cats'); ul.textContent = '';
  ul.append(h('li', { class: 'allcat' + (filterCat === null ? ' on' : ''), onclick: () => { filterCat = null; render(); } },      // 기본: 전체 보기
    h('span', { class: 'dot all' }), h('span', { class: 'nm' }, '전체'), h('span', { class: 'cnt' }, `${ts.filter((t) => t.done).length}/${ts.length}`)));
  for (const c of data.categories) {
    const mine = ts.filter((t) => t.cat === c.id);
    ul.append(h('li', { class: filterCat === c.id ? 'on' : '', onclick: () => { filterCat = filterCat === c.id ? null : c.id; render(); } },
      h('span', { class: 'dot', style: `background:${c.color}` }),
      h('span', { class: 'nm' }, c.name),
      h('span', { class: 'cnt' }, `${mine.filter((t) => t.done).length}/${mine.length}`),
      h('button', { class: 'catedit', title: '편집', onclick: (e) => { e.stopPropagation(); openCatDialog(c); } }, '✎')));
  }
}
const PH = { normal: '○', blink: '–', happy: '^', shock: '!', angry: '✕', pet: '♡', rest: 'z' };      // 이미지를 올리기 전 임시 이미지(상태별로 다르게)
const PHL = { normal: '기본', blink: '깜빡', happy: '기쁨', shock: '놀람', angry: '화남', pet: '쓰담', rest: '휴식' };
function fxSlot(slot, label, again) {            // 효과를 글자 대신 이미지로 쓰고 싶을 때
  const img = settings.images[slot];
  return h('div', { class: 'slot' },
    h('div', { class: 'thumb' + (img ? '' : ' ph') }, img ? h('img', { src: img }) : [h('b', null, '+'), h('small', null, '이미지')]),
    h('div', { class: 'meta' }, label, h('button', { onclick: async () => { settings = await api.pickImage(slot); again(); } }, img ? '변경' : '이미지 선택')),
    img ? h('button', { class: 'x', title: '지우기', onclick: async () => { settings = await api.clearImage(slot); again(); } }, '✕') : null);
}
let fxTab = 'rest';
function renderChar() {
  const box = $('charBox'); box.textContent = '';
  // ── 1. 상태별 캐릭터 이미지 ──
  for (const [slot, label] of [['normal', '기본'], ['blink', '눈 깜빡임'], ['happy', '기쁨 (클릭할 때)'], ['shock', '놀람 (드래그 · 약한 잔소리)'],
    ['angry', '화남 (빨간 경고 · 3단계)'], ['pet', '쓰담 (쓰다듬을 때)'], ['rest', '휴식 (쉬는 시간)']]) {
    const img = settings.images[slot];
    box.append(h('div', { class: 'slot' },
      h('div', { class: 'thumb' + (img ? '' : ' ph') }, img ? h('img', { src: img }) : [h('b', null, PH[slot] || '+'), h('small', null, PHL[slot] || '')]),
      h('div', { class: 'meta' }, label, h('button', { onclick: async () => { settings = await api.pickImage(slot); renderChar(); } }, img ? '변경' : '이미지 선택')),
      img ? h('button', { class: 'x', title: '지우기', onclick: async () => { settings = await api.clearImage(slot); renderChar(); } }, '✕') : null));
  }
  // ── 2. 캐릭터 크기 (이미지 바로 아래) ──
  const val = h('span', null, settings.size + 'px');
  box.append(h('div', { class: 'sizeRow sizeMain' }, '캐릭터 크기',
    h('input', { type: 'range', min: 60, max: 300, step: 10, value: settings.size, oninput: (e) => { val.textContent = e.target.value + 'px'; api.setSize(Number(e.target.value)); } }), val));
  box.append(h('div', { class: 'hint hl' }, h('div', null, '투명 배경 PNG · GIF 추천 (GIF는 수 MB 이하가 가벼워요)'), h('div', null, '비워두면 기본 이미지가 쓰여요'), h('div', null, '화남은 놀람, 쓰담은 기쁨 이미지로 대신 나와요')));
  if (Object.keys(settings.images).some((k) => !k.startsWith('fx'))) box.append(h('button', { class: 'ghost', onclick: async () => { settings = await api.clearImage('all'); renderChar(); } }, '기본 캐릭터로 되돌리기'));

  // ── 3. 효과 (왼쪽 버튼으로 휴식 / 화남 전환) ──
  const R = Object.assign({ on: true, mode: 'text', text: 'z', size: 22, x: 62, y: -8, color: '#9a9a9a' }, settings.rest || {});
  const B = Object.assign({ an: true, anMode: 'text', anText: '💢', anColor: '#e5483b', as: 34, ax: 26, ay: -4 }, settings.bubble || {});
  const Hh = Object.assign({ on: true, mode: 'text', text: '♥', size: 18, x: 0, y: 0, color: '#111111' }, settings.heart || {});
  const upH = (q) => { settings.heart = Object.assign({}, settings.heart, q); api.setHeart(q); };
  const upR = (q) => { settings.rest = Object.assign({}, settings.rest, q); api.setRest(q); };
  const upB = (q) => { settings.bubble = Object.assign({}, settings.bubble, q); api.setBubble(q); };
  const sl = (label, get, set, key, min, max, unit) => { const v = h('span', null, get[key] + unit);
    return h('div', { class: 'sizeRow' }, label, h('input', { type: 'range', min, max, step: 1, value: get[key], oninput: (e) => { v.textContent = e.target.value + unit; set({ [key]: Number(e.target.value) }); redo2(); } }), v); };
  const tabBtn = (id, label) => h('button', { type: 'button', class: fxTab === id ? 'on' : '', onclick: () => { fxTab = id; renderChar(); } }, label);
  const toggle = (on, fn) => h('button', { type: 'button', class: 'tgl' + (on ? ' on' : ''), role: 'switch', 'aria-checked': on, title: on ? '켜짐' : '꺼짐', onclick: () => fn(!on) }, h('i'));
  const modeSeg = (mode, fn) => seg([['text', '글자'], ['img', '이미지']], mode === 'img' ? 'img' : 'text', fn);
  // 미리보기 무대: 임시 캐릭터 + 효과 (슬라이더·글자·색 바꾸면 바로 반영)
  const stage = (kind, cfg) => {
    const isR = kind === 'rest', img = settings.images[isR ? 'fxrest' : 'fxanger'];
    const size = isR ? cfg.size : cfg.as, x = isR ? cfg.x : cfg.ax, y = isR ? cfg.y : cfg.ay;
    const fx = h('span', { class: 'fxItem ' + (isR ? 'z' : 'a'), style: `left:${x}%;top:${y}%;font-size:${size * 0.8}px;width:${size}px;height:${size}px;line-height:${size}px;` + (isR ? `color:${cfg.color}` : '') });
    if ((isR ? cfg.mode : cfg.anMode) === 'img' && img) fx.append(h('img', { src: img }));
    else fx.textContent = (isR ? cfg.text : cfg.anText) || '';
    return h('div', { class: 'fxStage' }, h('div', { class: 'fxChar' }, h('b', null, isR ? 'z' : '!'), fx), h('small', null, '미리보기'));
  };
  const redo = () => renderChar();
  const redo2 = () => { const o = box.querySelector('.fxStage'); if (o) o.replaceWith(stage(fxTab === 'rest' ? 'rest' : 'anger', fxTab === 'rest' ? R2() : B2())); };
  const R2 = () => Object.assign({}, R, settings.rest), B2 = () => Object.assign({}, B, settings.bubble);
  let pane;
  if (fxTab === 'rest') {
    pane = [
      h('div', { class: 'fxHead' }, R.on ? modeSeg(R.mode, (v) => { upR({ mode: v }); redo(); }) : h('span'), toggle(R.on, (v) => { upR({ on: v }); redo(); })),
      ...(R.on ? [
        R.mode === 'img' ? fxSlot('fxrest', '떠오르는 이미지', redo)
          : h('div', { class: 'row2' }, h('input', { class: 'grow', value: R.text, maxlength: 8, placeholder: 'z, Zzz, 💤', oninput: (e) => { upR({ text: e.target.value }); redo2(); } }),
              h('input', { type: 'color', title: '색', value: R.color, oninput: (e) => { upR({ color: e.target.value }); redo2(); } })),
        sl('크기', R, upR, 'size', 10, 48, 'px'), sl('가로', R, upR, 'x', 0, 120, '%'), sl('세로', R, upR, 'y', -60, 60, '%'),
        h('button', { type: 'button', class: 'ghost', onclick: () => api.testRest && api.testRest() }, '미리보기 (캐릭터에 바로 나와요)')] : [])];
  } else if (fxTab === 'heart') {
    pane = [
      h('div', { class: 'fxHead' }, Hh.on ? modeSeg(Hh.mode, (v) => { upH({ mode: v }); redo(); }) : h('span'), toggle(Hh.on, (v) => { upH({ on: v }); redo(); })),
      ...(Hh.on ? [
        Hh.mode === 'img' ? fxSlot('fxheart', '올라오는 이미지', redo)
          : h('div', { class: 'row2' }, h('input', { class: 'grow', value: Hh.text, maxlength: 8, placeholder: '♥, ✿, ★', oninput: (e) => upH({ text: e.target.value }) }),
              h('input', { type: 'color', title: '색', value: Hh.color, oninput: (e) => upH({ color: e.target.value }) })),
        sl('크기', Hh, upH, 'size', 10, 48, 'px'), sl('가로', Hh, upH, 'x', -50, 50, '%'), sl('세로', Hh, upH, 'y', -50, 50, '%'),
        h('button', { type: 'button', class: 'ghost', onclick: () => api.testHeart && api.testHeart() }, '미리보기 (캐릭터에 바로 나와요)')] : [])];
  } else {
    pane = [
      h('div', { class: 'fxHead' }, B.an !== false ? modeSeg(B.anMode, (v) => { upB({ anMode: v }); redo(); }) : h('span'), toggle(B.an !== false, (v) => { upB({ an: v }); redo(); })),
      ...(B.an !== false ? [
        B.anMode === 'img' ? fxSlot('fxanger', '머리 위에 뜨는 이미지', redo)
          : h('div', { class: 'row2' }, h('input', { class: 'grow', value: B.anText === '💢' ? '' : B.anText, maxlength: 8, placeholder: '💢 (비워두면 기본)', oninput: (e) => { upB({ anText: e.target.value }); redo2(); } }),
              h('input', { type: 'color', title: '색 (직접 입력한 글자에만 적용)', value: B.anColor || '#e5483b', oninput: (e) => { upB({ anColor: e.target.value }); redo2(); } })),
        sl('크기', B, upB, 'as', 16, 72, 'px'), sl('가로', B, upB, 'ax', -50, 90, '%'), sl('세로', B, upB, 'ay', -60, 60, '%'),
        h('button', { type: 'button', class: 'ghost', onclick: () => api.testAngry() }, '미리보기 (캐릭터에 바로 나와요)')] : [])];
  }
  box.append(h('h3', { class: 'secT' }, '효과'), h('div', { class: 'fx' }, h('div', { class: 'fxTabs' }, tabBtn('rest', '휴식 중'), tabBtn('anger', '화났을 때'), tabBtn('heart', '쓰다듬을 때')), h('div', { class: 'fxPane' }, pane)));
}

const LINE_DEFS = [['nag1', '잔소리 1단계 (슬쩍)'], ['nag2', '잔소리 2단계 (흔들흔들)'], ['nag3', '잔소리 3단계 (화남)'], ['praise', '딴짓 끝내고 돌아왔을 때'], ['click', '클릭했을 때'], ['idle', '가끔 혼잣말'], ['pet', '쓰다듬을 때'], ['brush', '쓰다듬는데 뿌리칠 때 (화난 상태)'], ['rest', '5분 쉬는 중']];
const seg = (items, cur, fn) => h('div', { class: 'seg' }, items.map(([v, l]) => h('button', { type: 'button', class: cur === v ? 'on' : '', onclick: () => fn(v) }, l)));

function renderNag() {
  const box = $('nagBox'); box.textContent = '';
  const n = settings.nag || { enabled: true, mode: 'normal', words: '' };
  const upd = (patch) => { settings.nag = Object.assign({}, settings.nag, patch); api.setNag(patch); renderNag(); };
  box.append(
    h('div', { class: 'lbl' }, '잔소리'), seg([[true, '켜기'], [false, '끄기']], n.enabled, (v) => upd({ enabled: v })),
    h('div', { class: 'lbl' }, '강도'), seg([['soft', '살살'], ['normal', '보통'], ['hard', '빡세게']], n.mode, (v) => upd({ mode: v })),
    h('div', { class: 'lbl' }, '화면 번쩍'), seg([[0, '안 함'], [3, '3단계만'], [2, '2·3단계']], n.flash == null ? 2 : n.flash, (v) => upd({ flash: v })),
    h('div', { class: 'lbl' }, '소리'), seg([[0, '안 함'], [3, '3단계만'], [2, '2·3단계']], n.sound == null ? 3 : n.sound, (v) => upd({ sound: v })),
    h('div', { class: 'lbl' }, '화내도 계속 무시하면 끄기'), seg([[0, '안 함'], [2, '2번'], [3, '3번'], [5, '5번']], n.kill || 0, (v) => upd({ kill: v })),
    h('div', { class: 'hint' }, '브라우저는 보던 탭만 닫고(Ctrl+W), 다른 프로그램은 창을 최소화해요. 끄기 5초 전에 카운트다운이 뜨고, 캐릭터를 누르면 취소돼요.'));
  const inp = h('input', { value: n.words || '', placeholder: 'youtube, 인스타그램, ...' });
  inp.addEventListener('change', () => { settings.nag = Object.assign({}, settings.nag, { words: inp.value }); api.setNag({ words: inp.value }); });
  const allow = h('input', { value: n.allow || '', placeholder: '플레이리스트, 노래, lofi, ...' });
  allow.addEventListener('change', () => { settings.nag = Object.assign({}, settings.nag, { allow: allow.value }); api.setNag({ allow: allow.value }); });
  box.append(h('hr', { class: 'sep' }), h('label', null, '딴짓으로 볼 키워드 ', h('small', null, '(쉼표로 구분 · 켜져 있는 창 제목/프로그램 이름에 있으면 뒤에 있어도 딴짓)'), inp),
    h('label', null, '그래도 봐줄 키워드 ', h('small', null, '(음악 등 · 제목에 있으면 유튜브여도 봐줘요)'), allow),
    h('div', { class: 'hint' }, '오늘 할 일 제목이나 카테고리의 허용 키워드가 제목에 있어도 봐줘요. 오늘 남은 할 일이 없으면 잔소리하지 않아요.'));
}

function renderLines() {
  const box = $('linesBox'); box.textContent = '';
  const L = settings.lines || {};
  for (const [k, label] of LINE_DEFS) {
    const ta = h('textarea', { rows: 3 }, (L[k] || []).join('\n'));
    ta.addEventListener('change', () => {
      const arr = ta.value.split('\n').map((s) => s.trim()).filter(Boolean);
      settings.lines = Object.assign({}, settings.lines, { [k]: arr }); api.setLines({ [k]: arr });
    });
    box.append(h('label', null, label, ta));
  }
  box.append(h('div', { class: 'hint' }, '한 줄에 멘트 하나, 랜덤으로 골라 말해요. 잔소리에는 {task}(남은 할 일 중 하나) {left}(남은 개수) {app}(보던 앱) {n}(분)을 쓸 수 있어요.'),
    h('button', { type: 'button', class: 'ghost', onclick: async () => { const s = await api.setLines('reset'); settings.lines = s.lines; renderLines(); } }, '멘트 기본값으로'));
}

function bubblePattern(type, color, op, sz) {            // 말풍선 배경 패턴 → [background-image, background-size]
  const c = `color-mix(in srgb, ${color} ${op}%, transparent)`;
  switch (type) {
    case 'dots': return [`radial-gradient(${c} 1.1px, transparent 1.6px)`, `${sz}px ${sz}px`];
    case 'bigdots': return [`radial-gradient(${c} 2.2px, transparent 2.8px)`, `${Math.round(sz * 1.7)}px ${Math.round(sz * 1.7)}px`];
    case 'stripes': return [`repeating-linear-gradient(135deg, ${c} 0 1px, transparent 1px ${Math.max(4, Math.round(sz * 0.6))}px)`, 'auto'];
    case 'grid': return [`linear-gradient(${c} 1px, transparent 1px), linear-gradient(90deg, ${c} 1px, transparent 1px)`, `${sz}px ${sz}px`];
    case 'lines': return [`repeating-linear-gradient(to bottom, transparent 0 ${sz + 3}px, ${c} ${sz + 3}px ${sz + 4}px)`, 'auto'];
    case 'check': return [`conic-gradient(${c} 25%, transparent 0 50%, ${c} 0 75%, transparent 0)`, `${sz * 2}px ${sz * 2}px`];
    default: return ['none', 'auto'];
  }
}
const BURST_PV = { fit: 1.3, p: 3, arc: 34, min: 8, max: 28, len: [8, 24], pow: 1.2, valley: [0.9, 0.99], lean: 0.12 };
function burstFill(el, color) {
  // 타원에 얽매이지 않는 불규칙 별: 각진 둥근사각형 위에 길이·간격·기울기가 제각각인 뾰족이
  // 탭이 숨겨져 있으면 크기가 0이라, 글자 크기로 직접 계산
  const fs = parseFloat(el.style.fontSize) || 14, cv = burstFill.cv || (burstFill.cv = document.createElement('canvas').getContext('2d'));
  cv.font = `700 ${fs}px sans-serif`;
  const w = Math.round(cv.measureText(el.textContent || '').width + 44), h = Math.round(fs * 1.35 + 20), rx = (w / 2) * BURST_PV.fit, ry = (h / 2) * BURST_PV.fit, M = BURST_PV.len[1] + 4;
  const W = Math.ceil(2 * (rx + M)), H = Math.ceil(2 * (ry + M)), cx = W / 2, cy = H / 2, p = BURST_PV.p;
  let seed = 11 + (el.textContent || '').length * 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const rr = (a, b) => a + rnd() * (b - a);
  // 둘레를 실제 길이(arc length)로 재서 긴 변(위·아래)엔 많이, 짧은 변(좌·우)엔 적게 배치
  const N = 360, B = [], e = 2 / p; let L = 0;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * 2 * Math.PI - Math.PI / 2, c = Math.cos(t), s = Math.sin(t);
    const bx = Math.sign(c) * Math.pow(Math.abs(c), e), by = Math.sign(s) * Math.pow(Math.abs(s), e);
    const gx = Math.sign(bx) * Math.pow(Math.abs(bx), p - 1) / rx, gy = Math.sign(by) * Math.pow(Math.abs(by), p - 1) / ry, gl = Math.hypot(gx, gy) || 1;
    if (i) L += Math.hypot((bx - B[i - 1].bx) * rx, (by - B[i - 1].by) * ry * 1.8);   // 세로 변을 길게 쳐서 좌우에도 뾰족이가 2개쯤 서게
    B.push({ bx, by, nx: gx / gl, ny: gy / gl, l: L });
  }
  const pt = (sl, k, len) => {
    sl = ((sl % L) + L) % L; let lo = 0, hi = N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (B[m].l <= sl) lo = m; else hi = m; }
    const A = B[lo], C = B[hi], f = (sl - A.l) / ((C.l - A.l) || 1), q = (a, b) => a + (b - a) * f;
    const nx = q(A.nx, C.nx), ny = q(A.ny, C.ny), nl = Math.hypot(nx, ny) || 1;
    len *= 0.68 + 0.32 * Math.abs(ny / nl);   // 좌우(옆면)를 향한 뾰족이는 짧게
    P.push(`${(cx + rx * k * q(A.bx, C.bx) + (nx / nl) * len).toFixed(1)},${(cy + ry * k * q(A.by, C.by) + (ny / nl) * len).toFixed(1)}`);
  };
  const P = [], n = Math.max(BURST_PV.min, Math.min(BURST_PV.max, Math.round(L / BURST_PV.arc)));
  const wt = Array.from({ length: n }, () => rr(0.85, 1.2)), sum = wt.reduce((a, b) => a + b, 0);
  let acc = rnd() * L / n;
  for (let i = 0; i < n; i++) {
    const st = (wt[i] / sum) * L;
    pt(acc, rr(BURST_PV.valley[0], BURST_PV.valley[1]), 0);
    pt(acc + st * (0.5 + (rnd() - 0.5) * 2 * BURST_PV.lean), 1, Math.min(BURST_PV.len[0] + Math.pow(rnd(), BURST_PV.pow) * (BURST_PV.len[1] - BURST_PV.len[0]), st * 0.85));
    acc += st;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><polygon points="${P.join(' ')}" fill="${color}" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  const s = el.style, ex = (W - w) / 2, ey = (H - h) / 2;
  s.setProperty('--bb-burst', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`); s.setProperty('--bb-ex', ex + 'px'); s.setProperty('--bb-ey', ey + 'px');
}
function paintAngry() {                         // 화났을 때 말풍선 미리보기 (실제와 같은 모양)
  const a = $('bubPrevA'); if (!a) return; const b = settings.bubble || {};
  const burst = (b.angryShape || 'burst') !== 'round';
  a.className = burst ? 'burst' : '';
  const [img] = bubblePattern(b.pattern, b.bg || '#ffffff', Number(b.po) || 12, Number(b.ps) || 10);
  a.style.cssText = `font-family:'Pretendard','Malgun Gothic',sans-serif;font-weight:700;font-size:${b.size || 14}px;color:${b.bg}` +
    (burst ? ';background:none;border:0' : `;background-color:${b.color};background-image:${img};border:${b.bw}px solid ${b.color};border-radius:${b.radius}px`);
  if (burst) burstFill(a, b.color || '#111111');
}
function paintPreview() {
  const p = $('bubPrev'); if (!p) return;
  const b = settings.bubble || {};
  p.style.cssText = `background:${b.bg};color:${b.color};border:${b.bw}px solid ${b.border};border-radius:${b.radius}px;font-family:'Pretendard','Malgun Gothic',sans-serif;font-weight:500;font-size:${b.size || 14}px`;
  const [img, sz] = bubblePattern(b.pattern, b.pc || '#111111', Number(b.po) || 12, Number(b.ps) || 10);
  p.style.backgroundImage = img; p.style.backgroundSize = sz;
  paintAngry();
}
function renderBubble() {
  const box = $('bubbleBox'); box.textContent = '';
  const b = settings.bubble || {};
  const upd = (patch) => { settings.bubble = Object.assign({}, settings.bubble, patch); api.setBubble(patch); paintPreview(); };
  const color = (label, key) => h('label', null, label, h('input', { type: 'color', value: b[key], oninput: (e) => upd({ [key]: e.target.value }) }));
  const range = (label, key, min, max, step, unit) => {
    const v = h('span', null, b[key] + unit);
    return h('div', { class: 'sizeRow' }, label, h('input', { type: 'range', min, max, step, value: b[key], oninput: (e) => { v.textContent = e.target.value + unit; upd({ [key]: Number(e.target.value) }); } }), v);
  };
  const patterns = [['none', '없음'], ['dots', '도트'], ['bigdots', '큰 도트'], ['stripes', '사선'], ['grid', '격자'], ['lines', '노트'], ['check', '체크']];
  box.append(
    // ── 기본 말풍선 ──
    h('div', { class: 'colors' }, color('배경', 'bg'), color('글자', 'color'), color('테두리', 'border')),
    range('테두리 두께', 'bw', 0, 4, 0.5, 'px'), range('글자 크기', 'size', 12, 28, 1, 'px'), range('둥글기', 'radius', 0, 24, 1, 'px'),
    h('div', { class: 'lbl' }, '배경 패턴'),
    h('div', { class: 'patrow' }, patterns.map(([k, name]) => {
      const [img, sz] = bubblePattern(k, '#111111', 22, 9);
      return h('button', { type: 'button', class: 'pat' + ((b.pattern || 'none') === k ? ' on' : ''), onclick: () => { upd({ pattern: k }); renderBubble(); } },
        h('i', { style: `background-image:${img};background-size:${sz}` }), name);
    })),
    ...((b.pattern || 'none') === 'none' ? [] : [h('div', { class: 'colors' }, color('패턴 색', 'pc')), range('진하기', 'po', 4, 45, 1, '%'), range('패턴 크기', 'ps', 6, 22, 1, 'px')]),
    h('div', { class: 'bubPrevWrap' }, h('div', { id: 'bubPrev' }, '예시 멘트예요. 이런 식으로 나와요!')),
    // ── 화났을 때 ──
    h('h3', { class: 'secT' }, '화났을 때'),
    h('div', { class: 'lbl' }, '풍선 모양'), seg([['burst', '외침 (뾰족뾰족)'], ['round', '둥글게']], b.angryShape || 'burst', (v) => { upd({ angryShape: v }); renderBubble(); }),
    h('div', { class: 'bubPrevWrap angryWrap' }, h('div', { id: 'bubPrevA' }, '야!! 당장 돌아와!!')),
    );
  paintPreview();
}

// ---------- 카테고리 다이얼로그 ----------
function renderSwatches() {
  const box = $('swatches'); box.textContent = '';
  for (const c of SWATCHES) box.append(h('button', { type: 'button', class: 'sw' + (c === pickColor ? ' on' : ''), style: `background:${c}`, onclick: () => { pickColor = c; renderSwatches(); } }));
}
function openCatDialog(cat) {
  editingCat = cat || null;
  $('catTitle').textContent = cat ? '카테고리 편집' : '새 카테고리';
  $('catName').value = cat ? cat.name : '';
  $('catKeys').value = cat ? cat.keywords || '' : '';
  pickColor = cat ? cat.color : SWATCHES[data.categories.length % SWATCHES.length];
  $('catDel').style.display = cat ? '' : 'none';
  renderSwatches(); $('catDlg').showModal(); $('catName').focus();
}
$('addCat').onclick = () => openCatDialog(null);
$('catCancel').onclick = () => $('catDlg').close();
$('catForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('catName').value.trim(); if (!name) return;
  if (editingCat) Object.assign(editingCat, { name, color: pickColor, keywords: $('catKeys').value.trim() });
  else data.categories.push({ id: uid(), name, color: pickColor, keywords: $('catKeys').value.trim() });
  save(); $('catDlg').close(); render();
});
$('catDel').onclick = () => {
  if (!editingCat) return;
  data.tasks.forEach((t) => { if (t.cat === editingCat.id) t.cat = null; });
  data.categories = data.categories.filter((c) => c !== editingCat);
  if (filterCat === editingCat.id) filterCat = null;
  save(); $('catDlg').close(); render();
};

// ---------- 주간 ----------
function ringSvg(done, total) {
  const r = 11, c = 2 * Math.PI * r, p = total ? done / total : 0;
  const wrap = document.createElement('span');
  wrap.className = 'ring';
  wrap.innerHTML = `<svg width="30" height="30" viewBox="0 0 30 30"><circle cx="15" cy="15" r="${r}" fill="none" stroke="#eee" stroke-width="3"/>` +
    `<circle cx="15" cy="15" r="${r}" fill="none" stroke="#ff7fa3" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 15 15)"/>` +
    `<text x="15" y="19" text-anchor="middle" font-size="9" font-weight="700" fill="#3a2a3a">${total ? done + '/' + total : '-'}</text></svg>`;
  return wrap;
}
function startEdit(t, span) {
  const inp = h('input', { class: 'edit', value: t.title }); let fin = false;
  const finish = (ok) => { if (fin) return; fin = true; if (ok && inp.value.trim()) t.title = inp.value.trim(); save(); render(); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
  inp.addEventListener('blur', () => finish(true));
  const li = span.closest('li'); if (li) li.draggable = false;
  span.replaceWith(inp); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length);
}
function taskEl(t) {
  const c = catOf(t.cat);
  const span = h('span', { class: 'tt' }, t.title, t.pushed ? h('sup', { class: 'pushed', title: `${t.pushed}번 미룸` }, ' ↪' + t.pushed) : null);
  span.title = '클릭해서 수정'; span.addEventListener('click', () => startEdit(t, span));
  const cycleCat = () => {
    const i = data.categories.findIndex((x) => x.id === t.cat);
    t.cat = data.categories.length ? data.categories[(i + 1) % data.categories.length].id : null; save(); render();
  };
  const li = h('li', { class: 'task' + (t.done ? ' done' : '') + (justChecked === t.id ? ' pop' : '') + (justAdded === t.id ? ' new' : ''), style: `--c:${c.color}`, 'data-id': t.id },
    h('button', { class: 'check', title: '완료', onclick: (e) => toggle(t, e.currentTarget) }),
    span,
    h('div', { class: 'tctl' },                      // 우측 좁은 컨트롤 영역: 카테고리 · 미루기 · 삭제
      h('button', { class: 'cdot', title: `${c.name} (클릭하면 카테고리 변경)`, onclick: cycleCat }),
      t.done ? h('span', { class: 'gap' }) : h('button', { class: 'push', title: '내일로 미루기', onclick: (e) => { e.stopPropagation(); pushTask(t); } }, '→'),
      h('button', { class: 'del', title: '삭제', onclick: () => { data.tasks = data.tasks.filter((x) => x !== t); save(); render(); } }, '✕')));
  attachDrag(li, t);
  return li;
}
// 꾹 누른 뒤 끌어서 순서/날짜 바꾸기 (0.35초 눌러야 잡혀요. 그냥 클릭은 수정)
function attachDrag(li, t) {
  let timer = null, sx = 0, sy = 0, st = null;
  const cleanup = () => { clearTimeout(timer); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); };
  const begin = () => {
    const r = li.getBoundingClientRect(), ghost = li.cloneNode(true);
    ghost.classList.add('ghost'); ghost.style.cssText += `;position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;z-index:60;pointer-events:none;`;
    document.body.append(ghost); li.classList.add('dragging'); document.body.classList.add('dragmode');
    st = { ghost, dx: sx - r.left, dy: sy - r.top };
  };
  const place = (x, y) => {
    const hit = document.elementFromPoint(x, y), day = hit && hit.closest('.day'); if (!day) return;
    document.querySelectorAll('.day.dropping').forEach((d) => { if (d !== day) d.classList.remove('dropping'); }); day.classList.add('dropping');
    const ul = day.querySelector('.tasks'); if (!ul) return;
    const others = [...ul.querySelectorAll('li.task')].filter((o) => o !== li);
    const next = others.find((o) => { const b = o.getBoundingClientRect(); return y < b.top + b.height / 2; });
    if (next) { if (li.nextElementSibling !== next) ul.insertBefore(li, next); } else if (ul.lastElementChild !== li) ul.append(li);
  };
  const move = (e) => {
    if (!st) { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 6) { clearTimeout(timer); cleanup(); } return; }   // 누르기 전에 움직이면 드래그 아님
    st.ghost.style.left = e.clientX - st.dx + 'px'; st.ghost.style.top = e.clientY - st.dy + 'px'; place(e.clientX, e.clientY);
  };
  const finish = (ok) => {
    const s = st; cleanup(); if (!s) return; st = null;
    s.ghost.remove(); document.body.classList.remove('dragmode');
    document.querySelectorAll('.day.dropping').forEach((d) => d.classList.remove('dropping'));
    if (ok) {
      const day = li.closest('.day'), nx = li.nextElementSibling && data.tasks.find((x) => x.id === li.nextElementSibling.dataset.id);
      if (day) {
        data.tasks = data.tasks.filter((x) => x !== t); t.date = day.dataset.date;
        const at = nx ? data.tasks.indexOf(nx) : -1;
        if (at >= 0) data.tasks.splice(at, 0, t); else data.tasks.push(t);
        save();
      }
    }
    const swallow = (ev) => ev.stopPropagation(); window.addEventListener('click', swallow, true);   // 놓을 때 생기는 클릭이 '수정'으로 이어지지 않게
    setTimeout(() => window.removeEventListener('click', swallow, true), 150);
    setTimeout(render, 0);
  };
  const up = () => finish(true), cancel = () => finish(false);
  li.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button, input')) return;
    sx = e.clientX; sy = e.clientY; st = null; cleanup();
    timer = setTimeout(begin, 350);
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel);
  });
}
function pushTask(t) {                       // 다음 날로 미루기 (횟수 기록)
  const [y, m, d] = t.date.split('-').map(Number), n = new Date(y, m - 1, d + 1), p = (v) => String(v).padStart(2, '0');
  t.date = n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate());
  t.pushed = (t.pushed || 0) + 1; save(); render();
}
// 카테고리 선택 팝업 (색 점 목록, 선택된 건 배경이 진하게)
function closeCatMenu() { const m = document.getElementById('catmenu'); if (m) m.remove(); }
function openCatMenu(anchor, cur, pick) {
  closeCatMenu();
  const m = h('div', { id: 'catmenu' });
  data.categories.forEach((c) => {
    const it = h('button', { class: 'ci' + (c.id === cur ? ' on' : ''), type: 'button', title: c.name }, h('i'));
    it.firstChild.style.background = c.color;
    it.addEventListener('click', (e) => { e.stopPropagation(); pick(c.id); closeCatMenu(); });
    m.append(it);
  });
  document.body.append(m);
  const r = anchor.getBoundingClientRect(), mh = m.offsetHeight, mw = m.offsetWidth;
  let top = r.top - mh - 6; if (top < 4) top = r.bottom + 6;
  m.style.left = Math.max(4, Math.min(innerWidth - mw - 4, r.left + r.width / 2 - mw / 2)) + 'px'; m.style.top = top + 'px';
  setTimeout(() => { document.addEventListener('pointerdown', function f(e) { if (!m.contains(e.target)) { closeCatMenu(); document.removeEventListener('pointerdown', f, true); } }, true); }, 0);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCatMenu(); });
document.addEventListener('scroll', closeCatMenu, true);
function dayColumn(d) {
  const k = key(d), all = tasksOn(k), shown = filterCat ? all.filter((t) => t.cat === filterCat) : all;
  const done = all.filter((t) => t.done).length, complete = all.length > 0 && done === all.length;
  const col = h('section', { class: 'day' + (k === key(new Date()) ? ' today' : '') + (complete ? ' complete' : ''), 'data-date': k,
    ondragover: (e) => { e.preventDefault(); col.classList.add('dropping'); },
    ondragleave: () => col.classList.remove('dropping'),
    ondrop: (e) => { e.preventDefault(); const t = data.tasks.find((x) => x.id === e.dataTransfer.getData('text/plain')); if (t) { t.date = k; save(); render(); } } });
  col.append(h('div', { class: 'dayhead' }, h('span', { class: 'num' }, d.getDate()), h('span', { class: 'wd' }, (layout === 'rows' ? EN : WD)[(d.getDay() + 6) % 7]), ringSvg(done, all.length)));
  col.append(h('ul', { class: 'tasks' }, shown.map(taskEl)));
  const catBtn = h('button', { class: 'catbtn', type: 'button', title: '카테고리 선택' }, h('i'));
  const paintCat = () => { catBtn.firstChild.style.background = catOf(lastCat || (data.categories[0] && data.categories[0].id)).color; };
  paintCat();
  catBtn.addEventListener('click', (e) => { e.stopPropagation(); openCatMenu(catBtn, lastCat, (id) => { lastCat = id; paintCat(); }); });
  const inp = h('input', { placeholder: '+ 할 일 추가' });
  inp.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || !inp.value.trim()) return;
    const nt = { id: uid(), date: k, title: inp.value.trim(), cat: lastCat || (data.categories[0] && data.categories[0].id) || null, done: false };
    data.tasks.push(nt); justAdded = nt.id;
    save(); focusDay = k; render(); justAdded = null;
  });
  col.append(h('div', { class: 'add' }, inp, catBtn));
  return col;
}
// 한 칸에서 할 일 글자가 가로로 5자 이상 보이도록: 칸 폭 = 카드 여백 90px + 5글자(13.6px)
const MIN_COL = 160;
let visN = 0;
function calcN() {
  const w = $('main').clientWidth - 8, down = Math.floor(w / MIN_COL), up = Math.floor((w - 16) / MIN_COL);  // 늘릴 땐 여유를 둬서 깜빡이지 않게
  let n = visN || down;
  if (down < n) n = down; else if (up > n) n = up;
  return (visN = Math.max(1, Math.min(7, n)));
}
function applyWeekLayout(week) {
  const mk = week.dataset.mk, n = calcN();
  const ti = Math.round((new Date(key(new Date())) - new Date(mk)) / 864e5), center = ti >= 0 && ti <= 6 ? ti : 3;
  const start = Math.max(0, Math.min(7 - n, center - Math.floor((n - 1) / 2)));
  const vis = (i) => i >= start && i < start + n;
  week.style.gridTemplateColumns = [...Array(7)].map((_, i) => (vis(i) ? 'minmax(0, 1fr)' : 'minmax(0, 0fr)')).join(' ');
  [...week.children].forEach((c, i) => { c.classList.toggle('hid', !vis(i)); c.classList.toggle('lastvis', i === start + n - 1); });
}
let rsRaf = 0;
window.addEventListener('resize', () => {
  if (mini && Date.now() - miniAt > 800 && (window.innerWidth >= 600 || window.innerHeight >= 720)) { setMini(false); return; }   // 메모지를 끌어서 크게 만들면 원래 플래너로
  cancelAnimationFrame(rsRaf);
  rsRaf = requestAnimationFrame(() => { const wk = document.querySelector('.week'); if (!mini && view === 'week' && wk) applyWeekLayout(wk); });
});
function renderWeek(main) {
  const mon = mondayOf(anchor), mk = key(mon);
  const note = h('input', { placeholder: '이번 주 한 줄 목표를 적어보세요', value: (data.notes || {})[mk] || '' });
  note.addEventListener('input', () => { data.notes = data.notes || {}; data.notes[mk] = note.value; });
  note.addEventListener('change', save);
  const week = h('div', { class: 'week ' + layout });
  for (let i = 0; i < 7; i++) week.append(dayColumn(addDays(mon, i)));
  week.dataset.mk = mk; week.classList.add('noanim');          // 처음 그릴 땐 애니메이션 없이, 이후 창 크기 변화 때만 부드럽게
  applyWeekLayout(week); requestAnimationFrame(() => requestAnimationFrame(() => week.classList.remove('noanim')));
  main.append(h('div', { class: 'page' }, h('div', { class: 'weeknote' }, h('b', null, 'THIS WEEK'), note), week));
}

// ---------- 월간 ----------
function renderMonth(main) {
  const y = anchor.getFullYear(), m = anchor.getMonth(), first = new Date(y, m, 1), last = new Date(y, m + 1, 0);
  const grid = h('div', { class: 'month' }, WD.map((w) => h('div', { class: 'mh' }, w)));
  for (let d = mondayOf(first); d <= last || ((d.getDay() + 6) % 7) !== 0; d = addDays(d, 1)) {
    const k = key(d), all = tasksOn(k), shown = filterCat ? all.filter((t) => t.cat === filterCat) : all;
    const done = all.filter((t) => t.done).length, day = new Date(d);
    grid.append(h('div', { class: 'cell' + (d.getMonth() !== m ? ' out' : '') + (k === key(new Date()) ? ' today' : ''), onclick: () => { anchor = day; view = 'week'; render(); } },
      h('div', { class: 'd' }, d.getDate()),
      shown.slice(0, 3).map((t) => h('div', { class: 'chip' + (t.done ? ' done' : ''), style: `--c:${catOf(t.cat).color}` }, t.title)),
      shown.length > 3 ? h('div', { class: 'more' }, `+${shown.length - 3}개 더`) : null,
      all.length && done === all.length ? h('span', { class: 'mstamp', title: '올클!' }, '✓') : null,
      all.length ? h('div', { class: 'mtrack' + (done === all.length ? ' full' : '') }, h('i', { style: `width:${(done / all.length) * 100}%` })) : null));
  }
  main.append(h('div', { class: 'page' }, grid));
}

// ---------- 완료 효과 ----------
function burst(x, y) {
  const cv = $('fx'); const ctx = cv.getContext && cv.getContext('2d'); if (!ctx) return;
  cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#ff7fa3', '#ffd166', '#7cc8a0', '#7aa7e8', '#b79be8'];
  const ps = Array.from({ length: 70 }, () => ({ x, y, vx: (Math.random() - 0.5) * 12, vy: -Math.random() * 12 - 4, s: 5 + Math.random() * 6, r: Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)], life: 1 }));
  (function step() {
    ctx.clearRect(0, 0, cv.width, cv.height); let alive = false;
    for (const p of ps) {
      p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += 0.2; p.life -= 0.012;
      if (p.life > 0) { alive = true; ctx.save(); ctx.globalAlpha = p.life; ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    }
    if (alive) requestAnimationFrame(step); else ctx.clearRect(0, 0, cv.width, cv.height);
  })();
}
function toggle(t, btn) {
  t.done = !t.done; t.doneAt = t.done ? Date.now() : null;
  justChecked = t.done ? t.id : null;
  const rect = btn.getBoundingClientRect();
  const fresh = t.done && isComplete(t.date);
  if (fresh) justStamped = t.date;
  save(); render();
  if (fresh) burst(rect.left, rect.top);
  justChecked = null; justStamped = null;
}

// ---------- 렌더 ----------
let mini = false, pinned = true;
let miniAt = 0, busy = false;
function setMini(on) {
  if (mini === on || busy) return;                  // 전환 중 연타는 무시
  busy = true;
  document.body.classList.add('fade', 'switching'); // 내용을 살짝 흐리게 → 창이 줄어들거나 커지는 동안엔 빈 종이만 보임
  setTimeout(() => {
    visN = 0; mini = on; if (on) miniAt = Date.now();
    document.body.classList.toggle('mini', on); api.setMini(on, pinned); render();
  }, 130);
  setTimeout(miniDone, 1800);                       // 안전장치
}
function miniDone() {
  if (!busy) return;
  document.body.classList.remove('fade');
  document.body.classList.add('bloom'); setTimeout(() => document.body.classList.remove('bloom'), 520);   // 블러에서 또렷하게
  const wk = document.querySelector('.week'); if (wk && !mini) applyWeekLayout(wk);
  setTimeout(() => { busy = false; document.body.classList.remove('switching'); }, 240);
}
api.onMiniDone(miniDone);
function renderMemo() {
  const box = $('memo'), d = new Date(), k = key(d), all = tasksOn(k), done = all.filter((t) => t.done).length;
  const keep = box.querySelector('input'), had = keep && document.activeElement === keep, val = keep ? keep.value : '';
  box.textContent = '';
  box.append(
    h('div', { class: 'mhead' },
      h('div', { class: 'mdate' }, `${d.getMonth() + 1}.${d.getDate()}`, h('small', null, WD[(d.getDay() + 6) % 7])),
      h('span', { class: 'mprog' }, `${done}/${all.length}`),
      h('button', { class: 'mbtn' + (pinned ? ' on' : ''), title: pinned ? '항상 위 (켜짐)' : '항상 위 (꺼짐)', onclick: () => { pinned = !pinned; api.setPin(pinned); renderMemo(); } }, '📌'),
      ),
    h('div', { class: 'mbar' }, h('i', { style: `width:${all.length ? (done / all.length) * 100 : 0}%` })),
    h('ul', { class: 'tasks mtasks' }, all.length ? all.map(taskEl) : [h('li', { class: 'mempty' }, '오늘 할 일이 없어요')]));
  const inp = h('input', { placeholder: '+ 할 일 추가', value: val });
  inp.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || !inp.value.trim()) return;
    const nt = { id: uid(), date: k, title: inp.value.trim(), cat: lastCat || (data.categories[0] && data.categories[0].id) || null, done: false };
    data.tasks.push(nt); justAdded = nt.id; save(); inp.value = ''; renderMemo(); justAdded = null; $('memo').querySelector('input').focus();
  });
  box.append(h('div', { class: 'madd' }, inp));
  if (had) inp.focus();
}
$('wMin').onclick = () => (mini ? api.winMinimize() : setMini(true));   // 큰 창에서 – = 메모지로, 메모지에서 – = 진짜 최소화
$('wMax').onclick = () => (mini ? setMini(false) : api.winToggleMax());  // 메모지에서 □ = 원래 플래너로
$('wClose').onclick = () => api.winClose();
api.onGoMini(() => { if (!mini) setMini(true); });
api.onLeaveMini(() => { if (mini) setMini(false); });
function render() {
  if (mini) { renderMemo(); return; }
  const main = $('main'), top = main.scrollTop; main.textContent = '';
  if (view === 'week') renderWeek(main); else renderMonth(main);
  main.scrollTop = top;
  renderStats(); renderCats();
  if (focusDay) { const i = document.querySelector(`.day[data-date="${focusDay}"] .add input`); if (i) i.focus(); focusDay = null; }
}
document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => { view = b.dataset.view; render(); }));
$('prev').onclick = () => { anchor = view === 'week' ? addDays(anchor, -7) : new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1); render(); };
$('next').onclick = () => { anchor = view === 'week' ? addDays(anchor, 7) : new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1); render(); };
$('today').onclick = () => { anchor = new Date(); render(); };

let sideOff = true; // 기본: 접힘 (라벨만 보임)
try { const v = localStorage.getItem('sideOff'); if (v !== null) sideOff = v === '1'; } catch (e) { /* ignore */ }
const applySide = () => document.body.classList.toggle('side-off', sideOff);
let sctx = null;
function swoosh(open) {                         // 종이 스치는 소리: 얇고 높은 공기소리 + 빠르게 떨리는 크기(바삭한 결)
  try {
    sctx = sctx || new (window.AudioContext || window.webkitAudioContext)();
    const sr = sctx.sampleRate, dur = open ? 0.34 : 0.26, len = Math.floor(sr * dur), buf = sctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = sctx.createBufferSource(); s.buffer = buf;
    const hp = sctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4200;
    const bp = sctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
    const t = sctx.currentTime; bp.frequency.setValueAtTime(open ? 5200 : 8000, t); bp.frequency.linearRampToValueAtTime(open ? 8000 : 5200, t + dur);
    const g = sctx.createGain(), peak = open ? 0.16 : 0.11;
    for (let k = 0; k <= dur; k += 0.012) {             // 12ms마다 살짝 다른 크기 → 구겨지는 결
      const x = k / dur, env = Math.sin(Math.PI * Math.min(1, x * (open ? 1.1 : 1.3))) ;
      g.gain.setValueAtTime(Math.max(0, env) * peak * (0.35 + Math.random() * 0.65), t + k);
    }
    s.connect(hp); hp.connect(bp); bp.connect(g); g.connect(sctx.destination); s.start(t); s.stop(t + dur + 0.02);
  } catch (e) { /* 소리 실패는 무시 */ }
}
const setSide = (off) => { if (off !== sideOff) swoosh(!off); sideOff = off; try { localStorage.setItem('sideOff', off ? '1' : '0'); } catch (e) { /* ignore */ } applySide(); };
$('sideTab').onclick = () => setSide(!sideOff);
document.addEventListener('mousedown', (e) => { if (!sideOff && !e.target.closest('#side') && !e.target.closest('dialog')) setSide(true); });
applySide();
$('openSet').onclick = () => $('setDlg').showModal();
$('setClose').onclick = () => $('setDlg').close();
$('setDlg').addEventListener('mousedown', (e) => { if (e.target === $('setDlg')) $('setDlg').close(); });   // 바깥(어두운 곳) 누르면 닫기
document.querySelectorAll('#dtabs button').forEach((b) => (b.onclick = () => {
  document.querySelectorAll('#dtabs button').forEach((x) => x.classList.toggle('on', x === b));
  document.querySelectorAll('.dpane').forEach((p) => p.classList.toggle('on', p.dataset.p === b.dataset.t));
}));
api.onSettings((s) => {
  const imgChanged = JSON.stringify(settings.images) !== JSON.stringify(s.images);
  settings = Object.assign({}, s, { bubble: settings.bubble || s.bubble, lines: settings.lines || s.lines, nag: settings.nag || s.nag });
  if (imgChanged) renderChar();
});
Promise.all([api.load(), api.loadSettings()]).then(([d, s]) => {
  data = d || data; data.categories = data.categories || []; data.tasks = data.tasks || []; data.notes = data.notes || {};
  settings = s || settings; lastCat = data.categories[0] ? data.categories[0].id : null;
  render(); renderChar(); renderNag(); renderLines(); renderBubble();
});

// ===== 스크롤 힌트: 위/아래로 더 있으면 가장자리에 연한 그림자 =====
(function () {
  const SEL = '.tasks, .mtasks, main, aside';
  const upd = (el) => {
    if (!el || !el.matches || !el.matches(SEL)) return;
    el.classList.toggle('sc-top', el.scrollTop > 2);
    el.classList.toggle('sc-bot', el.scrollTop + el.clientHeight < el.scrollHeight - 2);
  };
  const all = () => document.querySelectorAll(SEL).forEach(upd);
  let q = 0; const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; all(); }); };
  document.addEventListener('scroll', (e) => upd(e.target), true);
  window.addEventListener('resize', later);
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
  later();
})();
})();
