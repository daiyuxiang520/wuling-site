/* 全站公共交互脚本：深浅色切换（含日月图标同步）、移动端导航、统一复制与 Toast、吸底条 */
(function () {
  var root = document.documentElement;
  var themeBtn = document.getElementById('themeBtn');

  var SUN_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>';
  var MOON_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.4 14.6A8.5 8.5 0 0 1 9.4 3.6a8.5 8.5 0 1 0 11 11z"/></svg>';

  function isDark() {
    var t = root.getAttribute('data-theme');
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function syncThemeBtn() {
    if (!themeBtn) return;
    var dark = isDark();
    themeBtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    themeBtn.setAttribute('aria-label', dark ? '切换至浅色外观' : '切换至深色外观');
    themeBtn.setAttribute('title', dark ? '切换至浅色外观' : '切换至深色外观');
    if (themeBtn.querySelector('svg')) {
      themeBtn.innerHTML = dark ? SUN_SVG : MOON_SVG;
    }
  }

  try {
    var saved = localStorage.getItem('wc-theme');
    if (saved === 'dark' || saved === 'light' || saved === 'auto') {
      root.setAttribute('data-theme', saved);
    }
  } catch (e) {}
  syncThemeBtn();

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', syncThemeBtn);
  }

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('wc-theme', next); } catch (e) {}
      syncThemeBtn();
    });
  }

  /* 移动端导航抽屉 */
  var menuBtn = document.getElementById('menuBtn');
  var navLinks = document.getElementById('navLinks');
  if (menuBtn && navLinks) {
    var closeMenu = function () {
      navLinks.classList.remove('open');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.setAttribute('aria-label', '打开导航菜单');
    };
    menuBtn.addEventListener('click', function () {
      var open = navLinks.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
    });
    navLinks.addEventListener('click', function (e) {
      if (e.target && e.target.tagName === 'A') closeMenu();
    });
    document.addEventListener('click', function (e) {
      if (!navLinks.classList.contains('open')) return;
      if (navLinks.contains(e.target) || menuBtn.contains(e.target)) return;
      closeMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMenu();
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 860) closeMenu();
    });
  }

  /* 全局 Toast 与统一复制处理（兼容 data-copy 与 data-target） */
  var toastEl = null;
  var toastTimer = null;
  function showToast(text) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'wc-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
    }, 1500);
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('.copy') : null;
    if (!btn) return;
    var val = '';
    if (btn.hasAttribute('data-copy')) {
      val = btn.getAttribute('data-copy') || '';
    } else if (btn.dataset && btn.dataset.target) {
      var target = document.getElementById(btn.dataset.target);
      if (target) val = target.textContent || '';
    }
    if (!val) return;
    var orig = btn.getAttribute('data-orig-label') || btn.textContent;
    btn.setAttribute('data-orig-label', orig);
    var done = function () {
      btn.textContent = '已复制';
      btn.classList.add('done');
      showToast('已复制到剪贴板');
      clearTimeout(btn.__copyTimer);
      btn.__copyTimer = setTimeout(function () {
        btn.textContent = btn.getAttribute('data-orig-label') || '复制';
        btn.classList.remove('done');
      }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(done).catch(function () {
        fallbackCopy(val);
        done();
      });
    } else {
      fallbackCopy(val);
      done();
    }
  });

  /* 移动端吸底条：滚动越过首屏后展示 */
  var dock = document.getElementById('dock');
  if (dock) {
    var onScroll = function () {
      var y = window.scrollY || document.documentElement.scrollTop;
      dock.classList.toggle('show', y > 480);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
})();
