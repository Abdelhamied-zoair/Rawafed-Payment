/* C4 Payments - shared layout: topbar, sidebar, drawer, menus, routing state */
(function () {
  'use strict';
  var C4 = window.C4;
  if (!C4 || C4.redirected) return;

  var Store = C4.Store;
  var UI = C4.UI;
  var Auth = C4.Auth;
  var icon = UI.icon;
  var esc = UI.escape;

  var me = Auth.get();
  var file = location.pathname.split('/').pop() || 'index.html';
  var query = C4.parseQuery(location.search);
  var isAdmin = C4.canManageUsers(me.role);
  var isApprover = me.role === 'approver';
  var isSupplier = me.role === 'user';
  var safeLanding = isAdmin ? 'home.html' : 'search-requests.html?status=pending';

  var shell = document.getElementById('shell');
  var content = document.getElementById('content');
  if (!shell || !content) return;

  /* ---------- Denied state ---------- */
  if (C4.denied) {
    content.innerHTML =
      '<div class="page"><div class="panel denied">' +
      '<div class="denied-icon">' + icon('shield-halved') + '</div>' +
      '<h1>لا تملك صلاحية الوصول إلى هذه الصفحة</h1>' +
      '<p>لا يملك دورك صلاحية هذه الصفحة. يمكنك المتابعة إلى طلبات الدفع المسموح بها.</p>' +
      '<div class="page-actions center"><a class="btn btn-primary" href="' + safeLanding + '">' + icon('receipt') + ' طلبات الدفع</a></div>' +
      '</div></div>';
    renderFooterYear();
    return;
  }

  /* ---------- Active route id ---------- */
  function activeId() {
    switch (file) {
      case 'search-requests.html':
        return ['pending', 'accepted', 'cancel'].indexOf(query.status) >= 0 ? query.status : 'requests';
      case 'report.html':
        return query.view === 'notifications' ? 'report-notif' : query.view === 'notes' ? 'report-notes' : 'report';
      case 'add-payment.html': return 'add-payment';
      case 'add-supplier.html': return 'add-supplier';
      case 'search-suppliers.html': return 'suppliers';
      case 'history.html': return 'history';
      case 'settings.html': return 'settings';
      case 'users.html': return 'users';
      default: return 'home';
    }
  }

  var active = activeId();
  var pendingCount = Store.payments().filter(function (p) {
    var owned = String(p.ownerEmail || p.createdBy || '').toLowerCase() === String(me.email || '').toLowerCase() ||
      (!!me.supplierId && String(p.supplierId) === String(me.supplierId));
    return p.status === 'pending' && (me.role !== 'user' || owned);
  }).length;
  var unread = Store.unreadCount();

  function navItem(id, href, label, iconName, extra) {
    var e = extra || {};
    var isActive = id === active;
    return '<a class="nav-link" href="' + href + '"' + (isActive ? ' aria-current="page"' : '') + '>' +
      '<span class="nav-icon">' + icon(iconName) + '</span><span>' + esc(label) + '</span>' +
      (e.count ? '<span class="nav-count' + (e.countClass ? ' ' + e.countClass : '') + '">' + e.count + '</span>' : '') +
      '</a>';
  }

  var navHtml;
  if (isSupplier) {
    navHtml = '<div class="nav-group"><p class="nav-label">طلبات المورد</p>' +
      navItem('add-payment', 'add-payment.html', 'إنشاء طلب دفعة', 'file-circle-plus') +
      navItem('pending', 'search-requests.html?status=pending', 'الطلبات المعلقة', 'clock', { count: pendingCount, countClass: 'nav-count--warn' }) +
      navItem('cancel', 'search-requests.html?status=cancel', 'الطلبات المرفوضة', 'circle-xmark', { countClass: 'icon-err' }) +
      '</div>';
  } else if (isApprover) {
    navHtml = '<div class="nav-group"><p class="nav-label">مراجعة الدفعات</p>' +
      navItem('pending', 'search-requests.html?status=pending', 'الطلبات المعلقة', 'clock', { count: pendingCount, countClass: 'nav-count--warn' }) +
      navItem('requests', 'search-requests.html', 'كل الطلبات', 'receipt') +
      navItem('accepted', 'search-requests.html?status=accepted', 'المعتمدة', 'circle-check') +
      navItem('cancel', 'search-requests.html?status=cancel', 'المرفوضة', 'circle-xmark') +
      '</div>';
  } else {
    navHtml =
      '<div class="nav-group"><p class="nav-label">عام</p>' +
        navItem('home', 'home.html', 'لوحة التحكم', 'house') +
      '</div>' +
      '<div class="nav-group"><p class="nav-label">العمليات</p>' +
        navItem('add-payment', 'add-payment.html', 'طلب دفعة جديد', 'file-circle-plus') +
        navItem('add-supplier', 'add-supplier.html', 'إضافة مورد', 'user-plus') +
      '</div>' +
      '<div class="nav-group"><p class="nav-label">المدفوعات</p>' +
        navItem('requests', 'search-requests.html', 'كل الطلبات', 'receipt') +
        navItem('pending', 'search-requests.html?status=pending', 'المعلقة', 'clock', { count: pendingCount, countClass: 'nav-count--warn' }) +
        navItem('accepted', 'search-requests.html?status=accepted', 'المكتملة', 'circle-check') +
        navItem('cancel', 'search-requests.html?status=cancel', 'المرفوضة', 'circle-xmark') +
        navItem('history', 'history.html', 'سجل النشاط', 'clock-rotate-left') +
      '</div>' +
      '<div class="nav-group"><p class="nav-label">الموردون</p>' +
        navItem('suppliers', 'search-suppliers.html', 'دليل الموردين', 'truck') +
      '</div>' +
      '<div class="nav-group"><p class="nav-label">التحليلات</p>' +
        navItem('report', 'report.html', 'التقارير', 'chart-pie') +
        navItem('report-notif', 'report.html?view=notifications', 'الإشعارات', 'bell', { count: unread, countClass: 'nav-count--err' }) +
        navItem('report-notes', 'report.html?view=notes', 'ملاحظات الموردين', 'note-sticky') +
      '</div>' +
      (isAdmin ? '<div class="nav-group"><p class="nav-label">الإدارة</p>' +
        navItem('users', 'users.html', 'المستخدمون', 'users') +
        navItem('settings', 'settings.html', 'الإعدادات', 'gear') +
      '</div>' : '');
  }

  var sidebar =
    '<aside class="sidebar" id="sidebar" aria-label="القائمة الجانبية">' +
    '<div class="sidebar-scroll">' + navHtml + '</div>' +
    '<div class="sidebar-foot">' +
      '<div class="side-user">' + UI.avatar(me.name) +
        '<div class="side-user-meta"><strong>' + esc(me.name) + '</strong><span>' + esc(C4.ROLE_LABELS[me.role]) + '</span></div>' +
      '</div>' +
      '<button type="button" class="btn btn-ghost btn-block side-logout" data-logout>' + icon('right-from-bracket') + ' تسجيل الخروج</button>' +
    '</div></aside>';

  var isDark = C4.Theme.isDark();
  var topbar =
    '<header class="topbar" id="topbar">' +
    '<button type="button" class="icon-btn nav-toggle" id="sidebarToggle" aria-label="فتح القائمة الجانبية" aria-expanded="true" aria-controls="sidebar">' + icon('bars') + '</button>' +
    '<a class="brand" href="' + safeLanding + '" aria-label="روافد | Rawafed">' +
      '<span class="brand-mark" aria-hidden="true">ر</span>' +
      '<span class="brand-text"><strong>روافد</strong><small>Rawafed · المدفوعات والموردون</small></span>' +
    '</a>' +
    (isAdmin ? '<form class="topbar-search" role="search" action="search-requests.html" method="get">' +
      icon('magnifying-glass', 'search-icon') +
      '<input type="search" name="q" class="search-input" placeholder="ابحث في الطلبات أو المشاريع…" aria-label="بحث عام في الطلبات" autocomplete="off">' +
    '</form>' : '') +
    '<div class="topbar-actions">' +
      '<button type="button" class="icon-btn" id="themeToggle" aria-label="' + (isDark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن') + '" title="تبديل الوضع">' + icon(isDark ? 'sun' : 'moon') + '</button>' +
      '<div class="menu-wrap">' +
        '<button type="button" class="icon-btn" id="notifBtn" aria-label="الإشعارات" aria-haspopup="true" aria-expanded="false" aria-controls="notifMenu">' +
          icon('bell') + '<span class="badge-dot"' + (unread ? '' : ' hidden') + ' id="notifBadge">' + unread + '</span>' +
        '</button>' +
        '<div class="menu-pop menu-notif" id="notifMenu" hidden></div>' +
      '</div>' +
      '<div class="menu-wrap">' +
        '<button type="button" class="user-btn" id="userBtn" aria-haspopup="true" aria-expanded="false" aria-controls="userMenu" aria-label="قائمة المستخدم">' +
          UI.avatar(me.name) +
          '<span class="user-meta"><strong>' + esc(me.name) + '</strong><span>' + esc(C4.ROLE_LABELS[me.role]) + '</span></span>' +
          icon('chevron-down', 'chevron') +
        '</button>' +
        '<div class="menu-pop menu-user" id="userMenu" hidden></div>' +
      '</div>' +
    '</div></header>';

  content.insertAdjacentHTML('beforebegin', topbar + sidebar);

  var toggleBtn = document.getElementById('sidebarToggle');
  var backdrop = document.getElementById('drawerBackdrop');
  var drawerQuery = window.matchMedia('(max-width: 1023px)');

  /* ---------- Sidebar state ---------- */
  var STORE_KEY = 'c4_sidebar';
  function getPref() { try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; } }
  function setPref(v) { try { localStorage.setItem(STORE_KEY, v); } catch (e) { /* ignore */ } }

  function isDrawer() { return drawerQuery.matches; }
  function isDrawerOpen() { return shell.classList.contains('drawer-open'); }
  function isCollapsed() { return shell.classList.contains('is-collapsed'); }

  function syncToggle() {
    var open = isDrawer() ? isDrawerOpen() : !isCollapsed();
    toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggleBtn.setAttribute('aria-label', open ? 'إغلاق القائمة الجانبية' : 'فتح القائمة الجانبية');
    toggleBtn.innerHTML = open && !isDrawer() ? icon('xmark') : icon('bars');
  }

  function setCollapsed(v) {
    shell.classList.toggle('is-collapsed', !!v);
    if (!isDrawer()) setPref(v ? 'collapsed' : 'open');
    syncToggle();
  }

  function setDrawer(open) {
    shell.classList.toggle('drawer-open', !!open);
    if (backdrop) backdrop.hidden = !open;
    document.body.classList.toggle('drawer-locked', !!open);
    syncToggle();
  }

  if (!isDrawer() && getPref() === 'collapsed') shell.classList.add('is-collapsed');
  syncToggle();

  toggleBtn.addEventListener('click', function () {
    if (isDrawer()) setDrawer(!isDrawerOpen());
    else setCollapsed(!isCollapsed());
  });

  if (backdrop) backdrop.addEventListener('click', function () { setDrawer(false); });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (isDrawerOpen()) setDrawer(false);
      closeMenus();
    }
  });

  window.addEventListener('resize', function () {
    if (!isDrawer() && isDrawerOpen()) setDrawer(false);
    syncToggle();
  });

  /* ---------- Menus ---------- */
  function closeMenus() {
    ['notifMenu', 'userMenu'].forEach(function (id) {
      var m = document.getElementById(id);
      if (m && !m.hidden) m.hidden = true;
    });
    ['notifBtn', 'userBtn'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }

  function toggleMenu(btnId, menuId) {
    var btn = document.getElementById(btnId);
    var menu = document.getElementById(menuId);
    var willOpen = menu.hidden;
    closeMenus();
    if (willOpen) { menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
  }

  document.addEventListener('click', function (e) {
    if (!e.target.closest('.menu-wrap')) closeMenus();
  });

  /* Notifications menu */
  var notifMenu = document.getElementById('notifMenu');
  function renderNotifs() {
    var rows = C4.sortNewest(Store.notifications()).slice(0, 6);
    var body = rows.length ? rows.map(function (n) {
      return '<button type="button" class="notif-item' + (n.status !== 'read' ? ' is-unread' : '') + '" data-notif="' + esc(n.id) + '">' +
        '<span class="notif-dot" aria-hidden="true"></span>' +
        '<span class="notif-text"><strong>' + esc(n.title) + '</strong><small>' + esc(n.from) + ' · ' + esc(UI.formatDateTime(n.time)) + '</small></span>' +
        '</button>';
    }).join('') : '<p class="menu-empty">لا توجد إشعارات.</p>';
    notifMenu.innerHTML =
      '<div class="menu-pop-head"><strong>الإشعارات</strong>' +
      (unread ? '<button type="button" class="link-btn" data-mark-all>تحديد الكل كمقروء</button>' : '') + '</div>' +
      '<div class="notif-list">' + body + '</div>' +
      (isAdmin ? '<div class="menu-pop-foot"><a class="menu-link" href="report.html?view=notifications">عرض كل الإشعارات ' + icon('arrow-left') + '</a></div>' : '');
    notifMenu.querySelectorAll('[data-notif]').forEach(function (b) {
      b.addEventListener('click', function () {
        Store.markNotificationRead(b.getAttribute('data-notif'));
        b.classList.remove('is-unread');
        refreshBadges();
      });
    });
    var markAll = notifMenu.querySelector('[data-mark-all]');
    if (markAll) markAll.addEventListener('click', function () {
      Store.markAllNotificationsRead();
      renderNotifs();
      refreshBadges();
      UI.toast('تم تحديد كل الإشعارات كمقروءة', 'info');
    });
  }
  renderNotifs();
  if (document.getElementById('notifBtn')) document.getElementById('notifBtn').addEventListener('click', function () { toggleMenu('notifBtn', 'notifMenu'); });

  /* User menu */
  var userMenu = document.getElementById('userMenu');
  userMenu.innerHTML =
    '<div class="menu-user-head">' + UI.avatar(me.name) +
      '<div class="side-user-meta"><strong>' + esc(me.name) + '</strong><span>' + esc(me.email) + '</span></div>' +
    '</div>' +
    '<div class="menu-role">' + UI.roleBadge(me.role) + '</div>' +
    '<div class="menu-sep"></div>' +
    (isAdmin ? '<a class="menu-link" href="home.html">' + icon('house') + ' لوحة التحكم</a>' : '') +
    (isAdmin ? '<a class="menu-link" href="settings.html">' + icon('gear') + ' الإعدادات</a>' : '') +
    (isAdmin ? '<a class="menu-link" href="users.html">' + icon('users') + ' المستخدمون</a>' : '') +
    '<div class="menu-sep"></div>' +
    '<button type="button" class="menu-link menu-link--danger" data-logout>' + icon('right-from-bracket') + ' تسجيل الخروج</button>';
  if (document.getElementById('userBtn')) document.getElementById('userBtn').addEventListener('click', function () { toggleMenu('userBtn', 'userMenu'); });

  function refreshBadges() {
    var n = Store.unreadCount();
    var badge = document.getElementById('notifBadge');
    if (badge) { badge.textContent = n; badge.hidden = !n; }
    var nav = document.querySelector('.nav-link[href="report.html?view=notifications"] .nav-count');
    if (nav) { nav.textContent = n; nav.style.display = n ? '' : 'none'; }
  }

  /* Theme */
  document.getElementById('themeToggle').addEventListener('click', function () {
    var dark = C4.Theme.toggle();
    this.innerHTML = icon(dark ? 'sun' : 'moon');
    this.setAttribute('aria-label', dark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن');
    var pref = document.getElementById('prefDarkMode');
    if (pref) pref.checked = dark;
  });

  /* Logout (delegated: sidebar + user menu) */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-logout]');
    if (!btn) return;
    UI.confirm({
      title: 'تسجيل الخروج',
      message: 'هل تريد تسجيل الخروج من الحساب؟ ستحتاج إلى تسجيل الدخول مرة أخرى.',
      confirmLabel: 'خروج', danger: true, icon: 'right-from-bracket'
    }).then(function (ok) {
      if (ok) { Auth.logout(); location.href = 'index.html'; }
    });
  });

  /* Close drawer when a nav link is followed */
  document.querySelectorAll('.sidebar a.nav-link').forEach(function (a) {
    a.addEventListener('click', function () { if (isDrawer()) setDrawer(false); });
  });

  /* Footer year */
  function renderFooterYear() {
    document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  }
  renderFooterYear();

  /* Expose small helpers for page scripts */
  C4.layout = {
    refreshBadges: refreshBadges,
    renderNotifs: renderNotifs,
    setDrawer: setDrawer,
    refreshUser: function (user) {
      document.querySelectorAll('.user-meta strong, .side-user-meta strong').forEach(function (el) { el.textContent = user.name; });
      var menuHead = document.querySelector('#userMenu .side-user-meta');
      if (menuHead) {
        menuHead.querySelector('strong').textContent = user.name;
        menuHead.querySelector('span').textContent = user.email;
      }
      document.querySelectorAll('.topbar .avatar, #sidebar .avatar, #userMenu .avatar').forEach(function (el) {
        el.textContent = C4.initials(user.name);
      });
    }
  };
})();
