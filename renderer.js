let burstColor = '#111111', angryShape = 'burst';
const angerEl = document.getElementById('anger'); let angerTimer = null;
const angerCfg = { on: true, x: 26, y: -4, s: 34 };                 // 빠직(💢) 위치: 캐릭터 머리 위 기준 가로 %, 세로 %(+는 아래), 크기 px
function showAnger(on, ms) {                                       // 화난 말풍선이 뜨는 동안 캐릭터 머리에 💢
  clearTimeout(angerTimer);
  angerEl.classList.remove('on');
  if (!on || !angerCfg.on) return;
  void angerEl.offsetWidth; angerEl.classList.add('on');            // 클래스를 뗐다 붙여서 톡! 애니메이션 다시 재생
  angerTimer = setTimeout(() => angerEl.classList.remove('on'), ms);
}
// 외침 풍선 (첫 번째 버전): 뾰족이 15개짜리 별 모양을 풍선 크기에 맞춰 늘려서 사용
// 외침 풍선 자동 생성: 글씨 영역을 딱 감싸는 타원 위에 일정한 길이의 뾰족이를 둘러 세움 (늘리는 게 아니라 크기에 맞춰 새로 계산)
const BURST = { fit: 1.3, p: 3, arc: 34, min: 8, max: 28, len: [8, 24], pow: 1.2, valley: [0.9, 0.99], lean: 0.12 };
function paintBurst() {
  // 타원에 얽매이지 않는 불규칙 별: 각진 둥근사각형 위에 길이·간격·기울기가 제각각인 뾰족이
  const w = bubble.offsetWidth, h = bubble.offsetHeight, rx = (w / 2) * BURST.fit, ry = (h / 2) * BURST.fit, M = BURST.len[1] + 4;
  const W = Math.ceil(2 * (rx + M)), H = Math.ceil(2 * (ry + M)), cx = W / 2, cy = H / 2, p = BURST.p;
  let seed = 11 + (bubble.textContent || '').length * 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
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
  const P = [], n = Math.max(BURST.min, Math.min(BURST.max, Math.round(L / BURST.arc)));
  const wt = Array.from({ length: n }, () => rr(0.85, 1.2)), sum = wt.reduce((a, b) => a + b, 0);
  let acc = rnd() * L / n;
  for (let i = 0; i < n; i++) {
    const st = (wt[i] / sum) * L;
    pt(acc, rr(BURST.valley[0], BURST.valley[1]), 0);
    pt(acc + st * (0.5 + (rnd() - 0.5) * 2 * BURST.lean), 1, Math.min(BURST.len[0] + Math.pow(rnd(), BURST.pow) * (BURST.len[1] - BURST.len[0]), st * 0.85));
    acc += st;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><polygon points="${P.join(' ')}" fill="${burstColor}" stroke="${burstColor}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  const s = bubble.style, ex = (W - w) / 2, ey = (H - h) / 2;
  s.setProperty('--bb-burst', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  s.setProperty('--bb-ex', ex + 'px'); s.setProperty('--bb-ey', ey + 'px'); bubble._ex = ex; bubble._ey = ey;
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
// ===== 설정 =====
let SIZE = 120;
const GRAVITY = 2200;
const WALK_SPEED = 70;

const petEl = document.getElementById('pet');
const flipEl = document.getElementById('flip');
const svgEl = document.getElementById('svg');
const skinEl = document.getElementById('skin');
const bubble = document.getElementById('bubble');
const menu = document.getElementById('menu');

const floorY = () => window.innerHeight - 2;

// 위치는 "발 밑 중앙" 기준
let x = window.innerWidth * 0.5, y = floorY(), vx = 0, vy = 0;
let rot = 0, rotV = 0;               // 기울기 (스프링)
let sx = 1, sy = 1, sxV = 0, syV = 0; // 찌그러짐 (스프링)
let facing = 1;
let peek = 0, popT = 0, popActive = false; // 화면 아래에서 올라오는 연출
let behind = null;
let shakeT = 0;                         // 창 뒤에 가려졌다 나오는 연출
let mode = 'idle';                   // idle | walk | air | drag
let modeTimer = 1.5;
let walkDir = 1;

// ===== 말풍선 / 표정 =====
let bubbleTimer = null;
function say(text, ms = 1500, angry = false) {
  if (text == null || String(text).trim() === '') return;     // 멘트가 비어 있으면 빈 말풍선을 띄우지 않아요
  bubble.classList.toggle('angry', angry);
  bubble.textContent = text;
  bubble._ey = 0; bubble._ex = 0;
  bubble.classList.toggle('burst', angry && angryShape === 'burst');
  if (angry) {
    if (angryShape === 'burst') paintBurst();
  }
  bubble.style.opacity = 1;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => (bubble.style.opacity = 0), ms);
  showAnger(angry, ms);
}
let face = 'normal', faceLock = 0;
let skins = {}, skinSrc = '';
// 말풍선은 이미지 칸이 아니라 "실제로 보이는 위쪽 끝"에서 항상 같은 간격을 두고 뜸 (이미지가 위로 길든 짧든 동일)
let skinMeta = null;                                   // {iw, ih, r0}: 이미지 크기, 첫 불투명 줄
const metaCache = {};
function measureSkin(src) {
  if (metaCache[src]) { skinMeta = metaCache[src]; return; }
  const im = new Image();
  im.onload = () => {
    try {
      const k = Math.min(1, 256 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, w, h);
      const d = cx.getImageData(0, 0, w, h).data; let r0 = 0;
      outer: for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (d[(yy * w + xx) * 4 + 3] > 20) { r0 = yy; break outer; }
      let r1 = h - 1; outer2: for (let yy = h - 1; yy >= 0; yy--) for (let xx = 0; xx < w; xx++) if (d[(yy * w + xx) * 4 + 3] > 20) { r1 = yy; break outer2; }
      const band = Math.max(2, Math.round((r1 - r0 + 1) * 0.12)); let mn = w, mx = -1;      // 바닥에 닿는 부분(맨 아래 12%)의 가로 범위 → 그림자 크기·위치
      for (let yy = Math.max(0, r1 - band + 1); yy <= r1; yy++) for (let xx = 0; xx < w; xx++) if (d[(yy * w + xx) * 4 + 3] > 20) { if (xx < mn) mn = xx; if (xx > mx) mx = xx; }
      if (mx < 0) { mn = 0; mx = w - 1; }
      metaCache[src] = { iw: im.naturalWidth, ih: im.naturalHeight, r0: (r0 / h) * im.naturalHeight, pad: ((h - 1 - r1) / h) * im.naturalHeight, cx: (mn + mx + 1) / 2 / w, bw: (mx - mn + 1) / w };
    } catch (e) { metaCache[src] = { iw: im.naturalWidth, ih: im.naturalHeight, r0: 0, pad: 0, cx: 0.5, bw: 0.6 }; }
    if (skinSrc === src) skinMeta = metaCache[src];
  };
  im.src = src;
}
const shadowEl = document.getElementById('shadow');
function updateShadow() {                              // 바닥 그림자: 이미지의 '발 닿는 곳' 모양을 따라 자리·크기가 정해지고, 뛰면 작아지며 옅어짐
  let pad, cxp, wp;
  if (skinMeta && skinEl.style.display !== 'none') {
    const sc = Math.min(SIZE / skinMeta.iw, SIZE / skinMeta.ih), dw = skinMeta.iw * sc;
    pad = skinMeta.pad * sc; cxp = (SIZE - dw) / 2 + skinMeta.cx * dw; wp = skinMeta.bw * dw;
  } else { pad = (SIZE * 8) / 120; cxp = SIZE / 2; wp = (SIZE * 70) / 120; }
  const lift = Math.max(0, floorY() - y), k = Math.min(1, lift / (SIZE * 1.2));
  const po = parseFloat(petEl.style.opacity); const vis = (isNaN(po) ? 1 : po) * Math.max(0, 1 - peek / (SIZE * 0.5));
  const w = Math.max(SIZE * 0.36, Math.min(SIZE * 1.1, wp * 1.3)) * (1 - 0.5 * k) * Math.min(1.2, sx), h = Math.max(7, w * 0.22);
  const cx = x + facing * (cxp - SIZE / 2), gy = floorY() - pad - h * 0.12 + 1;
  shadowEl.style.width = w + 'px'; shadowEl.style.height = h + 'px';
  shadowEl.style.transform = `translate(${cx - w / 2}px, ${gy - h / 2}px)`;
  shadowEl.style.opacity = (vis * (1 - 0.7 * k)).toFixed(3);
}
function topInset() {                                  // 캐릭터 칸 위에서 실제 모양 맨 위까지의 거리(px)
  if (skinMeta && skinEl.style.display !== 'none') {
    const sc = Math.min(SIZE / skinMeta.iw, SIZE / skinMeta.ih);
    return SIZE - skinMeta.ih * sc + skinMeta.r0 * sc;
  }
  return (SIZE * 22) / 120;                            // 기본 모양(임시 이미지/분홍이)은 위쪽 22/120 지점에서 시작
}
function showSkin() {
  if (!skins.normal) { skinEl.style.display = 'none'; svgEl.style.display = 'block'; return; }
  svgEl.style.display = 'none'; skinEl.style.display = 'block';
  const src = (face === 'happy' && skins.happy) || (face === 'pet' && (skins.pet || skins.happy)) || (face === 'rest' && skins.rest) ||
    (face === 'blink' && skins.blink) || (face === 'angry' && (skins.angry || skins.shock)) || (face === 'shock' && skins.shock) || skins.normal;
  if (src !== skinSrc) { skinEl.src = src; skinSrc = src; skinMeta = null; measureSkin(src); }
}
function applyBubble(b) {
  if (!b) return;
  const s = document.documentElement.style;
  s.setProperty('--bb-bg', b.bg); s.setProperty('--bb-fg', b.color); s.setProperty('--bb-bc', b.border);
  s.setProperty('--bb-bw', b.bw + 'px'); s.setProperty('--bb-r', b.radius + 'px');
  { const pn = Number(b.po) || 12, ps = Number(b.ps) || 10;           // 말풍선 패턴 (화났을 땐 색 반전)
    const [img, sz] = bubblePattern(b.pattern, b.pc || '#111111', pn, ps), [imgA] = bubblePattern(b.pattern, b.bg || '#ffffff', pn, ps);
    s.setProperty('--bb-pi', img); s.setProperty('--bb-pia', imgA); s.setProperty('--bb-psz', sz); }
  burstColor = b.color || '#111111'; angryShape = b.angryShape === 'round' ? 'round' : 'burst';
  angerCfg.on = b.an !== false; angerCfg.x = b.ax == null ? 26 : Number(b.ax); angerCfg.y = b.ay == null ? -4 : Number(b.ay); angerCfg.s = b.as == null ? 34 : Number(b.as);
  angerCfg.mode = b.anMode === 'img' ? 'img' : 'text'; angerCfg.text = b.anText || '💢'; angerCfg.color = b.anColor || '#e5483b';
  angerEl.style.fontSize = angerCfg.s + 'px'; angerEl.style.color = angerCfg.color;   // 💢 이모지는 색이 안 바뀌고, 직접 입력한 글자만 이 색이 적용돼요
  s.setProperty('--bb-fs', b.size + 'px'); s.setProperty('--bb-ff', "'Pretendard','Malgun Gothic',sans-serif");
}
function applySettings(st) {
  applyBubble(st && st.bubble);
  if (st && st.lines) {
    if (st.lines.idle && st.lines.idle.length) idleLines = st.lines.idle;
    if (st.lines.click && st.lines.click.length) boingLines = st.lines.click;
    if (st.lines.pet && st.lines.pet.length) petLines = st.lines.pet;
    if (st.lines.rest && st.lines.rest.length) restLines = st.lines.rest;
    if (st.lines.brush && st.lines.brush.length) brushLines = st.lines.brush;
  }
  if (st && st.heart) heartCfg = Object.assign({}, heartCfg, st.heart);
  if (st && st.rest) { zzzCfg = Object.assign({}, zzzCfg, st.rest); zzzSync(); }
  skins = (st && st.images) || {}; SIZE = (st && st.size) || 120; skinSrc = '';
  { const asp = angerEl.querySelector('span'), want = angerCfg.mode === 'img' ? (skins.fxanger || '') : '', key = want || ('t:' + angerCfg.text);   // 빠직 효과: 글자 또는 이미지
    if (asp.dataset.img !== key) { asp.dataset.img = key; asp.textContent = ''; if (want) { const im = new Image(); im.src = want; im.style.cssText = 'height:1em;display:block'; asp.append(im); } else asp.textContent = angerCfg.text; } }
  petEl.style.width = petEl.style.height = SIZE + 'px';
  petEl.style.transformOrigin = `${SIZE / 2}px ${SIZE}px`;
  showSkin();
}
let restUntil = 0;                                   // 5분 쉬기 동안 잠든 표정으로 가만히
const zzzEl = document.getElementById('zzz'); let zzzCfg = { on: true, text: 'z', size: 22, x: 62, y: -8, color: '#9a9a9a' }, zzzTimer = 0;
function zzzSpawn() {
  if (face !== 'rest' || !zzzCfg.on || zzzEl.children.length >= 4) return;
  const sp = document.createElement('span'); sp.style.fontSize = zzzCfg.size + 'px'; sp.style.color = zzzCfg.color;
  if (zzzCfg.mode === 'img' && skins.fxrest) { const im = new Image(); im.src = skins.fxrest; im.style.height = zzzCfg.size * 1.3 + 'px'; im.style.display = 'block'; sp.append(im); } else sp.textContent = zzzCfg.text || 'z';
  zzzEl.append(sp); setTimeout(() => sp.remove(), 2700);
}
function zzzSync() {                                   // 휴식 표정일 때만 z z z가 계속 떠오름
  clearInterval(zzzTimer); zzzTimer = 0;
  if (face === 'rest' && zzzCfg.on) { zzzSpawn(); zzzTimer = setInterval(zzzSpawn, 900); } else zzzEl.textContent = '';
}
function setFace(f, lockMs = 0) {
  if (f === 'normal' && performance.now() < restUntil) f = 'rest';
  face = f; svgEl.dataset.face = f; showSkin();
  zzzSync();
  faceLock = lockMs ? performance.now() + lockMs : 0;
  if (lockMs) setTimeout(() => { if (performance.now() >= faceLock && face === f) setFace('normal'); }, lockMs + 30);
}
setInterval(() => { // 깜빡임
  if (face !== 'normal' || performance.now() < faceLock) return;
  setFace('blink'); setTimeout(() => { if (face === 'blink') setFace('normal'); }, 120);
}, 3200);

let restLines = ['쉬는 중이야', '조금만 더 쉬자', '푹 쉬고 와~', '후아~ 좋다'];
let idleLines = ['오늘 목표 뭐였지?', '집중~ 집중~', '물 마셨어?', '나 여기 있다!', '심심해…'];
let leftTitles = [];
setInterval(() => {
  if (mode !== 'idle' && mode !== 'walk') return;
  if (performance.now() < restUntil) { say(pickOne(restLines), 2600); return; }
  if (leftTitles.length && Math.random() < 0.6) {
    say('지금 할 일: ' + leftTitles[Math.floor(Math.random() * leftTitles.length)], 3000);
  } else say(idleLines[Math.floor(Math.random() * idleLines.length)], 2200);
}, 15000);

// ===== 플래너 데이터 연동 =====
const pad2 = (n) => String(n).padStart(2, '0');
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
let prevDone = null;
function cheer(big) {
  setFace('happy', 1500);
  if (mode === 'idle' || mode === 'walk') { mode = 'air'; vy = big ? -800 : -600; vx = 0; }
  syV = -7; sxV = 5;
}
function onData(d) {
  const ts = (d.tasks || []).filter((t) => t.date === todayKey());
  const done = ts.filter((t) => t.done).length;
  const left = ts.length - done;
  leftTitles = ts.filter((t) => !t.done).map((t) => t.title);
  if (prevDone === null) {
    if (ts.length === 0) say('오늘 할 일을 정해볼까? 나를 우클릭!', 3500);
    else if (left === 0) say('오늘 할 일 다 끝냈네! 최고야', 3000);
    else say(`오늘 할 일 ${left}개 남았어!`, 3000);
  } else if (done > prevDone) {
    if (left === 0 && ts.length > 0) { say('오늘 올클!! 대박 🎉', 3500); cheer(true); }
    else { say(`하나 끝! ${left}개 남았어`, 2500); cheer(false); }
  }
  prevDone = done;
}
window.pet.onSettings(applySettings);
window.pet.loadSettings().then(applySettings);
window.pet.onData(onData);
window.pet.loadData().then(onData);

// ===== 입력 (클릭 / 드래그) =====
let dragging = false, moved = 0, grabDX = 0, grabDY = 0, tx = 0, ty = 0, startPX = 0, startPY = 0;
let overPet = false;

function updateIgnore() { window.pet.setIgnore(!(overPet || dragging || menu.style.display === 'block')); }
petEl.addEventListener('pointerenter', () => { overPet = true; updateIgnore(); });
petEl.addEventListener('pointerleave', () => { overPet = false; updateIgnore(); });
menu.addEventListener('pointerenter', () => { updateIgnore(); });
menu.addEventListener('pointerleave', hideMenu);

petEl.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  if (popActive) endPop(false);
  if (behind) { behind = null; window.pet.raiseNow(); mode = 'idle'; }
  petEl.setPointerCapture(e.pointerId);
  dragging = true; moved = 0; startPX = e.clientX; startPY = e.clientY;
  grabDX = e.clientX - x; grabDY = e.clientY - y;
  tx = x; ty = y; vx = 0; vy = 0;
  mode = 'drag'; petEl.classList.add('dragging');
  setFace('shock'); updateIgnore();
});
petEl.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  moved = Math.max(moved, Math.hypot(e.clientX - startPX, e.clientY - startPY));
  tx = e.clientX - grabDX; ty = e.clientY - grabDY;
});
petEl.addEventListener('pointerup', (e) => {
  if (!dragging) return;
  dragging = false; petEl.classList.remove('dragging');
  petEl.releasePointerCapture(e.pointerId);
  if (moved < 6) { // 클릭 → 또잉!
    if (killCancelLocal()) window.pet.killCancel();
    boing();
    mode = 'air'; vy = -650; vx = 0;
  } else {        // 놓으면 떨어짐
    vx = Math.max(-900, Math.min(900, vx));
    vy = Math.max(-900, Math.min(900, vy));
    mode = 'air';
    setFace('normal');
  }
  updateIgnore();
});
let menuTimer = null;
function hideMenu() {
  menu.style.display = 'none'; clearTimeout(menuTimer);
  if (mode === 'idle') modeTimer = 1;
  updateIgnore();
}
petEl.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (mode === 'idle' || mode === 'walk') { mode = 'idle'; modeTimer = 999; } // 메뉴 열린 동안 멈춤
  menu.style.visibility = 'hidden'; menu.style.display = 'block';
  const mw = menu.offsetWidth, mh = menu.offsetHeight, half = SIZE / 2;
  // 기본: 캐릭터의 대각선 오른쪽 위 (메뉴 왼쪽 아래 모서리가 캐릭터 오른쪽 위 모서리 근처)
  let left = x + half - 8, top = y - SIZE - mh + 24;
  if (left + mw > innerWidth - 8) left = x - half - mw + 8;   // 오른쪽 공간 부족 → 왼쪽 위
  if (top < 8) top = y - 24;                                  // 위 공간 부족 → 아래쪽
  left = Math.max(8, Math.min(innerWidth - mw - 8, left));
  top = Math.max(8, Math.min(innerHeight - mh - 8, top));
  menu.style.left = left + 'px'; menu.style.top = top + 'px';
  menu.style.visibility = 'visible'; updateIgnore();
  clearTimeout(menuTimer); menuTimer = setTimeout(() => { if (!menu.matches(':hover') && !overPet) hideMenu(); }, 4000);
});
document.getElementById('plannerBtn').addEventListener('click', () => {
  hideMenu(); window.pet.openPlanner();
});
document.getElementById('quitBtn').addEventListener('click', () => window.pet.quit());

