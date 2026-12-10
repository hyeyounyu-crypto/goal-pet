const { app, BrowserWindow, screen, ipcMain, dialog, powerMonitor } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');

if (!app.requestSingleInstanceLock()) app.quit();

let win, planner;
const dataPath = () => path.join(app.getPath('userData'), 'planner-data.json');

const DEFAULT_DATA = {
  categories: [
    { id: 'study', name: '공부', color: '#7aa7e8', keywords: '' },
    { id: 'project', name: '프로젝트', color: '#f08fa8', keywords: '' },
    { id: 'health', name: '운동', color: '#7cc8a0', keywords: '' },
    { id: 'life', name: '생활', color: '#f2c46d', keywords: '' },
  ],
  tasks: [],
  notes: {},
};

function loadData() {
  try { return JSON.parse(fs.readFileSync(dataPath(), 'utf8')); }
  catch { return JSON.parse(JSON.stringify(DEFAULT_DATA)); }
}

// ===== 캐릭터 설정 (이미지 / 크기) =====
const SLOTS = ['normal', 'blink', 'happy', 'shock', 'angry', 'pet', 'rest', 'fxrest', 'fxanger', 'fxheart'];   // fxrest/fxanger: 휴식(z)·빠직 효과를 이미지로 바꿀 때
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const settingsPath = () => path.join(app.getPath('userData'), 'pet-settings.json');
const DEFAULT_WORDS = 'youtube, 유튜브, netflix, 넷플릭스, tving, 티빙, wavve, 웨이브, instagram, 인스타그램, facebook, tiktok, 틱톡, twitch, 트위치, chzzk, 치지직, webtoon, 웹툰, namu.wiki, 나무위키, dcinside, 디시인사이드, fmkorea, 에펨코리아, reddit, twitter, 트위터, x.com, / x, 엑스, threads, 스레드, steam, 스팀, league of legends';
const DEFAULT_ALLOW = 'playlist, 플레이리스트, 노래, 음악, 가사, lyrics, official audio, official mv, m/v, mv, 뮤비, 노동요, lofi, lo-fi, bgm, instrumental, ost, 피아노, 재즈, jazz, 클래식, classical, 앨범, album, youtube music, 커버, cover, 라이브 클립, live clip, official, audio, ft., feat., 신곡, 음원, 노래방, 라이브, 1시간, 1hour, 무대, 직캠, 콘서트, concert, 연주, 악보, 팝송, 케이팝, k-pop, kpop, 발라드, 힙합';
const DEFAULT_NAG = { enabled: true, mode: 'normal', words: DEFAULT_WORDS, allow: DEFAULT_ALLOW, kill: 0, flash: 2, sound: 3 };
const DEFAULT_HEART = { on: true, mode: 'text', text: '♥', size: 18, x: 0, y: 0, color: '#111111' };   // 쓰다듬을 때 올라오는 하트
const DEFAULT_REST = { on: true, mode: 'text', text: 'z', size: 22, x: 62, y: -8, color: '#9a9a9a' };   // 휴식 중 떠오르는 z z z 효과
const DEFAULT_BUBBLE = { bg: '#ffffff', color: '#111111', border: '#111111', bw: 1, size: 14, radius: 14, pattern: 'none', anMode: 'text', anText: '💢', anColor: '#e5483b', pc: '#111111', po: 12, ps: 10, angryShape: 'burst', an: true, ax: 26, ay: -4, as: 34 };
const DEFAULT_LINES = {
  nag1: ['어? 뭐 보고 있어 👀', '잠깐, 그거 목표랑 상관있는 거야?', '{app}… 지금 봐도 되는 거야?'],
  nag2: ['오늘 목표 "{task}" 잊은 거 아니지?', '슬슬 돌아가자… "{task}" 하러!', '{n}분째 딴짓이야 🤨', '아직 할 일이 {left}개나 남았어!'],
  nag3: ['야!! {app} 그만 보고 "{task}" 해!!', '진짜 화낼 거야!! 지금 당장 돌아와!', '{n}분이나 놀았어!! 목표는 언제 할 건데!!', '{left}개나 남았다고!! "{task}"부터 해!!'],
  praise: ['돌아왔네! 잘했어 👏', '좋아, 다시 집중!', '그래 그거야~'],
  click: ['또잉!', '또잉또잉!', '으앗!', '꺄!', '뾰잉~'],
  idle: ['오늘 목표 뭐였지?', '집중~ 집중~', '물 마셨어?', '나 여기 있다!', '심심해…'],
  pet: ['헤헤~', '기분 좋아~', '포근포근', '간지러워~', '고마워~', '따뜻하다~'],
  rest: ['쉬는 중이야', '조금만 더 쉬자', '푹 쉬고 와~', '후아~ 좋다'],
  brush: ['만지지 마!! 지금 화났거든!', '손 치워! 할 일이나 해!', '지금 이럴 때가 아니야!!', '쓰다듬는다고 안 풀려!'],
};
function loadSettings() {
  let s = {};
  try { s = JSON.parse(fs.readFileSync(settingsPath(), 'utf8')); } catch { s = {}; }
  s.images = s.images || {}; s.size = s.size || 120;
  s.nag = Object.assign({}, DEFAULT_NAG, s.nag || {});
  if ((s.nag.v || 1) < 2) {                              // 키워드 기본값이 늘어나면 기존 설정에 없는 것만 추가
    const add = (cur, def) => { const have = new Set(splitWords(cur)); return [cur, ...def.split(',').map((x) => x.trim()).filter((x) => x && !have.has(x.toLowerCase()))].filter(Boolean).join(', '); };
    s.nag.words = add(s.nag.words, DEFAULT_WORDS); s.nag.allow = add(s.nag.allow, DEFAULT_ALLOW); s.nag.v = 2;
  }
  s.bubble = Object.assign({}, DEFAULT_BUBBLE, s.bubble || {});
  s.rest = Object.assign({}, DEFAULT_REST, s.rest || {});
  s.heart = Object.assign({}, DEFAULT_HEART, s.heart || {});
  if (s.bubble.font) { delete s.bubble.font; if (s.bubble.size >= 16) s.bubble.size = DEFAULT_BUBBLE.size; } // 손글씨 폰트 제거 → Pretendard 통일
  s.lines = Object.assign({}, DEFAULT_LINES, s.lines || {});
  return s;
}
function saveSettings(s) { try { fs.writeFileSync(settingsPath(), JSON.stringify(s, null, 2)); } catch (e) { console.error(e); } }
function resolveSettings() {
  const s = loadSettings(); const images = {};
  for (const k of SLOTS) {
    const p = s.images[k];
    if (p && fs.existsSync(p)) {
      images[k] = 'data:' + (MIME[path.extname(p).toLowerCase()] || 'image/png') + ';base64,' + fs.readFileSync(p).toString('base64');
    }
  }
  return { images, size: s.size || 120, rest: s.rest, heart: s.heart, nag: s.nag, bubble: s.bubble, lines: s.lines };
}
function broadcastSettings() {
  const r = resolveSettings();
  for (const w of [win, planner]) if (w && !w.isDestroyed()) w.webContents.send('settings-changed', r);
}

