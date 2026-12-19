/* Rawafed - role-scoped payment requests and review actions */
(function () {
  'use strict';
  var C4 = window.C4;
  if (!C4 || C4.redirected || C4.denied) return;
  var UI = C4.UI;
  var Store = C4.Store;
  var esc = UI.escape;
  var me = C4.Auth.get();
  var isSupplier = me.role === 'user';
  var canReview = C4.Auth.canReview();
  var state = { filters: C4.parseQuery(location.search), rows: [] };

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('filterForm');
    ['q', 'status', 'type', 'from', 'to'].forEach(function (k) {
      var el = document.getElementById(k);
      if (el) el.value = state.filters[k] || '';
    });
    if (isSupplier) {
      var accepted = document.querySelector('#status option[value="accepted"]');
      if (accepted) accepted.remove();
      var addButton = document.querySelector('.page-head .page-actions');
      if (addButton) addButton.hidden = false;
    }
    updatePageHeading();
    apply();
    form.addEventListener('submit', function (e) {
      e.preventDefault(); state.filters = getFilters(); syncUrl(); updatePageHeading(); apply();
    });
    document.getElementById('resetFilters').addEventListener('click', function () {
      ['q', 'status', 'type', 'from', 'to'].forEach(function (k) { document.getElementById(k).value = ''; });
      state.filters = {}; syncUrl(); updatePageHeading(); apply(); UI.toast('تم مسح جميع الفلاتر.', 'info');
    });
  });

  function getFilters() {
    var f = {};
    ['q', 'status', 'type', 'from', 'to'].forEach(function (k) {
      var el = document.getElementById(k); if (el) f[k] = el.value.trim();
    });
    return f;
  }
  function syncUrl() { history.replaceState(null, '', 'search-requests.html' + C4.buildQuery(state.filters)); }
  function updatePageHeading() {
    var status = state.filters.status;
    var labels = { pending: 'الطلبات المعلقة', accepted: 'الطلبات المعتمدة', cancel: 'الطلبات المرفوضة' };
    var subs = {
      pending: canReview ? 'طلبات بانتظار مراجعة واعتماد الدفعة.' : 'طلباتك التي تنتظر مراجعة معتمد الدفعات.',
      accepted: 'طلبات تم اعتمادها وإتمامها.',
      cancel: isSupplier ? 'طلباتك التي تم رفضها.' : 'طلبات تم رفضها أو إلغاؤها.'
    };
    document.getElementById('pageTitle').textContent = labels[status] || (isSupplier ? 'طلباتي' : 'طلبات الدفع');
    document.getElementById('pageSubtitle').textContent = subs[status] || (isSupplier ? 'تابع طلباتك المعلقة والمرفوضة أو أرسل طلب تنبيه/استعجال.' : 'راجع الطلبات واتخذ الإجراء المناسب حسب دورك.');
  }
  function owns(r) {
    return String(r.ownerEmail || r.createdBy || '').toLowerCase() === me.email.toLowerCase() ||
      (!!me.supplierId && String(r.supplierId) === String(me.supplierId));
  }
  function apply() {
    var all = C4.sortNewest(Store.payments());
    if (isSupplier) all = all.filter(function (r) { return owns(r) && ['pending', 'cancel'].indexOf(r.status) >= 0; });
    state.rows = C4.filterPayments(all, state.filters);
    render(all.length);
  }
  function render(total) {
    var body = document.querySelector('#paymentsTable tbody');
    var count = state.rows.length;
    document.getElementById('resultCount').innerHTML = 'عرض <strong>' + count + '</strong> من <strong>' + total + '</strong> طلب';
    document.getElementById('tableCount').textContent = count + ' طلب';
    if (!count) { body.innerHTML = UI.emptyRow(7, 'لا توجد نتائج تطابق فلاتر البحث.', 'magnifying-glass'); return; }
    body.innerHTML = state.rows.map(function (r) {
      var urgent = (r.priorityRequests || []).some(function (x) { return x.type === 'urgent'; });
      var reminder = (r.priorityRequests || []).some(function (x) { return x.type === 'reminder'; });
      return '<tr data-id="' + esc(r.id) + '">' +
        '<td data-label="الطلب" data-full><span class="cell-title">' + esc(r.requestTitle || r.projectName || 'طلب بدون عنوان') + '</span><span class="cell-sub">' + esc(r.projectName || '—') + (urgent ? ' · استعجال مطلوب' : '') + (reminder ? ' · تنبيه مطلوب' : '') + '</span></td>' +
        '<td data-label="المورد" class="hide-mobile">' + esc(r.supplierName || '—') + '</td>' +
        '<td data-label="الحالة">' + UI.statusBadge(r.status) + (r.postponedUntil ? '<small class="cell-sub">مؤجل إلى ' + esc(UI.formatDate(r.postponedUntil)) + '</small>' : '') + '</td>' +
        '<td data-label="النوع" class="hide-mobile">' + esc(C4.PAYMENT_TYPES[r.paymentType] || '—') + '</td>' +
        '<td data-label="المبلغ" class="num amount">' + esc(UI.formatMoney(r.amount)) + '</td>' +
        '<td data-label="التاريخ" class="hide-mobile num">' + esc(UI.formatDate(r.createdAt)) + '</td>' +
        '<td data-label="إجراءات" class="cell-actions"><span class="table-actions">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-detail="' + esc(r.id) + '"><i class="fa-solid fa-eye" aria-hidden="true"></i><span class="hide-mobile">تفاصيل</span></button>' +
          (isSupplier && r.status === 'pending' ? '<button type="button" class="btn btn-secondary btn-sm" data-nudge="reminder" data-id="' + esc(r.id) + '" title="طلب تنبيه"><i class="fa-solid fa-bell" aria-hidden="true"></i><span class="hide-mobile">تنبيه</span></button><button type="button" class="btn btn-warning btn-sm" data-nudge="urgent" data-id="' + esc(r.id) + '" title="طلب استعجال"><i class="fa-solid fa-bolt" aria-hidden="true"></i><span class="hide-mobile">استعجال</span></button>' : '') +
        '</span></td></tr>';
    }).join('');
    body.querySelectorAll('[data-detail]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); showDetails(b.getAttribute('data-detail')); }); });
    body.querySelectorAll('[data-nudge]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); requestNudge(b.getAttribute('data-id'), b.getAttribute('data-nudge')); }); });
    body.querySelectorAll('tr[data-id]').forEach(function (tr) { tr.style.cursor = 'pointer'; tr.addEventListener('click', function () { showDetails(tr.getAttribute('data-id')); }); });
  }
  function detailsItem(label, content, full, extra) {
    return '<div class="detail-item' + (full ? ' full' : '') + '"><dt>' + esc(label) + '</dt><dd' + (extra ? ' class="' + extra + '"' : '') + '>' + content + '</dd></div>';
  }
  function showDetails(id) {
    var r = Store.payments().find(function (x) { return String(x.id) === String(id); });
    if (!r || (isSupplier && (!owns(r) || ['pending', 'cancel'].indexOf(r.status) < 0))) return;
    var trail = (r.approverNotes || []).map(function (n) {
      return '<p><strong>' + esc(n.by || 'معتمد الدفعات') + '</strong> · ' + esc(UI.formatDateTime(n.time)) + '<br>' + esc(n.text) + '</p>';
    }).join('') || '<p class="muted">لا توجد ملاحظات من المعتمد بعد.</p>';
    var nudges = (r.priorityRequests || []).map(function (n) { return (n.type === 'urgent' ? 'طلب استعجال' : 'طلب تنبيه') + ' · ' + esc(UI.formatDateTime(n.time)); }).join('<br>') || '—';
    var body = '<div class="detail-section">بيانات الطلب</div><dl class="detail-grid">' +
      detailsItem('عنوان الطلب', esc(r.requestTitle || r.projectName || '—')) + detailsItem('الحالة', UI.statusBadge(r.status)) +
      detailsItem('المشروع', esc(r.projectName || '—')) + detailsItem('نوع الدفعة', esc(C4.PAYMENT_TYPES[r.paymentType] || '—')) +
      detailsItem('المبلغ', esc(UI.formatMoney(r.amount)), false, 'amount') + detailsItem('تاريخ الإنشاء', esc(UI.formatDateTime(r.createdAt))) +
      detailsItem('ملاحظات المورد', esc(r.notes || 'لا توجد ملاحظات'), true) + detailsItem('مقدم الطلب', esc(r.createdByName || r.ownerEmail || r.createdBy || r.supplierName || '—')) +
      detailsItem('طلبات التنبيه/الاستعجال', nudges, true) + '</dl>' +
      '<div class="detail-section">ملاحظات معتمد الدفعات</div><div class="detail-grid"><div class="detail-item full">' + trail + '</div></div>' +
      '<div class="detail-section">بيانات المورد</div><dl class="detail-grid">' +
      detailsItem('اسم المورد', esc(r.supplierName || '—')) + detailsItem('البنك', esc(r.bankName || '—')) +
      detailsItem('الرقم الضريبي', esc(r.taxNumber || '—'), false, 'mono ltr') + detailsItem('الآيبان', esc(r.ibanNumber || '—'), false, 'mono ltr break') +
      detailsItem('البريد الإلكتروني', esc(r.supplierEmail || '—'), true, 'ltr break') + '</dl>' +
      (r.paymentType === 'invoice' ? '<div class="detail-section">بيانات الفاتورة</div><dl class="detail-grid">' +
        detailsItem('رقم الفاتورة', esc(r.invoiceNumber || '—'), false, 'mono ltr') + detailsItem('الملف', esc(r.invoiceImageName || '—')) +
        (r.invoiceImageData ? detailsItem('معاينة الفاتورة', '<img class="detail-image" src="' + esc(r.invoiceImageData) + '" alt="صورة الفاتورة">', true) : '') + '</dl>' : '');
    var actions = [{ label: 'إغلاق', className: 'btn-secondary' }];
    if (canReview && r.status === 'pending') {
      actions.unshift({ label: 'رفض الطلب', className: 'btn-danger', icon: 'xmark', onClick: function () { setTimeout(function () { updateStatus(r.id, 'cancel'); }, 0); } });
      actions.unshift({ label: 'اعتماد الطلب', className: 'btn-success', icon: 'check', onClick: function () { setTimeout(function () { updateStatus(r.id, 'accepted'); }, 0); } });
      actions.unshift({ label: 'تأجيل', className: 'btn-secondary', icon: 'calendar-days', onClick: function () { setTimeout(function () { postpone(r.id); }, 0); } });
      actions.unshift({ label: 'إرسال ملاحظة', className: 'btn-secondary', icon: 'comment', onClick: function () { setTimeout(function () { addApproverNote(r.id); }, 0); } });
    }
    if (isSupplier && r.status === 'pending') {
      actions.unshift({ label: 'طلب تنبيه', className: 'btn-secondary', icon: 'bell', onClick: function () { setTimeout(function () { requestNudge(r.id, 'reminder'); }, 0); } });
      actions.unshift({ label: 'طلب استعجال', className: 'btn-warning', icon: 'bolt', onClick: function () { setTimeout(function () { requestNudge(r.id, 'urgent'); }, 0); } });
    }
    UI.modal({ title: r.requestTitle || r.projectName || 'تفاصيل الطلب', subtitle: 'رقم الطلب: ' + r.id, body: body, size: 'lg', actions: actions });
  }
  function reviewers() { return Store.users().filter(function (u) { return ['admin', 'superuser', 'approver'].indexOf(C4.normalizeRole(u.role)) >= 0; }); }
  function ownerEmail(r) {
    if (r.ownerEmail || r.createdBy) return r.ownerEmail || r.createdBy;
    var linked = Store.users().find(function (u) { return C4.normalizeRole(u.role) === 'user' && String(u.supplierId) === String(r.supplierId); });
    return linked ? linked.email : '';
  }
  function requestNudge(id, type) {
    var r = Store.payments().find(function (x) { return String(x.id) === String(id); });
    if (!r || !isSupplier || r.status !== 'pending' || !owns(r)) return;
    var list = (r.priorityRequests || []).slice();
    list.push({ type: type, by: me.email, time: new Date().toISOString() });
    Store.updatePayment(id, { priorityRequests: list });
    var title = (type === 'urgent' ? 'طلب استعجال' : 'طلب تنبيه') + ': ' + (r.requestTitle || r.projectName);
    reviewers().forEach(function (u) { Store.addNotification(title, me.email, u.email); });
    Store.log('payment', title, me.email);
    UI.toast(type === 'urgent' ? 'تم إرسال طلب الاستعجال إلى معتمدي الدفعات.' : 'تم إرسال طلب التنبيه إلى معتمدي الدفعات.', 'success');
    apply();
  }
  function updateStatus(id, status) {
    var row = Store.payments().find(function (x) { return String(x.id) === String(id); });
    if (!row || !canReview || row.status !== 'pending') return;
    var word = status === 'accepted' ? 'اعتماد' : 'رفض';
    UI.confirm({ title: word + ' طلب الدفعة', message: 'هل تريد ' + word + ' هذا الطلب؟', confirmLabel: word, danger: status === 'cancel', icon: status === 'accepted' ? 'check' : 'xmark' }).then(function (ok) {
      if (!ok) return;
      var updated = Store.setPaymentStatus(id, status);
      if (!updated) return;
      var text = (status === 'accepted' ? 'تم اعتماد: ' : 'تم رفض: ') + (updated.requestTitle || updated.projectName);
      Store.log('payment', text, me.email);
      var recipient = ownerEmail(updated); if (recipient) Store.addNotification(text, me.email, recipient);
      UI.toast('تم ' + word + ' الطلب بنجاح.', 'success'); apply();
    });
  }
  function addApproverNote(id) {
    var r = Store.payments().find(function (x) { return String(x.id) === String(id); });
    if (!r || !canReview || r.status !== 'pending') return;
    UI.modal({ title: 'إرسال ملاحظة للمورد', subtitle: r.requestTitle || r.projectName,
      body: '<div class="field"><label for="approverNoteText">الملاحظة</label><textarea class="input" id="approverNoteText" rows="4" maxlength="500" placeholder="اكتب ملاحظتك للمورد" autofocus></textarea></div>',
      actions: [{ label: 'إلغاء', className: 'btn-secondary' }, { label: 'إرسال الملاحظة', className: 'btn-primary', icon: 'paper-plane', onClick: function () {
        var text = document.getElementById('approverNoteText').value.trim(); if (!text) { UI.toast('اكتب الملاحظة قبل الإرسال.', 'error'); return false; }
        var notes = (r.approverNotes || []).slice(); notes.push({ text: text, by: me.name, email: me.email, time: new Date().toISOString() }); Store.updatePayment(id, { approverNotes: notes });
        var recipient = ownerEmail(r); if (recipient) Store.addNotification('ملاحظة على طلب الدفعة: ' + (r.requestTitle || r.projectName), me.email, recipient);
        Store.log('payment', 'إرسال ملاحظة على الطلب: ' + (r.requestTitle || r.projectName), me.email); apply(); UI.toast('تم إرسال الملاحظة للمورد.', 'success');
      }}] });
  }
  function postpone(id) {
    var r = Store.payments().find(function (x) { return String(x.id) === String(id); }); if (!r || !canReview) return;
    UI.modal({ title: 'تأجيل طلب الدفعة', subtitle: r.requestTitle || r.projectName,
      body: '<div class="field"><label for="postponeDate">موعد المتابعة الجديد</label><input class="input" type="date" id="postponeDate" min="' + new Date().toISOString().slice(0, 10) + '" value="' + esc(r.postponedUntil || '') + '"></div><div class="field" style="margin-top:12px"><label for="postponeNote">سبب التأجيل / ملاحظة للمورد</label><textarea class="input" id="postponeNote" rows="3" maxlength="500" placeholder="اختياري"></textarea></div>',
      actions: [{ label: 'إلغاء', className: 'btn-secondary' }, { label: 'حفظ التأجيل', className: 'btn-primary', icon: 'calendar-check', onClick: function () {
        var date = document.getElementById('postponeDate').value; if (!date) { UI.toast('حدد تاريخ المتابعة.', 'error'); return false; }
        var text = document.getElementById('postponeNote').value.trim(); var notes = (r.approverNotes || []).slice();
        notes.push({ text: 'تم تأجيل الطلب إلى ' + date + (text ? ': ' + text : ''), by: me.name, email: me.email, time: new Date().toISOString() });
        Store.updatePayment(id, { postponedUntil: date, approverNotes: notes });
        var recipient = ownerEmail(r); if (recipient) Store.addNotification('تم تأجيل طلب الدفعة إلى ' + date, me.email, recipient);
        Store.log('payment', 'تأجيل طلب الدفعة إلى ' + date + ': ' + (r.requestTitle || r.projectName), me.email); apply(); UI.toast('تم حفظ موعد التأجيل وإبلاغ المورد.', 'success');
      }}] });
  }
})();