// ===== 뒤에서 빼꼼 → 앞으로 짠! =====
function beginPop() {
  if (dragging) return;
  popActive = true; popT = 0; mode = 'pop';
  vx = 0; vy = 0; y = floorY(); sx = 1; sy = 1; rot = 0;
  setFace('normal'); bubble.style.opacity = 0;
}
function runPop(dt) {
  popT += dt * 1000;
  const T1 = 550, T2 = 1250;
  if (popT < T1) {                       // 아래(뒤)에서 천천히 올라옴
    const k = 1 - Math.pow(1 - popT / T1, 3);
    peek = SIZE * (1.05 - 0.45 * k);
  } else if (popT < T2) {                // 빼꼼 상태로 두리번
    peek = SIZE * 0.6 + Math.sin(popT / 70) * 3;
  } else { endPop(true); return; }
}
function endPop(jump) {
  popActive = false; peek = 0;
  petEl.style.opacity = ''; petEl.style.filter = '';
  if (jump) {
    mode = 'air'; vy = -760; vx = 0; syV = -7; sxV = 5;
    setFace('happy', 1200); say('짠!', 1200);
  } else { mode = 'idle'; modeTimer = 1; }
}
window.pet.onPopFront(beginPop);

// ===== 다른 창에 가려짐 → 창 가장자리에서 빼꼼 → 앞으로 짠! =====
function beginBehind(rc) {
  if (dragging) { window.pet.raiseNow(); return; }
  if (popActive) endPop(false);
  const S = SIZE;
  const canL = rc.l - 0.35 * S >= 0, canR = rc.r + 0.35 * S <= innerWidth;
  const preferL = x - rc.l < rc.r - x;
  const side = preferL ? (canL ? 'L' : canR ? 'R' : null) : (canR ? 'R' : canL ? 'L' : null);
  const tx = side === 'L' ? rc.l - 0.35 * S + S / 2 : side === 'R' ? rc.r + 0.35 * S - S / 2 : x;
  behind = { t: 0, x0: x, tx, side };
  mode = 'hide'; vx = 0; vy = 0; y = floorY(); sx = 1; sy = 1; rot = 0;
  setFace('normal'); bubble.style.opacity = 0;
}
function runBehind(dt) {
  const b = behind; b.t += dt * 1000;
  const T1 = 900, T2 = 2000;
  if (b.t < T1) {                       // 창 밑으로 숨어서 가장자리 쪽으로 이동
    const k = b.t / T1, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    x = b.x0 + (b.tx - b.x0) * e;
  } else if (b.t < T2) {                // 가장자리에서 빼꼼
    x = b.tx + Math.sin(b.t / 90) * 2;
  } else finishBehind();
}
function finishBehind() {
  const side = behind.side; behind = null;
  window.pet.raiseNow();                // 맨 앞으로 올림
  if (!side) { beginPop(); return; }    // 창이 화면을 다 덮었으면 아래에서 올라오는 연출로
  mode = 'air'; vy = -760; vx = side === 'L' ? -60 : 60; syV = -7; sxV = 5;
  setFace('happy', 1200); say('짠!', 1200);
}
window.pet.onGoBehind(beginBehind);