// ===== 항상 맨 앞 유지 + 빼꼼 연출 =====
let lastPop = 0;
let behindBusy = false, behindTimer = null, lastBehindEnd = 0, petRect = null, lastFg = null, fgTicks = 0, tracker = null;
function raisePet(force = true) {
  if (!win || win.isDestroyed() || behindBusy) return;
  // 주기적 점검(force=false)은 이미 맨 앞이면 아무것도 안 함 → 영상 화면이 깜빡이지 않게
  if (!force && win.isAlwaysOnTop()) return;
  win.setAlwaysOnTop(true, 'screen-saver');
  win.moveTop();
}
function popPet(force) {
  raisePet();
  const now = Date.now();
  if (!force && now - lastPop < 5000) return;
  lastPop = now;
  if (win && !win.isDestroyed()) win.webContents.send('pop-front');
}

// ===== 활성 창 감지 (PowerShell) + 창 뒤로 숨기기 =====
const TRACKER_PS = `
$src = @'
using System; using System.Runtime.InteropServices; using System.Text; using System.Threading;
public class W {
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr h, out int pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LII p);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int sz);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [StructLayout(LayoutKind.Sequential)] struct LII { public uint cb; public uint t; }
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  static void Cmd() {
    string line;
    while ((line = Console.In.ReadLine()) != null) {
      string[] p = line.Trim().Split(' ');
      if (p.Length == 3 && p[0] == "BEHIND") SetWindowPos(new IntPtr(long.Parse(p[1])), new IntPtr(long.Parse(p[2])), 0, 0, 0, 0, 0x13);
      if (p.Length == 2 && p[0] == "MIN") ShowWindow(new IntPtr(long.Parse(p[1])), 6);
      if (p.Length == 2 && p[0] == "CLOSETAB") {
        IntPtr t = new IntPtr(long.Parse(p[1]));
        if (GetForegroundWindow() != t) {
          if (IsIconic(t)) ShowWindow(t, 9);
          keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero);
          SetForegroundWindow(t); Thread.Sleep(400);
        }
        if (GetForegroundWindow() == t) { keybd_event(0x11, 0, 0, UIntPtr.Zero); keybd_event(0x57, 0, 0, UIntPtr.Zero); keybd_event(0x57, 0, 2, UIntPtr.Zero); keybd_event(0x11, 0, 2, UIntPtr.Zero); }
      }
    }
  }
  public static void Start() { SetProcessDPIAware(); Thread t = new Thread(Cmd); t.IsBackground = true; t.Start(); }
  public static string All() {
    StringBuilder res = new StringBuilder("ALL");
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      if (!IsWindowVisible(h)) return true;
      int cloaked = 0; DwmGetWindowAttribute(h, 14, out cloaked, 4); if (cloaked != 0) return true;
      StringBuilder tt = new StringBuilder(512); GetWindowText(h, tt, 512); if (tt.Length == 0) return true;
      int pid; GetWindowThreadProcessId(h, out pid);
      string proc = ""; try { proc = System.Diagnostics.Process.GetProcessById(pid).ProcessName; } catch (Exception) { }
      string title = tt.ToString().Replace((char)13, ' ').Replace((char)10, ' ').Replace((char)1, ' ').Replace((char)2, ' ');
      res.Append((char)1).Append(h.ToInt64()).Append((char)2).Append(pid).Append((char)2).Append(proc).Append((char)2).Append(title);
      return true;
    }, IntPtr.Zero);
    return res.ToString();
  }
  public static string Info() {
    IntPtr h = GetForegroundWindow(); if (h == IntPtr.Zero) return "";
    RECT r; GetWindowRect(h, out r); int pid; GetWindowThreadProcessId(h, out pid);
    StringBuilder sb = new StringBuilder(256); GetClassName(h, sb, 256);
    StringBuilder tt = new StringBuilder(512); GetWindowText(h, tt, 512);
    string proc = ""; try { proc = System.Diagnostics.Process.GetProcessById(pid).ProcessName; } catch (Exception) { }
    LII li = new LII(); li.cb = (uint)Marshal.SizeOf(typeof(LII)); GetLastInputInfo(ref li);
    uint idle = unchecked((uint)Environment.TickCount - li.t);
    string title = tt.ToString().Replace("|", "/").Replace((char)13, ' ').Replace((char)10, ' ');
    return "FG|" + h.ToInt64() + "|" + pid + "|" + r.L + "|" + r.T + "|" + r.R + "|" + r.B + "|" + sb + "|" + (IsIconic(h) ? 1 : 0) + "|" + (IsWindowVisible(h) ? 1 : 0) + "|" + idle + "|" + proc + "|" + title;
  }
}
'@
Add-Type -TypeDefinition $src
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
[W]::Start()
$n = 0
while ($true) { $i = [W]::Info(); if ($i) { [Console]::Out.WriteLine($i); [Console]::Out.Flush() }; $n++; if ($n % 4 -eq 0) { [Console]::Out.WriteLine([W]::All()); [Console]::Out.Flush() }; Start-Sleep -Milliseconds 250 }
`;
const SKIP_CLASSES = new Set(['Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'Progman', 'WorkerW', 'Windows.UI.Core.CoreWindow',
  'NotifyIconOverflowWindow', 'TopLevelWindowForOverflowXamlIsland', 'XamlExplorerHostIslandWindow', 'ForegroundStaging',
  'MultitaskingViewFrame', 'Shell_InputSwitchTopLevelWindow', 'TaskListThumbnailWnd']);

