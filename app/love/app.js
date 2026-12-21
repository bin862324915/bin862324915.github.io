const API_BASE = 'https://apps.950220.xyz/api';
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = (sel) => document.querySelector(sel);
const wall = $('#wall-area');
const wallCount = $('#wall-count');
const shuffleBtn = $('#shuffle-btn');
const emptyState = $('#empty-state');
const emptyText = $('#empty-text');
const emptyAction = $('#empty-action');
const composeMask = $('#maskbiao');
const readerMask = $('#reader-mask');
const mynameInput = $('#mynamein');
const younameInput = $('#younamein');
const zhengwenInput = $('#zhengwenin');
const submitBtn = $('#tj');
const alertModal = $('#modal');
const alertText = $('#modalText');

let messages = [];
let batchIndex = 0;
let topZ = 20;
let loadFailed = false;
let submitting = false;

/* ---------------- 工具 ---------------- */
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
/* 正文里存的是 <br> 换行：先转义防 XSS，再把 <br> 还原 */
function renderText(str) {
  return escapeHtml(str).replace(/&lt;br\s*\/?&gt;/gi, '<br>');
}
function formatDate(value) {
  if (!value) return '';
  const d = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const rand = (min, max) => min + Math.random() * (max - min);

let toastTimer = null;
function showMessage(message) {
  const box = $('#messageBox');
  $('#messageContent').textContent = message;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), 2400);
}
window.showMessage = showMessage;
window.limitCharacters = function (el, max) {
  if (el.value.length > max) el.value = el.value.substring(0, max);
};

function showAlert(text) {
  alertText.textContent = text;
  alertModal.classList.add('show');
}
function hideAlert() { alertModal.classList.remove('show'); }
$('#closeModal').addEventListener('click', hideAlert);
alertModal.addEventListener('click', (e) => { if (e.target === alertModal) hideAlert(); });