// ===== 잔소리 =====
function flashScreen(level) {
  const f = document.getElementById('flash'); f.className = ''; void f.offsetWidth;
  f.className = level >= 3 ? 'go' : 'go2';
}
let actx = null;
function beep(level) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = actx.currentTime, vol = 0.18;
    const note = (f, st, dur, type) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = f; o.connect(g); g.connect(actx.destination);
      g.gain.setValueAtTime(0.0001, t0 + st); g.gain.exponentialRampToValueAtTime(vol, t0 + st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + st + dur); o.start(t0 + st); o.stop(t0 + st + dur + 0.05);
    };
    if (level >= 3) { note(220, 0, 0.22, 'sawtooth'); note(196, 0.25, 0.22, 'sawtooth'); note(165, 0.5, 0.4, 'sawtooth'); }
    else { note(784, 0, 0.14, 'sine'); note(587, 0.16, 0.22, 'sine'); }
  } catch (e) { /* 소리 실패는 무시 */ }
}
function onNag(n) {
  if (n.heart) { setFace('pet', 1800); for (let i = 0; i < 6; i++) setTimeout(heartUp, i * 260); return; }   // 설정의 '미리보기'
  if (n.level >= 1 && !n.test) scoldUntil = performance.now() + (n.level >= 3 ? 20000 : 8000);   // 잔소리 중엔 쓰다듬어도 안 풀림
  if (n.level >= 1 && !dragging) { if (n.flash) flashScreen(n.level); if (n.sound) beep(n.level); }
  if (n.restEnd) { restUntil = 0; setFace('normal'); say(n.text, 3500); return; }   // 쉬는 시간 끝
  if (n.rest) { restUntil = performance.now() + n.rest; if (mode === 'walk') mode = 'idle'; modeTimer = Math.max(modeTimer, 3); setFace('rest'); say(n.text, 3500); return; }   // 5분 쉬기 시작: 그 시간 동안 잠든 표정 + 제자리
  if (n.level === -1) { setFace('happy', 1500); say(n.text, 3000); return; }   // 쉬는 시간 안내
  if (dragging || popActive || behind) return;
  if (n.level === 0) { say(n.text, 3000); cheer(false); return; }               // 복귀 칭찬
  if (n.level === 1) { setFace('shock', 1200); say(n.text, 3500); return; }      // 1단계: 슬쩍
  if (n.level === 2 && !n.flash) { shakeT = 0.7; setFace('shock', 1500); say(n.text, 4500); return; } // 2단계: 흔들
  if (n.level === 2) { shakeT = 0.9; setFace('angry', 4000); say(n.text, 5000, true); return; }   // 빨간 경고가 뜨는 단계부터 화난 모습(풍선/표정)
  shakeT = 1.0; setFace('angry', 4500); say(n.text, 5500, true);                // 3단계: 화남
  const hop = () => { if (mode === 'idle' || mode === 'walk') { mode = 'air'; vy = -520; vx = 0; syV = -5; } };
  hop(); setTimeout(hop, 600); setTimeout(hop, 1200);
}
window.pet.onNag(onNag);