const petHwnd = () => (win && !win.isDestroyed() ? win.getNativeWindowHandle().readBigUInt64LE(0).toString() : '');

function endBehind() {
  clearTimeout(behindTimer);
  if (!behindBusy) return;
  behindBusy = false; lastBehindEnd = Date.now();
  raisePet();
}
function startBehind(fgHwnd, rect) {
  behindBusy = true;
  win.setAlwaysOnTop(false);
  tracker.stdin.write(`BEHIND ${petHwnd()} ${fgHwnd}\n`);
  win.webContents.send('go-behind', rect);
  behindTimer = setTimeout(endBehind, 5000); // 안전장치
}
// ===== 잔소리 (딴짓 감지) =====
let cachedData = null, nagCfg = null, winList = [];
const nag = { rep: 0, offEff: 0, offReal: 0, okMs: 0, level: 0, l3: 0, cur: null, last: Date.now(), pausedUntil: 0, repeatAt: 0 };
const NAG_T = { soft: [45, 120, 240], normal: [25, 60, 120], hard: [10, 30, 75] }; // 단계별 기준(초)
const NAME_KO = { youtube: '유튜브', netflix: '넷플릭스', tving: '티빙', wavve: '웨이브', instagram: '인스타그램', facebook: '페이스북',
  tiktok: '틱톡', twitch: '트위치', chzzk: '치지직', webtoon: '웹툰', 'namu.wiki': '나무위키', dcinside: '디시', fmkorea: '에펨코리아',
  reddit: '레딧', twitter: '트위터', steam: '스팀', 'league of legends': '롤' };
