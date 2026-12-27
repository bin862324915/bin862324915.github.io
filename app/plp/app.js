/* ============================================================
   漂流瓶 · 月下大海
   接口与原页面一致：GET/POST https://apps.950220.xyz/api/plp
   GET  -> { success, data: [{ id, name, data, createdAt }] }（随机一条）
   POST -> { name, data }，含敏感词时返回 { success:false, sensitive:true, message }
   ============================================================ */
(function () {
  'use strict';

  var API = 'https://apps.950220.xyz/api/plp';
  var NAME_MAX = 12;    // 昵称字数上限（想改直接改这里）
  var DATA_MAX = 300;   // 内容字数上限

  var $ = function (id) { return document.getElementById(id); };
  var pickBtn = $('pickBtn'), pickBtnText = $('pickBtnText');
  var throwBtn = $('throwBtn');
  var letterOverlay = $('letterOverlay'), formOverlay = $('formOverlay');
  var toastEl = $('toast');
  var lastId = null;      // 上次捞到的瓶子 id，避免连续捞到同一个
  var picking = false, submitting = false;
  var toastTimer = null;

  /* ---------- 星星 & 流星 ---------- */
  var starsBox = $('stars');
  for (var i = 0; i < 130; i++) {
    var s = document.createElement('span');
    s.className = 'star';
    var size = (Math.random() * 2.2 + 1).toFixed(1);
    s.style.width = s.style.height = size + 'px';
    s.style.left = (Math.random() * 100) + '%';
    s.style.top = (Math.random() * 100) + '%';
    s.style.setProperty('--d', (2.2 + Math.random() * 3.4).toFixed(2) + 's');
    s.style.animationDelay = (-Math.random() * 4).toFixed(2) + 's';
    starsBox.appendChild(s);
  }
  /* 流星：最初那道干净的白色光痕样式，随机时刻出现，
     长短不一，偶尔一口气来两三颗。 */
  var meteors = $('meteors');
  function spawnMeteor() {
    if (meteors.childElementCount >= 5) return;
    var m = document.createElement('span');
    m.className = 'shooting-star';
    var len = 80 + Math.random() * 190;              // 80–270px，有长有短
    m.style.width = len.toFixed(0) + 'px';
    m.style.top = (4 + Math.random() * 30) + '%';
    m.style.left = (42 + Math.random() * 54) + '%';
    m.style.setProperty('--dist', (30 + len / 7).toFixed(0) + 'vw');
    m.style.setProperty('--dur', (1 + len / 260).toFixed(2) + 's');
    m.addEventListener('animationend', function () { m.remove(); });
    meteors.appendChild(m);
  }
  (function scheduleMeteor() {
    setTimeout(function () {
      spawnMeteor();
      if (Math.random() < 0.35) setTimeout(spawnMeteor, 180 + Math.random() * 420);
      if (Math.random() < 0.15) setTimeout(spawnMeteor, 500 + Math.random() * 700);
      scheduleMeteor();
    }, 1800 + Math.random() * 4600);
  })();
  setTimeout(spawnMeteor, 900); // 开场先来一颗

  /* ---------- 随海水漂流的瓶子 ----------
     不断有新瓶子从一侧漂入，漂过整个海面后消失；
     远处（靠上）的瓶子小而淡、漂得慢，近处的大而清晰。 */
  var driftSea = $('driftSea');
  var MAX_DRIFT = 7;
  function spawnDriftBottle(startProgress) {
    if (driftSea.childElementCount >= MAX_DRIFT) return;
    var depth = Math.random();                        // 0=远海 1=近岸
    var reverse = Math.random() < 0.22;
    var el = document.createElement('div');
    el.className = 'drift-bottle' + (reverse ? ' reverse' : '');
    el.style.bottom = (4 + depth * 27) + '%';         // 海面范围内
    el.style.width = (16 + depth * 30).toFixed(0) + 'px';
    el.style.zIndex = String(1 + Math.round(depth * 3));
    el.style.setProperty('--alpha', (0.45 + depth * 0.5).toFixed(2));
    var travel = 95 - depth * 48 + Math.random() * 22; // 近的漂得快些
    el.style.setProperty('--travel', travel.toFixed(1) + 's');
    if (startProgress) {
      // 开场已在海上的瓶子：用负延迟让它直接出现在海面中间
      el.style.animationDelay = (-travel * startProgress).toFixed(1) + 's';
    }
    var bob = document.createElement('span');
    bob.className = 'bob';
    bob.style.setProperty('--bob', (3.8 + Math.random() * 3).toFixed(2) + 's');
    // 斜躺在水面上漂：接近横躺，瓶口朝漂流方向，左右摇晃
    var tilt = (54 + Math.random() * 30) * (reverse ? -1 : 1);
    bob.style.setProperty('--tilt', tilt.toFixed(1) + 'deg');
    bob.style.setProperty('--rock', (6 + Math.random() * 7).toFixed(1) + 'deg');
    bob.style.animationDelay = (-Math.random() * 4).toFixed(2) + 's';
    bob.innerHTML = '<svg viewBox="0 0 60 110" aria-hidden="true"><use href="#bottleShape"/></svg>';
    el.appendChild(bob);
    el.addEventListener('animationend', function () {
      el.remove();
      setTimeout(function () { spawnDriftBottle(0); }, 600 + Math.random() * 2600);
    });
    driftSea.appendChild(el);
  }
  // 开场海面上已经漂着几只，之后源源不断
  [0.12, 0.34, 0.52, 0.71, 0.88].forEach(function (p) { spawnDriftBottle(p); });
  (function scheduleDrift() {
    setTimeout(function () {
      spawnDriftBottle(0);
      scheduleDrift();
    }, 4200 + Math.random() * 5200);
  })();

  /* ---------- 海面碎光 ---------- */
  var sparkles = $('seaSparkles');
  for (var k = 0; k < 110; k++) {
    var sp = document.createElement('span');
    sp.className = 'sparkle';
    // 越靠近月亮光路（右侧）越密越亮，其余海面稀疏分布
    var nearMoon = Math.random() < 0.45;
    sp.style.left = (nearMoon ? 68 + Math.random() * 22 : Math.random() * 100) + '%';
    sp.style.top = (4 + Math.random() * 92) + '%';
    sp.style.width = (8 + Math.random() * 30).toFixed(0) + 'px';
    sp.style.setProperty('--d', (2 + Math.random() * 3.6).toFixed(2) + 's');
    sp.style.setProperty('--a', (nearMoon ? 0.65 + Math.random() * 0.35
                                          : 0.25 + Math.random() * 0.45).toFixed(2));
    sp.style.animationDelay = (-Math.random() * 5).toFixed(2) + 's';
    sparkles.appendChild(sp);
  }

  /* ---------- 鼠标视差：整个场景轻轻跟着动，像站在海边 ---------- */
  var reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reducedMotion && window.matchMedia && window.matchMedia('(hover:hover)').matches) {
    var tx = 0, ty = 0, cx = 0, cy = 0;
    document.addEventListener('pointermove', function (e) {
      tx = (e.clientX / window.innerWidth - 0.5) * -14;
      ty = (e.clientY / window.innerHeight - 0.5) * -9;
    });
    (function parallaxLoop() {
      cx += (tx - cx) * 0.045;
      cy += (ty - cy) * 0.045;
      document.documentElement.style.setProperty('--px', cx.toFixed(2) + 'px');
      document.documentElement.style.setProperty('--py', cy.toFixed(2) + 'px');
      requestAnimationFrame(parallaxLoop);
    })();
  }

  /* ---------- 右上角导航（同表白墙：悬停展开，点击也可切换） ---------- */
  var navWrap = $('navWrap'), navToggle = $('navToggle');
  function setNavOpen(open) {
    navWrap.classList.toggle('open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? '收起菜单' : '展开菜单');
  }
  navToggle.addEventListener('click', function () {
    setNavOpen(!navWrap.classList.contains('open'));
  });
  document.addEventListener('pointerdown', function (e) {
    if (navWrap.classList.contains('open') && !navWrap.contains(e.target)) setNavOpen(false);
  });

  /* ---------- Toast ---------- */
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 3200);
  }

  /* ---------- 弹窗开关 ---------- */
  function openOverlay(overlay) {
    overlay.hidden = false;
    var focusable = overlay.querySelector('input, textarea, button:not(.close-btn)');
    if (focusable) setTimeout(function () { focusable.focus(); }, 60);
  }
  function closeOverlay(overlay) {
    var card = overlay.querySelector('.letter');
    card.classList.add('closing');
    setTimeout(function () {
      overlay.hidden = true;
      card.classList.remove('closing');
    }, 360);
  }
  [letterOverlay, formOverlay].forEach(function (overlay) {
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeOverlay(overlay);
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    setNavOpen(false);
    if (!letterOverlay.hidden) closeOverlay(letterOverlay);
    if (!formOverlay.hidden) closeOverlay(formOverlay);
  });
  $('letterClose').addEventListener('click', function () { closeOverlay(letterOverlay); });
  $('throwBackBtn').addEventListener('click', function () {
    closeOverlay(letterOverlay);
    toast('瓶子丢回海里啦，愿它漂向下一个有缘人 🌊');
  });
  $('formClose').addEventListener('click', function () { closeOverlay(formOverlay); });
  $('formCancel').addEventListener('click', function () { closeOverlay(formOverlay); });

  /* ---------- 捞一个 ---------- */
  function fetchBottle() {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 10000);
    return fetch(API, ctrl ? { signal: ctrl.signal } : {})
      .then(function (r) { return r.json(); })
      .then(function (json) {
        clearTimeout(timer);
        if (!json || !json.success || !json.data || !json.data.length) return null;
        return json.data[0];
      })
      .catch(function (err) { clearTimeout(timer); throw err; });
  }

  function showLetter(bottle) {
    // 全部用 textContent 赋值，瓶子内容里的 HTML 不会被执行
    $('letterName').textContent = bottle.name || '无名旅人';
    $('letterBody').textContent = bottle.data || '';
    $('letterSign').textContent = '—— ' + (bottle.name || '无名旅人');
    $('letterDate').textContent = bottle.createdAt ? ('漂流于 ' + bottle.createdAt) : '';
    openOverlay(letterOverlay);
  }

  function pick() {
    if (picking) return;
    picking = true;
    pickBtn.disabled = true;
    pickBtnText.textContent = '正在打捞…';
    var started = Date.now();

    // 若捞到和上次同一个，最多再换两次（海里瓶子太少时就接受）
    function attempt(left) {
      return fetchBottle().then(function (bottle) {
        if (bottle && bottle.id === lastId && left > 0) return attempt(left - 1);
        return bottle;
      });
    }

    attempt(2).then(function (bottle) {
      // 至少让打捞状态停留一会儿，不至于一闪而过
      var wait = Math.max(0, 850 - (Date.now() - started));
      setTimeout(function () {
        picking = false;
        pickBtn.disabled = false;
        pickBtnText.textContent = '捞一个';
        if (!bottle) {
          toast('海面静悄悄的，暂时没捞到瓶子，再试一次吧');
          return;
        }
        lastId = bottle.id;
        showLetter(bottle);
      }, wait);
    }).catch(function () {
      picking = false;
      pickBtn.disabled = false;
      pickBtnText.textContent = '捞一个';
      toast('海浪有点大，连接失败了，稍后再试试');
    });
  }
  pickBtn.addEventListener('click', pick);
  $('pickAgainBtn').addEventListener('click', function () {
    closeOverlay(letterOverlay);
    setTimeout(pick, 380);
  });

  /* ---------- 扔一个 ---------- */
  var nameInput = $('nameInput'), dataInput = $('dataInput');
  var nameCounter = $('nameCounter'), dataCounter = $('dataCounter');
  nameInput.maxLength = NAME_MAX;
  dataInput.maxLength = DATA_MAX;

  try {
    var savedName = localStorage.getItem('plp-name');
    if (savedName) nameInput.value = savedName;
  } catch (e) { /* 隐私模式下忽略 */ }

  function updateCounter(input, counter, max) {
    counter.textContent = input.value.length + ' / ' + max;
    counter.classList.toggle('over', input.value.length >= max);
  }
  function refreshCounters() {
    updateCounter(nameInput, nameCounter, NAME_MAX);
    updateCounter(dataInput, dataCounter, DATA_MAX);
  }
  nameInput.addEventListener('input', refreshCounters);
  dataInput.addEventListener('input', refreshCounters);
  refreshCounters();

  throwBtn.addEventListener('click', function () { openOverlay(formOverlay); });

  function markInvalid(input) {
    var field = input.closest('.field');
    field.classList.remove('invalid');
    void field.offsetWidth;
    field.classList.add('invalid');
    input.focus();
  }


  /* ---------- 扔瓶入海：自然抛物线 ----------
     真抛体运动：水平方向匀速（带一点透视减速），垂直方向
     初速度向上 + 重力下落，顶点位置由起落高度自动解出；
     瓶子越飞越远越小，缓缓转到斜躺姿态，落进海平线附近
     溅起水花。每次落点和时长都略有不同。 */
  function splashAt(x, y) {
    var box = document.createElement('div');
    box.className = 'splash';
    box.style.left = x + 'px';
    box.style.top = y + 'px';
    for (var r = 0; r < 3; r++) {
      var ring = document.createElement('span');
      ring.className = 'ring';
      ring.style.animationDelay = (r * 0.16) + 's';
      box.appendChild(ring);
    }
    for (var d = 0; d < 12; d++) {
      var drop = document.createElement('span');
      drop.className = 'drop';
      drop.style.setProperty('--dx', ((Math.random() - 0.5) * 92).toFixed(0) + 'px');
      drop.style.setProperty('--up', (14 + Math.random() * 30).toFixed(0) + 'px');
      drop.style.animationDelay = (Math.random() * 0.08) + 's';
      box.appendChild(drop);
    }
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 1700);
  }

  function throwBottleAnimation(onSplash) {
    var fly = $('flyingBottle');
    if (reducedMotion) { onSplash(); return; }
    var W = window.innerWidth, H = window.innerHeight;
    var x0 = W * 0.50, y0 = H * 0.84;                    // 出手点：画面下方
    var dir = Math.random() < 0.5 ? -1 : 1;              // 随机往左或往右扔
    var x1 = x0 + dir * W * (0.15 + Math.random() * 0.19); // 落点：海平线附近远方
    var y1 = H * (0.562 + Math.random() * 0.034);
    var yApex = H * (0.27 + Math.random() * 0.06);       // 抛物线顶点高度
    var flightMs = 1580 + Math.random() * 280;
    var windupMs = 170;                                  // 出手前先往下蓄势
    // 由上升/下落高度解出顶点出现的时刻，保证落点精确
    var rise = y0 - yApex, fall = y1 - yApex;
    var uApex = Math.sqrt(rise) / (Math.sqrt(rise) + Math.sqrt(fall));
    var b = rise / (uApex * uApex);                      // y = y0 - 2b·uApex·u + b·u²
    var start = null;

    function frame(now) {
      if (start === null) start = now;
      var t = now - start;
      if (t < windupMs) {
        var w = t / windupMs;
        var dip = Math.sin(w * Math.PI) * 16;
        fly.style.opacity = String(Math.min(1, w * 2.4));
        fly.style.transform =
          'translate(' + (x0 - 29) + 'px,' + (y0 - 53 + dip) + 'px)' +
          ' rotate(' + (dir * (-14 - Math.sin(w * Math.PI) * 13)) + 'deg) scale(1.04)';
        requestAnimationFrame(frame);
        return;
      }
      var u = Math.min(1, (t - windupMs) / flightMs);
      var x = x0 + (x1 - x0) * (1 - Math.pow(1 - u, 1.28));   // 透视：越远越慢
      var y = y0 - 2 * b * uApex * u + b * u * u;             // 重力抛物线
      var scale = Math.exp(-1.85 * Math.pow(u, 1.55));        // 1 → 约 0.16
      var ease = u * u * (3 - 2 * u);
      var rot = dir * (-14 + 82 * ease) + Math.sin(u * 9) * 3.2 * (1 - u);
      fly.style.opacity = u > 0.965 ? String((1 - u) / 0.035) : '1';
      fly.style.transform =
        'translate(' + (x - 29 * scale) + 'px,' + (y - 53 * scale) + 'px)' +
        ' rotate(' + rot.toFixed(1) + 'deg) scale(' + scale.toFixed(3) + ')';
      if (u < 1) {
        requestAnimationFrame(frame);
      } else {
        fly.style.opacity = '0';
        splashAt(x1, y1);
        onSplash();
      }
    }
    requestAnimationFrame(frame);
  }

  $('throwForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (submitting) return;
    var name = nameInput.value.trim();
    var data = dataInput.value.trim();
    if (!name) { markInvalid(nameInput); toast('先写个昵称吧，让捞到的人知道是谁'); return; }
    if (!data) { markInvalid(dataInput); toast('瓶子里总得装点话再扔呀'); return; }

    submitting = true;
    var submitBtn = $('submitBtn');
    submitBtn.disabled = true;
    $('submitBtnText').textContent = '正在扔…';

    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name, data: data })
    })
      .then(function (r) { return r.json(); })
      .then(function (json) {
        submitting = false;
        submitBtn.disabled = false;
        $('submitBtnText').textContent = '扔进大海';
        if (json && json.success) {
          try { localStorage.setItem('plp-name', name); } catch (err) {}
          dataInput.value = '';
          refreshCounters();
          closeOverlay(formOverlay);
          setTimeout(function () {
            throwBottleAnimation(function () {
              toast('漂流瓶已扔进大海，愿它被温柔的人捞起 🍾');
            });
          }, 320);
        } else {
          // 敏感词等情况直接展示后端返回的提示
          toast((json && json.message) || '提交失败，再试一次吧');
        }
      })
      .catch(function () {
        submitting = false;
        submitBtn.disabled = false;
        $('submitBtnText').textContent = '扔进大海';
        toast('海浪有点大，连接失败了，稍后再试试');
      });
  });

  /* ---------- 背景音乐：打开页面自动播放 ----------
     浏览器普遍禁止带声音自动播放：先直接尝试，
     若被拦截，则在访客第一次点击/按键/触摸页面任意处时自动开始，
     无需专门去点音乐按钮。手动暂停后不再自动恢复。 */
  var bgm = $('bgm'), musicBtn = $('musicBtn');
  var userPaused = false;
  bgm.volume = 0.75;
  function syncMusicBtn() {
    var playing = !bgm.paused;
    musicBtn.classList.toggle('playing', playing);
    musicBtn.setAttribute('aria-pressed', String(playing));
    musicBtn.setAttribute('aria-label', playing ? '暂停背景音乐' : '播放背景音乐');
  }
  bgm.addEventListener('play', syncMusicBtn);
  bgm.addEventListener('pause', syncMusicBtn);
  bgm.addEventListener('error', syncMusicBtn);

  function tryAutoplay() {
    if (userPaused || !bgm.paused) return;
    var p = bgm.play();
    if (p && p.catch) p.catch(function () { /* 被浏览器拦截，等第一次互动 */ });
  }
  tryAutoplay();
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (e.target === musicBtn || musicBtn.contains(e.target)) return;
      tryAutoplay();
    }, { passive: true });
  });

  musicBtn.addEventListener('click', function () {
    if (bgm.paused) {
      userPaused = false;
      bgm.play().catch(function () {
        toast('音乐暂时放不出来，可能是外链失效了');
      });
    } else {
      userPaused = true;
      bgm.pause();
    }
  });
})();