/* ---------------- 爱心特效 ---------------- */
const HEART_COLORS = ['#f2789c', '#e8688a', '#f4a0b8', '#c9a8ff', '#f5c97a'];
function burstHearts(x, y, count = 12) {
  if (REDUCED_MOTION) return;
  for (let i = 0; i < count; i++) {
    const h = document.createElement('span');
    h.className = 'burst-heart';
    h.textContent = '♥';
    const angle = (Math.PI * 2 * i) / count + rand(-0.3, 0.3);
    const dist = rand(46, 118);
    h.style.cssText = `left:${x}px;top:${y}px;font-size:${rand(11, 21)}px;` +
      `color:${HEART_COLORS[i % HEART_COLORS.length]};` +
      `--dx:${Math.cos(angle) * dist}px;--dy:${Math.sin(angle) * dist - 34}px;` +
      `--spin:${rand(-70, 70)}deg`;
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 1050);
  }
}
let lastTrail = 0;
document.addEventListener('pointermove', (e) => {
  if (REDUCED_MOTION || e.pointerType !== 'mouse') return;
  const now = performance.now();
  if (now - lastTrail < 130) return;
  if (composeMask.classList.contains('show') || readerMask.classList.contains('show')) return;
  if (document.querySelectorAll('.trail-heart').length > 22) return;
  lastTrail = now;
  const h = document.createElement('span');
  h.className = 'trail-heart';
  h.textContent = Math.random() < 0.75 ? '♥' : '♡';
  h.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;font-size:${rand(9, 15)}px;` +
    `color:${HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)]};--drift:${rand(-26, 26)}px`;
  document.body.appendChild(h);
  setTimeout(() => h.remove(), 1200);
});
wall.addEventListener('pointerdown', (e) => {
  if (e.target === wall) burstHearts(e.clientX, e.clientY, 8);
});

/* ---------------- 星空 / 花瓣 ---------------- */
function buildSky() {
  const starLayer = $('#stars-layer');
  const petalLayer = $('#petals-layer');
  const starCount = REDUCED_MOTION ? 40 : (window.innerWidth < 720 ? 70 : 120);
  for (let i = 0; i < starCount; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    const sz = rand(1, 3.2);
    s.style.cssText = `width:${sz}px;height:${sz}px;left:${rand(0, 100)}%;top:${rand(0, 92)}%;` +
      `animation-duration:${rand(2, 6)}s;animation-delay:${rand(0, 5)}s`;
    starLayer.appendChild(s);
  }
  if (REDUCED_MOTION) return;
  const colors = ['#f4a0b8', '#e8688a', '#fde8ef', '#d86090', '#f8c4d4', '#f9b8cc'];
  const petalCount = window.innerWidth < 720 ? 14 : 22;
  for (let i = 0; i < petalCount; i++) {
    const p = document.createElement('div');
    p.className = 'petal';
    const w = rand(6, 15);
    p.style.cssText = `left:${rand(0, 100)}%;width:${w}px;height:${w * 1.35}px;` +
      `background:linear-gradient(140deg,${colors[i % colors.length]},rgba(255,255,255,.35));` +
      `animation-duration:${rand(8, 19)}s;animation-delay:${rand(0, 14)}s`;
    petalLayer.appendChild(p);
  }
}

/* ---------------- 氛围主题 ---------------- */
function applyTheme(name) {
  document.body.dataset.theme = name;
  document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.themeChoice === name));
  });
  try { localStorage.setItem('love-wall-theme', name); } catch (_) { /* 忽略 */ }
}
document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyTheme(btn.dataset.themeChoice);
    const r = btn.getBoundingClientRect();
    burstHearts(r.left + r.width / 2, r.top + r.height / 2, 7);
  });
});
try {
  const saved = localStorage.getItem('love-wall-theme');
  if (['night', 'sakura', 'lavender'].includes(saved)) applyTheme(saved);
} catch (_) { /* 忽略 */ }

/* ---------------- 卡片墙 ---------------- */
function batchCapacity() {
  const W = window.innerWidth, H = window.innerHeight;
  const cardW = W <= 720 ? 168 : clamp(W * 0.21, 196, 238);
  const cardH = W <= 720 ? 172 : 205;
  const topSafe = H < 560 ? 148 : (W <= 720 ? 208 : 240);
  const areaW = Math.max(cardW, W - 28);
  const areaH = Math.max(cardH, H - topSafe - 108);
  const cols = Math.max(1, Math.floor(areaW / (cardW * 0.94)));
  const rows = Math.max(1, Math.floor(areaH / (cardH * 0.88)));
  const cap = W <= 720 ? 12 : (W <= 1024 ? 24 : 30);
  return { size: clamp(cols * rows, 4, cap), cols, rows, topSafe };
}

function createCard(record, index) {
  const son = document.createElement('article');
  son.className = `son tone-${(batchIndex * 3 + index) % 6}`;
  son.tabIndex = 0;
  son.setAttribute('role', 'button');
  son.setAttribute('aria-label', `${record.from} 想对 ${record.to} 说，点开阅读`);
  son.style.setProperty('--rot', `${rand(-3.2, 3.2).toFixed(2)}deg`);
  son.style.setProperty('--delay', `${(index * 0.07).toFixed(2)}s`);
  son.style.zIndex = 10 + index;
  son.innerHTML = `
    <div class="paper">
      <p class="card-title"><span class="mini-heart">♥</span>${escapeHtml(record.from)} 想对 ${escapeHtml(record.to)} 说</p>
      <p class="card-body">${renderText(record.data)}</p>
      <p class="card-date">♡ ${escapeHtml(formatDate(record.createdAt))}</p>
    </div>`;
  makeDraggable(son, record);
  son.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openReader(record); }
  });
  return son;
}

function renderBatch(animate = true) {
  const { size, cols, rows, topSafe } = batchCapacity();
  const pages = Math.max(1, Math.ceil(messages.length / size));
  batchIndex = clamp(batchIndex, 0, pages - 1);
  const batch = messages.slice(batchIndex * size, batchIndex * size + size);

  wall.innerHTML = '';
  emptyState.hidden = batch.length > 0;
  if (!batch.length) {
    emptyText.textContent = loadFailed
      ? '星光好像被云挡住了，没能把心意取回来。'
      : '这里还很安静，等第一句喜欢落下来。';
    emptyAction.textContent = loadFailed ? '再试一次' : '写下第一句';
  }
  wallCount.textContent = messages.length
    ? (pages > 1
        ? `已有 ${messages.length} 句喜欢 · ${batchIndex + 1} / ${pages} `
        : `已有 ${messages.length} 句喜欢`)
    : '';
  shuffleBtn.style.opacity = pages > 1 ? '1' : '.45';
  shuffleBtn.style.pointerEvents = pages > 1 ? 'auto' : 'none';

  const cards = batch.map((record, i) => {
    const card = createCard(record, i);
    if (!animate) card.style.animation = 'none';
    wall.appendChild(card);
    return card;
  });

  /* 分格 + 抖动摆放：像随手贴上去的，但不会全堆在一起 */
  const W = window.innerWidth, H = window.innerHeight;
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r]);
  cells.sort(() => Math.random() - 0.5);
  const areaTop = topSafe, areaBottom = H - 104;
  const cellW = W / cols, cellH = Math.max(120, (areaBottom - areaTop) / rows);
  cards.forEach((card, i) => {
    const [c, r] = cells[i % cells.length];
    const w = card.offsetWidth, h = card.offsetHeight;
    const x = clamp(c * cellW + (cellW - w) / 2 + rand(-20, 20), 8, Math.max(8, W - w - 8));
    const y = clamp(areaTop + r * cellH + (cellH - h) / 2 + rand(-14, 14),
      66, Math.max(66, H - h - 96));
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
  });
}

shuffleBtn.addEventListener('click', () => {
  const { size } = batchCapacity();
  const pages = Math.max(1, Math.ceil(messages.length / size));
  if (pages <= 1) return;
  batchIndex = (batchIndex + 1) % pages;
  shuffleBtn.classList.remove('spinning');
  void shuffleBtn.offsetWidth;
  shuffleBtn.classList.add('spinning');
  renderBatch(true);
});

/* 拖拽（鼠标 + 触摸）；没拖动就当点击，打开阅读 */
function makeDraggable(card, record) {
  let startX = 0, startY = 0, origX = 0, origY = 0, moved = false, dragging = false;
  card.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true; moved = false;
    startX = e.clientX; startY = e.clientY;
    origX = card.offsetLeft; origY = card.offsetTop;
    card.style.zIndex = ++topZ;
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    if (!moved && Math.hypot(dx, dy) > 6) { moved = true; card.classList.add('dragging'); }
    if (!moved) return;
    card.style.left = `${clamp(origX + dx, 0, window.innerWidth - card.offsetWidth)}px`;
    card.style.top = `${clamp(origY + dy, 0, window.innerHeight - card.offsetHeight)}px`;
  });
  const finish = () => {
    if (!dragging) return;
    dragging = false;
    card.classList.remove('dragging');
    if (!moved) openReader(record);
  };
  card.addEventListener('pointerup', finish);
  card.addEventListener('pointercancel', () => { dragging = false; card.classList.remove('dragging'); });
}

/* ---------------- 阅读单张 ---------------- */
function formatReaderDate(value) {
  if (!value) return '';
  const d = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()} · ${pad(d.getMonth() + 1)} · ${pad(d.getDate())}`;
}
function openReader(record) {
  $('#reader-title').textContent = `致 ${record.to} ：`;
  $('#reader-content').innerHTML = renderText(record.data);
  $('#reader-from').textContent = `— ${record.from}`;
  $('#reader-date').textContent = formatReaderDate(record.createdAt);
  readerMask.classList.add('show');
  $('#reader-close').focus();
}
function closeReader() { readerMask.classList.remove('show'); }
$('#reader-close').addEventListener('click', closeReader);
readerMask.addEventListener('click', (e) => { if (e.target === readerMask) closeReader(); });