const getLines = (k) => { const l = loadSettings().lines[k]; return l && l.length ? l : DEFAULT_LINES[k]; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const todayKey = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
function resetNag() { nag.offEff = 0; nag.offReal = 0; nag.okMs = 0; nag.level = 0; nag.l3 = 0; nag.rep = 0; }
function nagContext() {
  const d = cachedData; if (!d) return null;
  const k = todayKey(), nowD = new Date(), pad = (n) => String(n).padStart(2, '0');
  let ys = ''; if (nowD.getHours() < 5) { const y = new Date(nowD.getTime() - 864e5); ys = y.getFullYear() + '-' + pad(y.getMonth() + 1) + '-' + pad(y.getDate()); }  // 새벽 5시 전엔 어제 못 끝낸 것도 오늘로 침
  const undone = (d.tasks || []).filter((t) => (t.date === k || (ys && t.date === ys)) && !t.done);
  if (!undone.length) return null;                    // 오늘 남은 할 일이 없으면 잔소리 안 함
  const cats = new Set(undone.map((t) => t.cat)), kws = [];
  for (const c of d.categories || []) if (cats.has(c.id) && c.keywords) kws.push(...c.keywords.split(/[,，]/));
  for (const t of undone) kws.push(...t.title.split(/[\s,.:;()\[\]\-_\/]+/));
  return { undone, kws: kws.map((s) => s.trim().toLowerCase()).filter((s) => s.length >= 2) };
}
function sendNag(level, hit, ctx) {
  if (!win || win.isDestroyed()) return;
  const text = pick(getLines('nag' + level))
    .replace(/\{app\}/g, NAME_KO[hit] || hit).replace(/\{n\}/g, Math.max(1, Math.round(nag.offReal / 60)))
    .replace(/\{left\}/g, ctx.undone.length).replace(/\{task\}/g, () => pick(ctx.undone.map((t) => t.title)));   // {task}: 남은 할 일 중 무작위 하나 / {left}: 남은 개수
  const on = (v) => v > 0 && level >= v;           // 화면 번쩍/소리: 설정한 단계 이상일 때
  win.webContents.send('nag', { level, text, flash: on(nagCfg.flash), sound: on(nagCfg.sound) });
}
// 영문은 단어 경계로, 한글은 포함 여부로 비교 (ost가 most에 걸리는 식의 오탐 방지)
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
function matchWord(hay, w) {
  if (/^[\x00-\x7f]+$/.test(w)) return new RegExp('(^|[^a-z0-9])' + escRe(w) + '($|[^a-z0-9])', 'i').test(hay);
  return hay.includes(w);
}
const splitWords = (s) => (s || '').split(/[,，]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
// 계속 무시하면 끄기: 브라우저는 보던 탭만(Ctrl+W), 그 외는 창 최소화. 5초 카운트다운 중 캐릭터를 누르면 취소
const BROWSERS = new Set(['chrome', 'msedge', 'firefox', 'brave', 'whale', 'opera', 'vivaldi', 'arc']);
let killTimer = null;
function startKill() {
  const cur = nag.cur;
  if (!cur || !tracker || !win || win.isDestroyed()) return;
  win.webContents.send('kill-warn', { secs: 5 });
  clearTimeout(killTimer);
  killTimer = setTimeout(() => {
    killTimer = null;
    const now = nag.cur;
    if (!now || !now.bad || now.hwnd !== cur.hwnd || !tracker) return;   // 그 사이 다른 창/탭으로 옮겼으면 취소
    const isBrowser = BROWSERS.has((cur.proc || '').toLowerCase());
    tracker.stdin.write(`${isBrowser ? 'CLOSETAB' : 'MIN'} ${cur.hwnd}\n`);
    resetNag(); nag.pausedUntil = Date.now() + 60000;
    if (win && !win.isDestroyed()) win.webContents.send('nag', { level: -1, text: isBrowser ? '탭 닫았다! 이제 일해~ 💢' : '창 내렸다! 이제 일해~ 💢' });
  }, 5000);
}

function dbg() { /* 진단 로그는 개인정보(창 제목)가 남아서 배포판에선 쓰지 않아요 */ }
function nagTick(info) {
  const now = Date.now(), dt = Math.min(1000, now - nag.last); nag.last = now;
  if (!nagCfg || !nagCfg.enabled || now < nag.pausedUntil) { dbg(info, '꺼짐/쉬는 중'); resetNag(); return; }
  const ctx = nagContext(); if (!ctx) { dbg(info, '오늘 남은 할 일이 없어서 안 함'); resetNag(); return; }
  const words = splitWords(nagCfg.words), allowW = splitWords(nagCfg.allow);
  const badWord = (proc, title, pid) => {              // 딴짓 창이면 걸린 키워드를 돌려줌
    if (pid === process.pid) return null;
    const hay = (proc + ' ' + title).toLowerCase();
    const w = words.find((x) => matchWord(hay, x));
    if (!w) return null;
    if (ctx.kws.some((k) => matchWord(hay, k)) || allowW.some((x) => matchWord(hay, x))) return null; // 목표 관련/음악이면 봐줌
    return w;
  };
  let hit = badWord(info.proc, info.title, info.pid), target = hit ? { hwnd: info.hwnd, proc: info.proc } : null;
  if (!hit) {                                          // 앞 창이 아니어도, 뒤에 켜져 있는 창이 딴짓이면 같은 취급
    for (const w of winList) { const b = badWord(w.proc, w.title, w.pid); if (b) { hit = b; target = { hwnd: w.hwnd, proc: w.proc }; break; } }
  }
  dbg(info, hit ? '딴짓 감지: ' + hit + ' (누적 ' + Math.round(nag.offEff) + '초)' : '딴짓 창 없음 (걸리는 키워드/목표 관련 제외)');
  nag.cur = { hwnd: target ? target.hwnd : info.hwnd, proc: target ? target.proc : info.proc, bad: !!hit };
  if (hit) {
    nag.okMs = 0;
    nag.offEff += dt / 1000;                              // 마우스/키보드를 써도 똑같이 센다
    nag.offReal += dt / 1000;
    const fire = (lv) => {
      if (lv === 3) { nag.l3++; if (nagCfg.kill > 0 && nag.l3 >= nagCfg.kill) { startKill(); return; } }
      sendNag(lv, hit, ctx);
    };
    const T = NAG_T[nagCfg.mode] || NAG_T.normal;
    const lvl = nag.offEff >= T[2] ? 3 : nag.offEff >= T[1] ? 2 : nag.offEff >= T[0] ? 1 : 0;
    const gap = () => 1000 * Math.max(12, [60, 40, 28, 20, 15, 12][Math.min(nag.rep, 5)]);   // 계속 무시하면 간격이 점점 짧아짐
    if (lvl > nag.level) { nag.level = lvl; nag.rep = 0; nag.repeatAt = now + gap(); fire(lvl); }
    else if (lvl === 3 && now >= nag.repeatAt) { nag.rep++; nag.repeatAt = now + gap(); fire(3); }
  } else {
    nag.okMs += dt;
    if (nag.okMs > 10000 && nag.offEff > 0) {              // 10초 이상 딴짓 아니면 복귀로 봄
      if (nag.level >= 2 && win && !win.isDestroyed()) win.webContents.send('nag', { level: 0, text: pick(getLines('praise')) });
      resetNag();
    }
  }
}

function parseAll(line) {
  return line.split('\u0001').slice(1).map((e) => { const [hwnd, pid, proc, ...t] = e.split('\u0002'); return { hwnd, pid: +pid, proc: proc || '', title: t.join(' ') }; });
}
function onForeground(line) {
  if (!win || win.isDestroyed()) return;
  if (line.startsWith('ALL')) { winList = parseAll(line.replace(/[\r\n]+$/, '')); return; }
  const p = line.trim().split('|');
  if (p[0] !== 'FG' || p.length < 10) return;
  const [, hwnd, pid, l, t, r, b, cls, iconic, visible, idle, proc, ...tt] = p;
  fgTicks++;
  nagTick({ hwnd, pid: +pid, idle: +idle || 0, proc: proc || '', title: tt.join('|') });
  if (hwnd === lastFg) return;
  lastFg = hwnd;
  if (fgTicks <= 2 || hwnd === petHwnd()) return;           // 시작 직후/캐릭터 자신은 무시
  if (iconic === '1' || visible !== '1' || SKIP_CLASSES.has(cls)) return;
  if (behindBusy || Date.now() - lastBehindEnd < 8000 || !petRect || !tracker) return; // 최소 8초 간격
  const dip = screen.screenToDipRect(win, { x: +l, y: +t, width: +r - +l, height: +b - +t });
  if (dip.width < 150 || dip.height < 100) return;
  const wb = win.getBounds();
  const rect = { l: dip.x - wb.x, t: dip.y - wb.y, r: dip.x - wb.x + dip.width, b: dip.y - wb.y + dip.height };
  const ox = Math.max(0, Math.min(rect.r, petRect.x + petRect.w) - Math.max(rect.l, petRect.x));
  const oy = Math.max(0, Math.min(rect.b, petRect.y + petRect.h) - Math.max(rect.t, petRect.y));
  if ((ox * oy) / (petRect.w * petRect.h) < 0.25) return;    // 캐릭터와 25% 이상 겹칠 때만
  startBehind(hwnd, rect);
}
function startTracker() {
  if (process.platform !== 'win32') return;
  try {
    tracker = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand',
      Buffer.from(TRACKER_PS, 'utf16le').toString('base64')], { windowsHide: true });
    let buf = '';
    let alive = false, errText = '';
    const notice = (text) => { if (win && !win.isDestroyed()) win.webContents.send('nag', { level: -1, text }); };
    setTimeout(() => { if (!alive) notice('창 감지가 안 켜졌어… 😢 (tracker.log 확인)'); }, 10000);
    tracker.stdout.on('data', (d) => {
      alive = true;
      buf += d.toString(); const lines = buf.split('\n'); buf = lines.pop();
      lines.forEach(onForeground);
    });
    tracker.stderr.on('data', (d) => {
      errText += d.toString(); console.error('[tracker]', d.toString());
      try { fs.writeFileSync(path.join(app.getPath('userData'), 'tracker.log'), errText); } catch (e) { /* ignore */ }
    });
    tracker.on('exit', () => { tracker = null; if (!alive) notice('창 감지가 꺼졌어… 😢 (tracker.log 확인)'); });
  } catch (e) { console.error('tracker failed', e); tracker = null; }
}

