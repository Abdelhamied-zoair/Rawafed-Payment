/* C4 Payments - activity log */
(function () {
  'use strict';
  var C4 = window.C4;
  if (!C4 || C4.redirected || C4.denied) return;
  var UI = C4.UI;
  var Store = C4.Store;
  var esc = UI.escape;
  var LABELS = { payment: 'مدفوعات', supplier: 'موردون', user: 'مستخدمون', auth: 'دخول', settings: 'إعدادات', system: 'نظام' };
  var ICONS = { payment: 'file-invoice-dollar', supplier: 'truck', user: 'users', auth: 'right-to-bracket', settings: 'gear', system: 'server' };

  function render() {
    var q = document.getElementById('hq').value.trim().toLowerCase();
    var type = document.getElementById('htype').value;
    var rows = Store.activity().filter(function (a) {
      if (type && a.type !== type) return false;
      if (q && [a.text, a.user, LABELS[a.type]].join(' ').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    var list = document.getElementById('historyList');
    var summary = document.getElementById('historySummary');
    summary.textContent = rows.length + ' من ' + Store.activity().length + ' حدث';
    if (!rows.length) { list.innerHTML = UI.emptyBlock('لا توجد أحداث تطابق البحث.', 'clock-rotate-left'); return; }
    list.innerHTML = rows.map(function (a) {
      return '<div class="tl-item" data-type="' + esc(a.type) + '">' +
        '<span class="tl-icon"><i class="fa-solid fa-' + (ICONS[a.type] || 'circle') + '" aria-hidden="true"></i></span>' +
        '<div class="tl-body"><p class="tl-text">' + esc(a.text) + '</p>' +
        '<p class="tl-meta"><span class="type-chip">' + esc(LABELS[a.type] || a.type) + '</span><span class="ltr">' + esc(a.user || 'system') + '</span><span>' + esc(UI.formatDateTime(a.time)) + '</span></p></div></div>';
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('hq').addEventListener('input', render);
    document.getElementById('htype').addEventListener('change', render);
    document.getElementById('historyFilters').addEventListener('submit', function (e) { e.preventDefault(); });
    render();

    if (C4.Auth.isAdmin()) {
      var actions = document.getElementById('historyActions');
      actions.innerHTML = '<button type="button" class="btn btn-danger" id="clearHistory"><i class="fa-solid fa-trash-can" aria-hidden="true"></i> مسح السجل</button>';
      document.getElementById('clearHistory').addEventListener('click', function () {
        UI.confirm({ title: 'مسح سجل النشاط', message: 'سيتم حذف كل الأحداث المسجلة في هذا المتصفح. لا يمكن التراجع.', confirmLabel: 'مسح السجل', danger: true, icon: 'trash-can' }).then(function (ok) {
          if (!ok) return;
          Store.saveActivity([]);
          Store.log('system', 'تم مسح سجل النشاط', C4.Auth.get().email);
          render();
          UI.toast('تم مسح سجل النشاط.', 'success');
        });
      });
    }
  });
})();
