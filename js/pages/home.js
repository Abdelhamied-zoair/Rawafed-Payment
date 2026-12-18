/* C4 Payments - dashboard */
(function () {
  'use strict';
  var C4 = window.C4;
  if (!C4 || C4.redirected || C4.denied) return;
  var UI = C4.UI;
  var esc = UI.escape;

  function todayLabel() {
    try {
      return new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) {
      return C4.formatDate(new Date(), C4.dateFormat());
    }
  }

  function renderStats(stats) {
    function set(key, value) {
      var el = document.querySelector('[data-stat="' + key + '"]');
      if (el) el.textContent = String(value);
    }
    set('total', stats.total);
    set('pending', stats.pending);
    set('accepted', stats.accepted);
    set('cancel', stats.cancel);
    set('suppliers', stats.suppliers);

    var notes = {
      totalNote: 'منذ بداية الاستخدام',
      pendingNote: UI.formatMoney(stats.pendingAmount) + ' بانتظار الاعتماد',
      acceptedNote: UI.formatMoney(stats.acceptedAmount) + ' تم اعتمادها',
      cancelNote: 'طلبات لم تكتمل'
    };
    Object.keys(notes).forEach(function (k) {
      var el = document.querySelector('[data-stat="' + k + '"]');
      if (el) el.textContent = notes[k];
    });
    var sNote = document.querySelector('[data-stat="suppliersNote"]');
    if (sNote) sNote.textContent = stats.suppliers ? 'موردون في الدليل' : 'لا يوجد موردون بعد';
  }

  function renderRecentPayments() {
    var body = document.querySelector('#recentPayments tbody');
    if (!body) return;
    var rows = C4.sortNewest(C4.Store.payments()).slice(0, 5);
    if (!rows.length) {
      body.innerHTML = UI.emptyRow(6, 'لا توجد طلبات بعد. ابدأ بإنشاء أول طلب دفعة.', 'file-circle-plus');
      return;
    }
    body.innerHTML = rows.map(function (r) {
      var canReview = C4.Auth.canReview() && r.status === 'pending';
      return '<tr data-id="' + esc(r.id) + '">' +
        '<td data-label="الطلب" data-full><span class="cell-title">' + esc(r.requestTitle || r.projectName || 'طلب بدون عنوان') + '</span>' +
          '<span class="cell-sub">' + esc(r.projectName || '') + '</span></td>' +
        '<td data-label="المورد" class="hide-mobile">' + esc(r.supplierName || '—') + '</td>' +
        '<td data-label="المبلغ" class="num amount">' + esc(UI.formatMoney(r.amount)) + '</td>' +
        '<td data-label="الحالة">' + UI.statusBadge(r.status) + '</td>' +
        '<td data-label="التاريخ" class="hide-mobile num">' + esc(UI.formatDate(r.createdAt)) + '</td>' +
        '<td data-label="إجراءات" class="cell-actions"><span class="table-actions">' +
          (canReview ?
            '<button type="button" class="btn btn-success btn-sm" data-approve="' + esc(r.id) + '" title="اعتماد الدفعة"><i class="fa-solid fa-check" aria-hidden="true"></i><span class="hide-mobile"> اعتماد</span></button>' +
            '<button type="button" class="btn btn-danger btn-sm" data-reject="' + esc(r.id) + '" title="رفض الطلب"><i class="fa-solid fa-xmark" aria-hidden="true"></i><span class="hide-mobile"> رفض</span></button>' : '') +
        '</span></td>' +
        '</tr>';
    }).join('');
    body.querySelectorAll('[data-approve]').forEach(function (b) {
      b.addEventListener('click', function () { reviewPayment(b.getAttribute('data-approve'), 'accepted'); });
    });
    body.querySelectorAll('[data-reject]').forEach(function (b) {
      b.addEventListener('click', function () { reviewPayment(b.getAttribute('data-reject'), 'cancel'); });
    });
  }

  function refreshDashboard() {
    var payments = C4.Store.payments();
    var stats = C4.computeStats(payments, C4.Store.suppliers(), C4.Store.users());
    renderStats(stats);
    renderAmounts(stats);
    renderRecentPayments();
  }

  function reviewPayment(id, status) {
    var row = C4.Store.payments().find(function (x) { return String(x.id) === String(id); });
    if (!row || row.status !== 'pending') return;
    var word = status === 'accepted' ? 'اعتماد' : 'رفض';
    UI.confirm({
      title: word + ' طلب الدفعة',
      message: 'هل تريد ' + word + ' طلب "' + (row.requestTitle || row.projectName || '') + '" بمبلغ ' + UI.formatMoney(row.amount) + '؟',
      confirmLabel: word,
      danger: status === 'cancel',
      icon: status === 'accepted' ? 'check' : 'xmark'
    }).then(function (ok) {
      if (!ok) return;
      var updated = C4.Store.setPaymentStatus(id, status);
      if (!updated) return;
      var me = C4.Auth.get();
      C4.Store.log('payment', word + ' طلب الدفعة: ' + (updated.requestTitle || updated.projectName), me && me.email);
      C4.Store.addNotification((status === 'accepted' ? 'تم اعتماد: ' : 'تم رفض: ') + (updated.requestTitle || updated.projectName), me && me.email);
      if (C4.layout) C4.layout.refreshBadges();
      UI.toast('تم ' + word + ' الطلب بنجاح.', 'success');
      refreshDashboard();
    });
  }

  function renderAmounts(stats) {
    function set(key, value) {
      var el = document.querySelector('[data-amount="' + key + '"]');
      if (el) el.textContent = value;
    }
    set('total', UI.formatMoney(stats.totalAmount));
    set('pending', UI.formatMoney(stats.pendingAmount));
    set('accepted', UI.formatMoney(stats.acceptedAmount));
  }

  function renderRecentSuppliers() {
    var el = document.getElementById('recentSuppliers');
    if (!el) return;
    var rows = C4.sortNewest(C4.Store.suppliers()).slice(0, 4);
    if (!rows.length) {
      el.innerHTML = UI.emptyBlock('لا يوجد موردون مسجلون بعد.', 'user-plus');
      return;
    }
    el.innerHTML = rows.map(function (s) {
      return '<div class="mini-item">' + UI.avatar(s.supplierName) +
        '<div class="mini-meta"><strong>' + esc(s.supplierName) + '</strong><small>' + esc(s.bankName || '—') + '</small></div>' +
        '<a class="btn btn-secondary btn-sm" href="add-payment.html?supplier=' + encodeURIComponent(s.id) + '" title="طلب دفعة لهذا المورد">دفعة</a>' +
        '</div>';
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var me = C4.Auth.get();
    var nameEl = document.querySelector('[data-user-name]');
    if (nameEl && me) nameEl.textContent = me.name;
    var todayEl = document.querySelector('[data-today]');
    if (todayEl) todayEl.textContent = todayLabel();

    C4.Store.visit();
    var payments = C4.Store.payments();
    var suppliers = C4.Store.suppliers();
    var stats = C4.computeStats(payments, suppliers, C4.Store.users());

    renderStats(stats);
    renderRecentPayments();
    renderAmounts(stats);
    renderRecentSuppliers();

    var notice = document.getElementById('homeNotice');
    if (notice) notice.hidden = !(payments.length === 0 || suppliers.length === 0);
  });
})();
