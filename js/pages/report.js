/* C4 Payments - reports */
(function () {
  'use strict';
  var C4 = window.C4;
  if (!C4 || C4.redirected || C4.denied) return;
  var UI = C4.UI;
  var Store = C4.Store;
  var esc = UI.escape;
  var TYPE_LABELS = { payment: 'مدفوعات', supplier: 'موردون', user: 'مستخدمون', auth: 'دخول', settings: 'إعدادات', system: 'نظام' };
  var TYPE_ICONS = { payment: 'file-invoice-dollar', supplier: 'truck', user: 'users', auth: 'right-to-bracket', settings: 'gear', system: 'server' };

  function setText(sel, value) { var el = document.querySelector(sel); if (el) el.textContent = value; }

  function timelineHtml(rows, limit) {
    if (!rows.length) return UI.emptyBlock('لا يوجد نشاط مسجل بعد.', 'clock-rotate-left');
    return rows.slice(0, limit || rows.length).map(function (a) {
      return '<div class="tl-item" data-type="' + esc(a.type) + '">' +
        '<span class="tl-icon"><i class="fa-solid fa-' + (TYPE_ICONS[a.type] || 'circle') + '" aria-hidden="true"></i></span>' +
        '<div class="tl-body"><p class="tl-text">' + esc(a.text) + '</p>' +
        '<p class="tl-meta"><span class="type-chip">' + esc(TYPE_LABELS[a.type] || a.type) + '</span><span>' + esc(a.user || 'system') + '</span><span>' + esc(UI.formatDateTime(a.time)) + '</span></p></div>' +
        '</div>';
    }).join('');
  }

  function barRow(label, tone, count, total, amount) {
    var pct = total ? Math.max(Math.round((count / total) * 100), count ? 3 : 0) : 0;
    return '<div class="bar-row"><span class="bar-label"><span class="dot" style="--tone: ' + tone + '"></span>' + esc(label) + '</span>' +
      '<span class="bar-track"><span class="bar-fill" style="--tone: ' + tone + '; width: ' + pct + '%"></span></span>' +
      '<span class="bar-value">' + count + ' <small>· ' + esc(amount) + '</small></span></div>';
  }

  function renderOverview() {
    var payments = Store.payments();
    var suppliers = Store.suppliers();
    var users = Store.users();
    var stats = C4.computeStats(payments, suppliers, users);
    var visits = Number(Store.read(C4.KEYS.visits, 0)) || 0;

    setText('[data-metric="payments"]', String(stats.total));
    setText('[data-metric="paymentsNote"]', UI.formatMoney(stats.totalAmount) + ' إجمالي المبالغ');
    setText('[data-metric="pendingAmount"]', UI.formatMoney(stats.pendingAmount));
    setText('[data-metric="pendingNote"]', stats.pending + ' طلب بانتظار الاعتماد');
    setText('[data-metric="suppliers"]', String(stats.suppliers));
    setText('[data-metric="suppliersNote"]', Object.keys(suppliers.reduce(function (m, s) { m[s.bankName || '—'] = 1; return m; }, {})).length + ' بنوك مختلفة');
    setText('[data-metric="users"]', String(stats.users));
    setText('[data-metric="usersNote"]', users.filter(function (u) { return C4.canManageUsers(u.role); }).length + ' حسابات إدارية');
    setText('[data-metric="totalBadge"]', stats.total + ' طلب');
    setText('[data-metric="visitsNote"]', 'زيارات لوحة التحكم المسجلة على هذا المتصفح: ' + visits);

    document.getElementById('statusBars').innerHTML =
      barRow('معلق', 'var(--warn)', stats.pending, stats.total, UI.formatMoney(stats.pendingAmount)) +
      barRow('مكتمل', 'var(--ok)', stats.accepted, stats.total, UI.formatMoney(stats.acceptedAmount)) +
      barRow('مرفوض', 'var(--err)', stats.cancel, stats.total, UI.formatMoney(0));

    var byBank = {};
    suppliers.forEach(function (s) { var b = s.bankName || 'غير محدد'; byBank[b] = (byBank[b] || 0) + 1; });
    var banks = Object.keys(byBank).map(function (b) { return { b: b, n: byBank[b] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 6);
    var tones = ['var(--azure-600)', 'var(--teal)', 'var(--purple)', 'var(--info)', 'var(--warn)', 'var(--muted)'];
    var max = banks.length ? banks[0].n : 0;
    document.getElementById('bankBars').innerHTML = banks.length ? banks.map(function (x, i) {
      return barRow(x.b, tones[i % tones.length], x.n, max, x.n + ' مورد');
    }).join('') : UI.emptyBlock('لا يوجد موردون لعرض التوزيع.', 'building-columns');

    document.getElementById('recentActivity').innerHTML = timelineHtml(Store.activity(), 5);
  }

  function renderNotifications() {
    var rows = C4.sortNewest(Store.notifications());
    var unread = rows.filter(function (n) { return n.status !== 'read'; }).length;
    var body = document.querySelector('#notifTable tbody');
    setText('#notifSummary', rows.length + ' إشعار · ' + unread + ' غير مقروء');
    var tabBadge = document.getElementById('tabNotifCount');
    tabBadge.textContent = unread; tabBadge.hidden = !unread;
    var markAll = document.getElementById('markAllRead');
    markAll.disabled = !unread;
    if (!rows.length) { body.innerHTML = UI.emptyRow(5, 'لا توجد إشعارات.', 'bell-slash'); return; }
    body.innerHTML = rows.map(function (n) {
      var read = n.status === 'read';
      return '<tr>' +
        '<td data-label="العنوان" data-full><span class="cell-title">' + esc(n.title) + '</span></td>' +
        '<td data-label="المرسل" class="ltr">' + esc(n.from) + '</td>' +
        '<td data-label="الوقت" class="hide-mobile num">' + esc(UI.formatDateTime(n.time)) + '</td>' +
        '<td data-label="الحالة"><span class="badge ' + (read ? 'badge--neutral' : 'badge--info') + '">' + (read ? 'مقروء' : 'جديد') + '</span></td>' +
        '<td data-label="إجراء">' + (read ? '<span class="muted small">—</span>' : '<button type="button" class="btn btn-secondary btn-sm" data-read="' + esc(n.id) + '"><i class="fa-solid fa-check" aria-hidden="true"></i> تحديد كمقروء</button>') + '</td>' +
        '</tr>';
    }).join('');
    body.querySelectorAll('[data-read]').forEach(function (b) {
      b.addEventListener('click', function () {
        Store.markNotificationRead(b.getAttribute('data-read'));
        renderNotifications();
        if (C4.layout) C4.layout.refreshBadges();
      });
    });
  }

  function renderNotes() {
    var rows = C4.sortNewest(Store.notes());
    var body = document.querySelector('#notesTable tbody');
    if (!rows.length) { body.innerHTML = UI.emptyRow(6, 'لا توجد ملاحظات على الموردين.', 'note-sticky'); return; }
    body.innerHTML = rows.map(function (n) {
      return '<tr>' +
        '<td data-label="المورد" data-full><span class="cell-title">' + esc(n.supplierName || '—') + '</span></td>' +
        '<td data-label="الرقم الضريبي" class="mono ltr">' + esc(n.taxNumber || '—') + '</td>' +
        '<td data-label="البنك" class="hide-mobile">' + esc(n.bankName || '—') + '</td>' +
        '<td data-label="الآيبان" class="hide-mobile mono ltr">' + esc(n.ibanNumber || '—') + '</td>' +
        '<td data-label="الملاحظة">' + esc(n.note || '—') + '</td>' +
        '<td data-label="التاريخ" class="hide-mobile num">' + esc(UI.formatDate(n.createdAt)) + '</td>' +
        '</tr>';
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var views = {
      overview: { title: 'التقارير', subtitle: 'نظرة شاملة على المدفوعات والمستخدمين والموردين' },
      notifications: { title: 'الإشعارات', subtitle: 'كل التنبيهات الواردة من النظام والمستخدمين' },
      notes: { title: 'ملاحظات الموردين', subtitle: 'ملاحظات مراجعة الحسابات البنكية وبيانات الموردين' }
    };
    var q = C4.parseQuery(location.search);
    var view = views[q.view] ? q.view : 'overview';
    document.querySelectorAll('.report-view').forEach(function (s) { s.hidden = s.id !== 'view-' + view; });
    document.querySelectorAll('[data-tab]').forEach(function (t) {
      if (t.getAttribute('data-tab') === view) t.setAttribute('aria-current', 'page');
    });
    setText('#reportTitle', views[view].title);
    setText('#reportSubtitle', views[view].subtitle);

    renderOverview();
    renderNotifications();
    renderNotes();

    document.getElementById('markAllRead').addEventListener('click', function () {
      Store.markAllNotificationsRead();
      renderNotifications();
      if (C4.layout) C4.layout.refreshBadges();
      UI.toast('تم تحديد جميع الإشعارات كمقروءة.', 'success');
    });
  });
})();