/* ---------------- 写表白 ---------------- */
function openCompose() {
  composeMask.classList.add('show');
  setTimeout(() => mynameInput.focus(), 120);
}
function closeCompose(clear = false) {
  composeMask.classList.remove('show');
  if (clear) {
    mynameInput.value = ''; younameInput.value = ''; zhengwenInput.value = '';
    $('#char-now').textContent = '0';
  }
}
$('#fbyg').addEventListener('click', openCompose);
$('#qx').addEventListener('click', () => closeCompose(true));
composeMask.addEventListener('click', (e) => { if (e.target === composeMask) closeCompose(false); });
emptyAction.addEventListener('click', () => {
  if (loadFailed) loadMessages(); else openCompose();
});
zhengwenInput.addEventListener('input', () => {
  $('#char-now').textContent = String(zhengwenInput.value.length);
});

const INSPIRATIONS = [
  '遇见你之后，普通的日子也开始发光。',
  '月亮今晚很好看，你也是。',
  '想和你一起，把平凡的日子过成纪念日。',
  '你一笑，我攒了好久的勇气就都用上了。',
  '星星有很多颗，我只想陪你看同一颗。',
  '喜欢你这件事，我打算慢慢说、说很久。',
  '愿你的每一天，都有人把你放在心上。',
  '风把花瓣吹到这里，我把喜欢留在这里。',
];
let lastInspiration = -1;
$('#inspire-btn').addEventListener('click', () => {
  if (zhengwenInput.value.trim()) {
    showMessage('已经写下啦，先把这一句寄出去吧 ♡');
    return;
  }
  let i;
  do { i = Math.floor(Math.random() * INSPIRATIONS.length); } while (i === lastInspiration);
  lastInspiration = i;
  zhengwenInput.value = INSPIRATIONS[i];
  $('#char-now').textContent = String(zhengwenInput.value.length);
  zhengwenInput.focus();
});