// ===== 끄기 카운트다운 (캐릭터를 누르면 취소) =====
let killIv = null;
function killCancelLocal() { if (!killIv) return false; clearInterval(killIv); killIv = null; return true; }
function onKillWarn(k) {
  scoldUntil = performance.now() + 12000;
  killCancelLocal(); let n = k.secs;
  const tick = () => {
    shakeT = 0.5; setFace('angry', 1500); say(`${n}초 뒤에 꺼버린다!! (나를 누르면 봐줄게)`, 1300, true);
    if (--n < 0) { clearInterval(killIv); killIv = null; }
  };
  tick(); killIv = setInterval(tick, 1000);
}
window.pet.onKillWarn(onKillWarn);
document.getElementById('breakBtn').addEventListener('click', () => { hideMenu(); window.pet.nagBreak(); });
setInterval(() => window.pet.reportRect({ x: x - SIZE / 2, y: y - SIZE, w: SIZE, h: SIZE }), 200);

let boingLines = ['또잉!', '또잉또잉!', '으앗!', '꺄!', '뾰잉~'];
function boing() {
  syV = -9; sxV = 6;           // 세로로 눌렸다가 튀어오르는 느낌
  setFace('happy', 900);
  setTimeout(() => { if (performance.now() >= faceLock) setFace('normal'); }, 950);
  say(boingLines[Math.floor(Math.random() * boingLines.length)], 1000);
}