function createPet() {
  const { workArea } = screen.getPrimaryDisplay();
  win = new BrowserWindow({
    icon: path.join(__dirname, 'icon.ico'),
    x: workArea.x, y: workArea.y, width: workArea.width - 2, height: workArea.height - 2,   // 화면을 '완전히' 덮지 않게 2px 작게: 크롬이 자기 창이 가려졌다고 착각해 영상·화면을 멈추는 걸 막아요
    transparent: true, frame: false, resizable: false, movable: false,
    hasShadow: false, skipTaskbar: true, focusable: false, alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), autoplayPolicy: 'no-user-gesture-required' },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile('index.html');
}

function openPlanner() {
  if (planner && !planner.isDestroyed()) { if (planner.isMinimized()) planner.restore(); planner.show(); planner.focus(); return; }
  planner = new BrowserWindow({
    width: 1320, height: 840, minWidth: 460, minHeight: 560,
    title: '나의 플래너', icon: path.join(__dirname, 'icon.ico'), backgroundColor: '#ffffff', frame: false,   // 기본 창 틀 없이 직접 만든 제목줄 사용 → 최소화/확대 순간부터 숨길 수 있음
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  planner.loadFile('planner.html');
  planner.on('maximize', () => {                // 메모지 상태에서 확대 버튼 → 메모지가 커지는 게 아니라 원래 플래너로 복귀
    if (!planner.__mini) return;
    planner.setOpacity(0);                       // 투명하게 가린 채로 크기를 바꾸고, 다 된 뒤에 다시 보여줌
    planner.unmaximize();
    safeShow(planner, 1500);
    planner.webContents.send('leave-mini');
  });
  planner.on('minimize', (e) => {              // 최소화 버튼 = 메모지 모드 (이미 메모지면 평소처럼 최소화)
    if (planner.__mini) return;
    if (e && e.preventDefault) e.preventDefault();
    planner.setOpacity(0);
    setTimeout(() => { if (planner && !planner.isDestroyed() && planner.isMinimized()) planner.restore(); }, 0);
    safeShow(planner, 1500);
    planner.webContents.send('go-mini');
  });
}

// ===== 플래너 메모지 모드 (작은 위젯 창) =====
let fullBounds = null, miniBounds = null;
function safeShow(w, ms) { setTimeout(() => { if (w && !w.isDestroyed()) w.setOpacity(1); }, ms); }   // 투명한 채로 못 돌아오는 일 방지
ipcMain.on('set-mini', (e, { on, pin }) => {
  const w = BrowserWindow.fromWebContents(e.sender); if (!w || w.isDestroyed()) return;
  w.__mini = !!on;
  const finish = () => { if (!w.isDestroyed()) { w.setOpacity(1); w.webContents.send('mini-done'); } };
  if (w.isMaximized()) w.unmaximize();
  if (w.isMinimized()) w.restore();
  if (on) {
    fullBounds = w.getNormalBounds();
    w.setMinimumSize(230, 280);
    if (!miniBounds) { const wa = screen.getPrimaryDisplay().workArea; miniBounds = { width: 300, height: 440, x: wa.x + wa.width - 330, y: wa.y + 60 }; }
    w.setOpacity(0); w.setAlwaysOnTop(!!pin, 'floating');
    w.setBounds({ x: miniBounds.x, y: miniBounds.y, width: 300, height: 440 });   // 크기는 항상 기본 메모지 크기, 위치만 기억
    setTimeout(finish, 120);                                                       // 줄일 때도 키울 때와 똑같이: 가린 채 바꾸고 → 흰 종이 위에 내용이 번짐
  } else {
    { const b = w.getNormalBounds(); if (b.width <= 600) miniBounds = b; }
    // 키울 때: 늘어나는 중간(검은 빈 영역)이 보이지 않게, 투명하게 가린 채 한 번에 키운 뒤 흰 종이 위에 내용이 번지듯 나타남
    w.setOpacity(0); w.setAlwaysOnTop(false); w.setMinimumSize(460, 560);
    w.setBounds(fullBounds || { width: 1320, height: 840, x: miniBounds.x - 600, y: miniBounds.y });
    setTimeout(finish, 120);
  }
});
ipcMain.on('win-minimize', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.minimize(); });
ipcMain.on('win-toggle-max', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) (w.isMaximized() ? w.unmaximize() : w.maximize()); });
ipcMain.on('win-close', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.close(); });
ipcMain.on('set-pin', (e, pin) => { const w = BrowserWindow.fromWebContents(e.sender); if (w && !w.isDestroyed()) w.setAlwaysOnTop(!!pin, 'floating'); });
ipcMain.on('test-rest', () => { if (!win || win.isDestroyed()) return; win.webContents.send('nag', { level: -1, rest: 6000, text: '쉬는 중~', flash: false, sound: false }); setTimeout(() => { if (win && !win.isDestroyed()) win.webContents.send('nag', { level: -1, restEnd: true, text: '쉬는 시간 끝!', flash: false, sound: false }); }, 6000); });
ipcMain.on('test-angry', () => { if (win && !win.isDestroyed()) win.webContents.send('nag', { level: 3, text: '지금 뭐 하는 거야!!', flash: false, sound: false, test: true }); });
ipcMain.on('set-ignore', (_e, ignore) => {
  if (!win) return;
  if (ignore) win.setIgnoreMouseEvents(true, { forward: true });
  else win.setIgnoreMouseEvents(false);
});
ipcMain.on('quit', () => app.quit());
ipcMain.on('pop-front-request', () => popPet(true));
ipcMain.on('pet-rect', (_e, r) => { petRect = r; });
ipcMain.on('raise-now', endBehind);
ipcMain.on('set-nag', (_e, patch) => {
  const st = loadSettings(); st.nag = Object.assign({}, st.nag, patch); saveSettings(st); nagCfg = st.nag; broadcastSettings();
});
ipcMain.on('set-heart', (_e, patch) => { const st = loadSettings(); st.heart = Object.assign({}, DEFAULT_HEART, st.heart, patch); saveSettings(st); broadcastSettings(); });
ipcMain.on('test-heart', () => { if (win && !win.isDestroyed()) win.webContents.send('nag', { level: -1, heart: true, text: '', flash: false, sound: false }); });
ipcMain.on('set-rest', (_e, patch) => { const st = loadSettings(); st.rest = Object.assign({}, DEFAULT_REST, st.rest, patch); saveSettings(st); broadcastSettings(); });
ipcMain.on('set-bubble', (_e, patch) => {
  const st = loadSettings(); st.bubble = Object.assign({}, st.bubble, patch); saveSettings(st); broadcastSettings();
});
ipcMain.handle('set-lines', (_e, patch) => {
  const st = loadSettings();
  st.lines = patch === 'reset' ? JSON.parse(JSON.stringify(DEFAULT_LINES)) : Object.assign({}, st.lines, patch);
  saveSettings(st); broadcastSettings(); return resolveSettings();
});
ipcMain.on('kill-cancel', () => {
  clearTimeout(killTimer); killTimer = null;
  nag.pausedUntil = Date.now() + 5 * 60000; resetNag();
  if (win && !win.isDestroyed()) win.webContents.send('nag', { level: -1, text: '알았어… 5분만 봐줄게 😤' });
});
let breakTimer = null;
ipcMain.on('nag-break', () => {
  clearTimeout(killTimer); killTimer = null;
  nag.pausedUntil = Date.now() + 5 * 60000; resetNag();
  const say = (text) => { if (win && !win.isDestroyed()) win.webContents.send('nag', { level: -1, text }); };
  clearTimeout(breakTimer);
  if (win && !win.isDestroyed()) win.webContents.send('nag', { level: -1, rest: 5 * 60000, text: '5분 쉬고 올게~ 푹 쉬어 ☕' });
  breakTimer = setTimeout(() => { if (win && !win.isDestroyed()) win.webContents.send('nag', { level: -1, restEnd: true, text: '쉬는 시간 끝! 다시 달려볼까?' }); }, 5 * 60000);
});
ipcMain.on('open-planner', openPlanner);
ipcMain.handle('data-load', () => loadData());
ipcMain.on('data-save', (_e, data) => {
  cachedData = data;
  try { fs.writeFileSync(dataPath(), JSON.stringify(data, null, 2)); } catch (err) { console.error(err); }
  if (win && !win.isDestroyed()) win.webContents.send('data-changed', data);
});