submitBtn.addEventListener('click', async () => {
  if (submitting) return;
  const myname = mynameInput.value.trim();
  const youname = younameInput.value.trim();
  const zhengwen = zhengwenInput.value.trim().replace(/\n/g, '<br>');
  if (!myname || !youname || !zhengwen) {
    showAlert('信息都填写了嘛？( •̀ω•́ )✧');
    return;
  }
  const record = { from: myname, to: youname, data: zhengwen, createdAt: new Date().toISOString() };


  submitting = true;
  submitBtn.disabled = true;
  submitBtn.textContent = '正在寄出…';
  try {
    const res = await fetch(`${API_BASE}/bbq`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: myname, to: youname, data: zhengwen }),
    });
    const result = await res.json();
    if (result.success) {
      messages.unshift(record);
      batchIndex = 0; loadFailed = false;
      closeCompose(true); renderBatch(true);
      burstHearts(window.innerWidth / 2, window.innerHeight / 2, 16);
      showMessage('已把心意挂上星空啦 (｡♥ᴗ♥｡)');
    } else if (result.sensitive) {
      showAlert(result.message || '这句话里好像有不太合适的内容，改一改再寄吧。');
    } else {
      throw new Error('submit failed');
    }
  } catch (_) {
    showAlert('出错啦！请重试哦 (✖人✖)');
  } finally {
    submitting = false;
    submitBtn.disabled = false;
    submitBtn.textContent = '♥ 寄出去';
  }
});

/* ---------------- 加载留言 ---------------- */
async function loadMessages() {
  loadFailed = false;
  try {
    {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 10000);
      const res = await fetch(`${API_BASE}/bbq`, { signal: ctrl.signal });
      clearTimeout(timer);
      const result = await res.json();
      if (!result || !Array.isArray(result.data)) throw new Error('bad response');
      messages = result.data;
    }
  } catch (err) {
    console.error('加载留言失败', err);
    messages = [];
    loadFailed = true;
  }
  batchIndex = 0;
  renderBatch(true);
  hideLoading();
}

let loadingHidden = false;
function hideLoading() {
  if (loadingHidden) return;
  loadingHidden = true;
  const loading = $('#loading');
  loading.classList.add('hide');
  setTimeout(() => loading.remove(), 700);
}
setTimeout(hideLoading, 4500); /* 接口再慢也不一直挡着页面 */

/* ---------------- 导航菜单：悬停展开，点击也可切换 ---------------- */
const navWrap = $('#nav-wrap');
const navToggle = $('#nav-toggle');
function setNavOpen(open) {
  navWrap.classList.toggle('open', open);
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? '收起菜单' : '展开菜单');
}
navToggle.addEventListener('click', () => {
  setNavOpen(!navWrap.classList.contains('open'));
});
document.addEventListener('pointerdown', (e) => {
  if (navWrap.classList.contains('open') && !navWrap.contains(e.target)) setNavOpen(false);
});

/* ---------------- 音乐 ---------------- */
const audio = $('#background-music');
const musicSwitch = $('#music-switch');
let isPlaying = false;
function syncMusicState() {
  isPlaying = !audio.paused && !audio.ended;
  musicSwitch.classList.toggle('playing', isPlaying);
  musicSwitch.setAttribute('aria-pressed', String(isPlaying));
}
['play', 'pause', 'ended'].forEach((ev) => audio.addEventListener(ev, syncMusicState));
function spawnMusicParticles() {
  if (REDUCED_MOTION) return;
  const r = musicSwitch.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  ['♪', '♥', '♫', '♡', '♪'].forEach((ch, i) => {
    const h = document.createElement('span');
    h.className = 'burst-heart';
    h.textContent = ch;
    h.style.cssText = `left:${cx}px;top:${cy}px;font-size:${rand(11, 17)}px;` +
      `color:${HEART_COLORS[i % HEART_COLORS.length]};` +
      `--dx:${rand(-52, 52)}px;--dy:${rand(-96, -52)}px;--spin:${rand(-50, 50)}deg`;
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 1050);
  });
}
musicSwitch.addEventListener('click', async () => {
  try {
    if (audio.paused) {
      await audio.play();
      //showMessage('♪ 告白气球 · 钢琴版');
    } else {
      audio.pause();
    }
    spawnMusicParticles();
  } catch (_) {
    syncMusicState();
    showMessage('音乐没能播放，再点一次试试 ♪');
  }
});

/* ---------------- 其他 ---------------- */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeCompose(false); closeReader(); hideAlert(); setNavOpen(false);
  }
  if (e.key === 'F12') {
    showMessage('别 F12 啦，关心一下身边的女孩子吧 ( •̀ω•́ )✧');
    e.preventDefault();
  }
});
let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => renderBatch(false), 260);
});

buildSky();
loadMessages();