// ===== 물리 루프 =====
function spring(pos, vel, target, k, c, dt) {
  vel += ((target - pos) * k - vel * c) * dt;
  return [pos + vel * dt, vel];
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now; 

  if (popActive) runPop(dt);
  if (behind) runBehind(dt);

  if (mode === 'drag') {
    // 커서를 느슨하게 따라옴 (끌려다니는 느낌)
    const ax = (tx - x) * 170 - vx * 13;
    const ay = (ty - y) * 170 - vy * 13;
    vx += ax * dt; vy += ay * dt;
    x += vx * dt; y += vy * dt;
    if (y < SIZE) { y = SIZE; if (vy < 0) vy = 0; }                       // 천장/바닥/벽에서 속도 누적 방지
    if (y > floorY()) { y = floorY(); if (vy > 0) vy = 0; }
    if (x < SIZE / 2) { x = SIZE / 2; if (vx < 0) vx = 0; }
    if (x > innerWidth - SIZE / 2) { x = innerWidth - SIZE / 2; if (vx > 0) vx = 0; }
    const speed = Math.hypot(vx, vy);
    const stretch = Math.min(0.28, speed / 3000);
    [sx, sxV] = [1 - stretch * 0.6, 0]; [sy, syV] = [1 + stretch, 0];
    // 이동 방향 반대로 매달린 듯 기울기
    const targetRot = Math.max(-35, Math.min(35, vx / 18));
    [rot, rotV] = spring(rot, rotV, targetRot, 200, 14, dt);
  } else {
    if (mode === 'air') {
      vy += GRAVITY * dt; x += vx * dt; y += vy * dt;
      vx *= 0.995;
      if (y <= SIZE && vy < 0) { y = SIZE; vy = -vy * 0.35; }                // 천장에 튕겨 내려옴
      if (x <= SIZE / 2 && vx < 0) { x = SIZE / 2; vx = -vx * 0.5; }
      if (x >= innerWidth - SIZE / 2 && vx > 0) { x = innerWidth - SIZE / 2; vx = -vx * 0.5; }
      if (y >= floorY()) {
        y = floorY();
        if (vy > 350) { // 착지 찌그러짐 + 바운스
          const k = Math.min(0.45, vy / 2200);
          sy = 1 - k; sx = 1 + k * 0.8; syV = 0; sxV = 0;
          vy = -vy * 0.38; vx *= 0.6;
        } else { vy = 0; vx = 0; mode = 'idle'; modeTimer = 1 + Math.random() * 2; }
      }
    } else if (mode === 'walk') {
      x += walkDir * WALK_SPEED * dt; facing = walkDir;
      y = floorY() - Math.abs(Math.sin(now / 130)) * 6; // 통통 걷기
      modeTimer -= dt;
      if (x < SIZE / 2 + 10) { x = SIZE / 2 + 10; walkDir = 1; }
      if (x > innerWidth - SIZE / 2 - 10) { x = innerWidth - SIZE / 2 - 10; walkDir = -1; }
      if (modeTimer <= 0) { mode = 'idle'; modeTimer = 1 + Math.random() * 3; y = floorY(); }
    } else if (mode === 'pop' || mode === 'hide') {
      y = floorY();
    } else { // idle
      y = floorY(); modeTimer -= dt;
      if (modeTimer <= 0) {
        const r = Math.random();
        if (performance.now() < restUntil) { modeTimer = 3; }                       // 쉬는 중엔 걷지 않고 제자리
        else if (r < 0.65) { mode = 'walk'; walkDir = Math.random() < 0.5 ? -1 : 1; modeTimer = 2 + Math.random() * 4; }
        else if (r < 0.85) { mode = 'air'; vy = -520; vx = (Math.random() - 0.5) * 120; } // 폴짝
        else modeTimer = 1.5;
      }
    }
    [rot, rotV] = spring(rot, rotV, 0, 220, 12, dt);
    [sx, sxV] = spring(sx, sxV, 1, 260, 9, dt);
    [sy, syV] = spring(sy, syV, 1, 260, 9, dt);
  }

  // 화면 밖으로 못 나가게
  x = Math.max(SIZE / 2, Math.min(innerWidth - SIZE / 2, x));
  y = Math.max(SIZE, Math.min(floorY(), y));

  if (shakeT > 0) shakeT -= dt;
  const shk = shakeT > 0 ? Math.sin(now / 28) * 7 * Math.min(1, shakeT) : 0;
  petEl.style.transform = `translate(${x - SIZE / 2}px, ${y - SIZE + peek}px) rotate(${rot + shk}deg) scale(${sx}, ${sy})`;
  flipEl.style.transform = `scaleX(${facing})`;
  updateShadow();
  svgEl.style.setProperty('--f', facing);
  zzzEl.style.transform = `translate(${x - SIZE / 2 + (SIZE * zzzCfg.x) / 100}px, ${y - (SIZE - topInset()) * sy + (SIZE * zzzCfg.y) / 100}px)`;
  angerEl.style.transform = `translate(${x - angerCfg.s / 2 + (SIZE * angerCfg.x) / 100}px, ${y - SIZE * sy + (SIZE * angerCfg.y) / 100 - angerCfg.s / 2}px)`;
  { // 풍선(뾰족이 포함)이 화면 밖으로 잘리지 않게 위치를 안쪽으로 보정
    const ang = bubble.classList.contains('angry'), ex = ang ? bubble._ex || 0 : 0, ey = ang ? bubble._ey || 0 : 0, bw = bubble.offsetWidth, bh = bubble.offsetHeight;
    const bx = Math.max(ex + 4, Math.min(window.innerWidth - bw - ex - 4, x - bw / 2));
    const by = Math.max(ey + 4, y - (SIZE - topInset()) * sy - bh - 20 - ey);   // 보이는 머리 끝에서 항상 같은 간격(20px)
    bubble.style.transform = `translate(${bx}px, ${by}px)`;
    bubble.style.setProperty('--tail', Math.max(16, Math.min(bw - 16, x - bx)) + 'px');   // 꼬리는 풍선이 밀려나도 캐릭터를 따라감
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);


// ===== 쓰다듬기: 클릭 없이 캐릭터 위에서 마우스를 좌우로 쓸어 주면 =====
let scoldUntil = 0;
const petS = { lx: null, dir: 0, flips: 0, lastFlip: 0, nextHeart: 0, nextSay: 0, brushUntil: 0 };
let petLines = ['헤헤~', '기분 좋아~', '포근포근', '간지러워~', '고마워~', '따뜻하다~'];
let brushLines = ['만지지 마!! 지금 화났거든!', '손 치워! 할 일이나 해!', '지금 이럴 때가 아니야!!', '쓰다듬는다고 안 풀려!'];
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
function furSound() {                       // 털 쓸리는 소리: 짧은 노이즈를 높은 대역만 걸러서
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const len = Math.floor(actx.sampleRate * 0.17), buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
    const s = actx.createBufferSource(); s.buffer = buf;
    const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200 + Math.random() * 900; f.Q.value = 0.7;
    const g = actx.createGain(); g.gain.value = 0.08;
    s.connect(f); f.connect(g); g.connect(actx.destination); s.start();
  } catch (e) { /* 소리 실패는 무시 */ }
}
let heartCfg = { on: true, mode: 'text', text: '♥', size: 18, x: 0, y: 0, color: '#111111' };
function heartUp() {
  if (!heartCfg.on) return;
  const el = document.createElement('div'); el.className = 'heart'; el.style.fontSize = heartCfg.size + 'px'; el.style.color = heartCfg.color;
  if (heartCfg.mode === 'img' && skins.fxheart) { const im = new Image(); im.src = skins.fxheart; im.style.cssText = `height:${heartCfg.size * 1.3}px;display:block`; el.append(im); } else el.textContent = heartCfg.text || '';
  el.style.left = (x + (Math.random() - 0.5) * SIZE * 0.7 + (SIZE * heartCfg.x) / 100) + 'px'; el.style.top = (y - SIZE * 0.95 + (SIZE * heartCfg.y) / 100) + 'px';
  document.body.appendChild(el); setTimeout(() => el.remove(), 1200);
}
function brushOff(now) {                    // 잔소리 중엔 절대 안 달래짐 → 뿌리치고 튕겨 나감
  petS.brushUntil = now + 3000; petS.flips = 0;
  shakeT = 0.6; setFace('angry', 1800); say(pickOne(brushLines), 2200, true);
  mode = 'air'; vy = -420; vx = (Math.random() < 0.5 ? -1 : 1) * 260; syV = -5;
}
function stroke(now) {
  if (now < petS.brushUntil) return;
  if (now < scoldUntil || face === 'angry') { brushOff(now); return; }
  if (mode === 'walk') mode = 'idle';
  modeTimer = Math.max(modeTimer, 1.5);
  setFace('pet', 900); syV = -2.5; sxV = 1.5;
  furSound();
  if (now > petS.nextHeart) { petS.nextHeart = now + 450; heartUp(); }
  if (now > petS.nextSay) { petS.nextSay = now + 3500; say(pickOne(petLines), 1800); }
}
petEl.addEventListener('pointerleave', () => { petS.lx = null; petS.flips = 0; });
petEl.addEventListener('pointermove', (e) => {
  if (dragging || e.buttons) return;
  if (mode === 'air' || mode === 'drag' || popActive || behind || menu.style.display === 'block') return;
  if (petS.lx === null) { petS.lx = e.clientX; return; }
  const dx = e.clientX - petS.lx; if (Math.abs(dx) < 4) return;
  petS.lx = e.clientX;
  const now = performance.now(), dir = dx > 0 ? 1 : -1;
  if (dir !== petS.dir) {
    if (now - petS.lastFlip > 700) petS.flips = 0;
    petS.dir = dir; petS.lastFlip = now; petS.flips++;
    if (petS.flips >= 3) stroke(now);
  }
});