ipcMain.handle('settings-load', () => resolveSettings());
ipcMain.handle('pick-image', async (_e, slot) => {
  if (!SLOTS.includes(slot)) return resolveSettings();
  const parent = planner && !planner.isDestroyed() ? planner : undefined;
  const r = await dialog.showOpenDialog(parent, {
    title: '캐릭터 이미지 선택', properties: ['openFile'],
    filters: [{ name: '이미지', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] }],
  });
  if (r.canceled || !r.filePaths[0]) return resolveSettings();
  const src = r.filePaths[0];
  const dir = path.join(app.getPath('userData'), 'characters');
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, `${slot}-${Date.now()}${path.extname(src).toLowerCase()}`);
  fs.copyFileSync(src, dest);
  const st = loadSettings(); st.images[slot] = dest; saveSettings(st); broadcastSettings();
  return resolveSettings();
});
ipcMain.handle('clear-image', (_e, slot) => {
  const st = loadSettings();
  if (slot === 'all') st.images = {}; else if (SLOTS.includes(slot)) delete st.images[slot];
  saveSettings(st); broadcastSettings(); return resolveSettings();
});
ipcMain.on('set-size', (_e, size) => {
  const st = loadSettings(); st.size = Math.max(60, Math.min(300, Math.round(Number(size) || 120)));
  saveSettings(st); broadcastSettings();
});

