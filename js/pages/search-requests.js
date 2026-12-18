/* C4 Payments - payment search, filter, details and review */
(function () {
  'use strict';
  var C4 = window.C4;
  if (!C4 || C4.redirected || C4.denied) return;
  var UI = C4.UI;
  var Store = C4.Store;
  var esc = UI.escape;
  var state = { filters: C4.parseQuery(location.search), rows: [] };

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('filterForm');
    var fields = ['q', 'status', 'type', 'from', 'to'];
    fields.forEach(function (k) { var el = document.getElementById(k); if (el) el.value = state.filters[k] || ''; });
    updatePageHeading();
    apply();

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      state.filters = getFilters();
      syncUrl();
      updatePageHeading();
      apply();
    });
    document.getElementById('resetFilters').addEventListener('click', function () {
      fields.forEach(function (k) { document.getElementById(k).value = ''; });
      state.filters = {};
      syncUrl();
      updatePageHeading();
      apply();
      UI.toast('تم مسح جميع الفلاتر.', 'info');
    });
  });

  function getFilters() {
    var f = {};
    ['q', 'status', 'type', 'from', 'to'].forEach(function (k) { f[k] = document.getElementById(k).value.trim(); });
    return f;
  }
  function syncUrl() {
    var url = 'search-requests.html' + C4.buildQuery(state.filters);
    history.replaceState(null, '', url);
  }
  function updatePageHeading() {
    var status = state.filters.status;
    var labels = { pending: 'المدفوعات المعلقة', accepted: 'المدفوعات المكتملة', cancel: 'المدفوعات المرفوضة' };
    var subs = {
      pending: 'طلبات بانتظار مراجعة واعتماد الدفعة.',
      accepted: 'طلبات تم اعتمادها وإتمامها.',
      cancel: 'طلبات تم رفضها أو إلغاؤها.'
    };
    document.getElementById('pageTitle').textContent = labels[status] || 'طلبات الدفع';
    document.getElementById('pageSubtitle').textContent = subs[status] || 'ابحث وفلتر الطلبات، ثم راجع التفاصيل أو اعتمد الطلبات حسب الصلاحية.';
  }
  function apply() {
    var all = C4.sortNewest(Store.payments());
    state.rows = C4.filterPayments(all, state.filters);
    render();
  }
  function render() {
    var body = document.querySelector('#paymentsTable tbody');
    var count = state.rows.length;
    document.getElementById('resultCount').innerHTML = 'عرض <strong>' + count + '</strong> من <strong>' + Store.payments().length + '</strong> طلب';
    document.getElementById('tableCount').textContent = count + ' طلب';
    if (!count) {
      body.innerHTML = UI.emptyRow(7, 'لا توجد نتائج تطابق فلاتر البحث.', 'magnifying-glass');
      return;
    }
    body.innerHTML = state.rows.map(function (r) {
      var review = C4.Auth.canReview() && r.status === 'pending';
      return '<tr data-id="' + esc(r.id) + '">' +
        '<td data-label="الطلب" data-full><span class="cell-title">' + esc(r.requestTitle || r.projectName || 'طلب بدون عنوان') + '</span><span class="cell-sub">' + esc(r.projectName || '—') + '</span></td>' +
        '<td data-label="المورد" class="hide-mobile">' + esc(r.supplierName || '—') + '</td>' +
        '<td data-label="الحالة">' + UI.statusBadge(r.status) + '</td>' +
        '<td data-label="النوع" class="hide-mobile">' + esc(C4.PAYMENT_TYPES[r.paymentType] || '—') + '</td>' +
        '<td data-label="المبلغ" class="num amount">' + esc(UI.formatMoney(r.amount)) + '</td>' +
        '<td data-label="التاريخ" class="hide-mobile num">' + esc(UI.formatDate(r.createdAt)) + '</td>' +
        '<td data-label="إجراءات" class="cell-actions"><span class="table-actions">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-detail="' + esc(r.id) + '"><i class="fa-solid fa-eye" aria-hidden="true"></i><span class="hide-mobile">تفاصيل</span></button>' +
          (review ? '<button type="button" class="btn btn-success btn-sm" data-approve="' + esc(r.id) + '" title="اعتماد"><i class="fa-solid fa-check" aria-hidden="true"></i></button><button type="button" class="btn btn-danger btn-sm" data-reject="' + esc(r.id) + '" title="رفض"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>' : '') +
        '</span></td></tr>';
    }).join('');
    body.querySelectorAll('[data-detail]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); showDetails(b.getAttribute('data-detail')); }); });
    body.querySelectorAll('[data-approve]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); updateStatus(b.getAttribute('data-approve'), 'accepted'); }); });
    body.querySelectorAll('[data-reject]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); updateStatus(b.getAttribute('data-reject'), 'cancel'); }); });
    body.querySelectorAll('tr[data-id]').forEach(function (tr) { tr.style.cursor = 'pointer'; tr.addEventListener('click', function () { showDetails(tr.getAttribute('data-id')); }); });
  }
  function detailsItem(label, content, full, extra) {
    return '<div class="detail-item' + (full ? ' full' : '') + '"><dt>' + esc(label) + '</dt><dd' + (extra ? ' class="' + extra + '"' : '') + '>' + content + '</dd></div>';
  }
  function showDetails(id) {
    var r = Store.payments().find(function (x) { return String(x.id) === String(id); });
    if (!r) return;
    var review = C4.Auth.canReview() && r.status === 'pending';
    var body =
      '<div class="detail-section">بيانات الطلب</div><dl class="detail-grid">' +
      detailsItem('عنوان الطلب', esc(r.requestTitle || r.projectName || '—')) +
      detailsItem('الحالة', UI.statusBadge(r.status)) +
      detailsItem('المشروع', esc(r.projectName || '—')) +
      detailsItem('نوع الدفعة', esc(C4.PAYMENT_TYPES[r.paymentType] || '—')) +
      detailsItem('المبلغ', esc(UI.formatMoney(r.amount)), false, 'amount') +
      detailsItem('تاريخ الإنشاء', esc(UI.formatDateTime(r.createdAt))) +
      detailsItem('ملاحظات', esc(r.notes || 'لا توجد ملاحظات'), true) +
      '</dl><div class="detail-section">بيانات المورد</div><dl class="detail-grid">' +
      detailsItem('اسم المورد', esc(r.supplierName || '—')) +
      detailsItem('البنك', esc(r.bankName || '—')) +
      detailsItem('الرقم الضريبي', esc(r.taxNumber || '—'), false, 'mono ltr') +
      detailsItem('الآيبان', esc(r.ibanNumber || '—'), false, 'mono ltr break') +
      detailsItem('البريد الإلكتروني', esc(r.supplierEmail || '—'), true, 'ltr break') +
      '</dl>' +
      (r.paymentType === 'invoice' ? '<div class="detail-section">بيانات الفاتورة</div><dl class="detail-grid">' +
        detailsItem('رقم الفاتورة', esc(r.invoiceNumber || '—'), false, 'mono ltr') +
        detailsItem('الملف', esc(r.invoiceImageName || '—')) +
        (r.invoiceImageData ? detailsItem('معاينة الفاتورة', '<img class="detail-image" src="' + esc(r.invoiceImageData) + '" alt="صورة الفاتورة">', true) : '') +
      '</dl>' : '') +
      ((r.requestRef || r.dueDate || r.requestDescription) ? '<div class="detail-section">تفاصيل إضافية</div><dl class="detail-grid">' +
        detailsItem('المرجع', esc(r.requestRef || '—')) + detailsItem('تاريخ الاستحقاق', esc(r.dueDate ? UI.formatDate(r.dueDate) : '—')) +
        detailsItem('الوصف', esc(r.requestDescription || '—'), true) + '</dl>' : '');
    var actions = [{ label: 'إغلاق', className: 'btn-secondary' }];
    if (review) {
      actions.unshift({ label: 'رفض الطلب', className: 'btn-danger', icon: 'xmark', onClick: function () { updateStatus(r.id, 'cancel'); } });
      actions.unshift({ label: 'اعتماد الطلب', className: 'btn-success', icon: 'check', onClick: function () { updateStatus(r.id, 'accepted'); } });
    }
    UI.modal({ title: r.requestTitle || r.projectName || 'تفاصيل الطلب', subtitle: 'رقم الطلب: ' + r.id, body: body, size: 'lg', actions: actions });
  }
  function updateStatus(id, status) {
    var word = status === 'accepted' ? 'اعتماد' : 'رفض';
    UI.confirm({ title: word + ' طلب الدفعة', message: 'هل تريد ' + word + ' هذا الطلب؟ لا يمكن التراجع عن الحالة من هذه الشاشة.', confirmLabel: word, danger: status === 'cancel', icon: status === 'accepted' ? 'check' : 'xmark' }).then(function (ok) {
      if (!ok) return;
      var row = Store.setPaymentStatus(id, status);
      if (!row) return;
      var me = C4.Auth.get();
      Store.log('payment', word + ' طلب الدفعة: ' + (row.requestTitle || row.projectName), me && me.email);
      Store.addNotification((status === 'accepted' ? 'تم اعتماد: ' : 'تم رفض: ') + (row.requestTitle || row.projectName), me && me.email);
      if (C4.layout) C4.layout.refreshBadges();
      UI.toast('تم ' + word + ' الطلب بنجاح.', 'success');
      apply();
    });
  }
})();
