/* 子页面共用脚本（v360）：深浅色切换 + 移动端导航菜单。
 * 与首页内联脚本同一套逻辑，抽出来避免每个内容页各抄一份。 */
(function () {
  var root = document.documentElement, btn = document.getElementById('themeBtn');
  try {
    var saved = localStorage.getItem('wc-theme');
    if (saved) root.setAttribute('data-theme', saved);
  } catch (e) {}
  btn && btn.addEventListener('click', function () {
    var dark = root.getAttribute('data-theme') === 'dark' ||
      ((!root.getAttribute('data-theme') || root.getAttribute('data-theme') === 'auto') &&
        matchMedia('(prefers-color-scheme: dark)').matches);
    var next = dark ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('wc-theme', next); } catch (e) {}
  });

  var menuBtn = document.getElementById('menuBtn'), navLinks = document.getElementById('navLinks');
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
      if (window.innerWidth > 760) closeMenu();
    });
  }
})();