app.setAppUserModelId('com.goalpet.app');   // 작업표시줄에 앱 아이콘이 제대로 묶여 보이게
// 자동 업데이트: 설치된 앱에서만 GitHub Releases의 새 버전을 확인해요 (개발 중 npm start에서는 꺼져 있어요)
function setupUpdater() {
  if (!app.isPackaged) return;
  let au; try { au = require('electron-updater').autoUpdater; } catch (e) { return; }
  au.autoDownload = true; au.autoInstallOnAppQuit = true;
  const logUp = (s) => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'update.log'), new Date().toLocaleString() + '  ' + s + '\n'); } catch (e) { /* ignore */ } };   // 업데이트가 안 될 때 원인 확인용
  logUp('앱 시작 v' + app.getVersion());
  au.on('checking-for-update', () => logUp('새 버전 확인 중'));
  au.on('update-available', (i) => logUp('새 버전 발견 ' + i.version));
  au.on('update-not-available', (i) => logUp('최신 버전이에요 (' + i.version + ')'));
  au.on('error', (e) => logUp('오류: ' + (e && e.message ? e.message : e)));   // 인터넷이 없거나 일시적인 오류는 조용히 넘어가요
  au.on('update-downloaded', (info) => {
    logUp('다운로드 완료 ' + info.version);
    dialog.showMessageBox({ type: 'info', buttons: ['지금 업데이트', '나중에'], defaultId: 0, cancelId: 1, title: 'Goal Pet',
      message: `새 버전 ${info.version}이 준비됐어요`, detail: '지금 다시 시작해서 업데이트할까요?\n"나중에"를 누르면 앱을 끌 때 자동으로 업데이트돼요.' })
      .then((r) => { if (r.response === 0) au.quitAndInstall(false, true); });
  });
  const check = () => { try { au.checkForUpdates().catch(() => {}); } catch (e) { /* ignore */ } };
  setTimeout(check, 15000); setInterval(check, 6 * 3600 * 1000);
}
app.whenReady().then(() => {
  cachedData = loadData(); nagCfg = loadSettings().nag;
  createPet();
  startTracker();
  setupUpdater();
  setInterval(() => raisePet(false), 3000);
  powerMonitor.on('unlock-screen', () => popPet(true));
  powerMonitor.on('resume', () => popPet(true));
  screen.on('display-metrics-changed', () => {
    if (!win || win.isDestroyed()) return;
    { const wa = screen.getPrimaryDisplay().workArea; win.setBounds({ x: wa.x, y: wa.y, width: wa.width - 2, height: wa.height - 2 }); }
    popPet(true);
  });
});
app.on('before-quit', () => { try { if (tracker) tracker.kill(); } catch (e) { /* ignore */ } });
app.on('window-all-closed', () => app.quit());
