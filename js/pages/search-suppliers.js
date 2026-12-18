/* C4 Payments - supplier directory */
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
    ['q', 'bank', 'from', 'to'].forEach(function (k) { document.getElementById(k).value = state.filters[k] || ''; });

    function combo(inputId, listId, valuesFn, iconName) {
      var input = document.getElementById(inputId);
      var list = document.getElementById(listId);
      var items = [];
      var active = -1;
      function render() {
        var q = input.value.trim();
        var all = valuesFn();
        items = all.filter(function (v) { return !q || v.toLowerCase().indexOf(q.toLowerCase()) >= 0; }).slice(0, 8);
        active = -1;
        list.innerHTML = items.length ? items.map(function (v, i) {
          return '<button type="button" class="combo-item" role="option" data-i="' + i + '"><span class="combo-icon"><i class="fa-solid fa-' + iconName + '" aria-hidden="true"></i></span><span class="combo-text"><strong>' + esc(v) + '</strong></span></button>';
        }).join('') : '<div class="combo-empty">لا توجد اقتراحات</div>';
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        list.querySelectorAll('[data-i]').forEach(function (b) {
          b.addEventListener('mousedown', function (e) { e.preventDefault(); });
          b.addEventListener('click', function () { input.value = items[Number(b.getAttribute('data-i'))]; hide(); run(); });
        });
      }
      function hide() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; }
      function move(d) {
        var nodes = list.querySelectorAll('[data-i]');
        if (!nodes.length) return;
        active = (active + d + nodes.length) % nodes.length;
        nodes.forEach(function (n, i) { n.classList.toggle('active', i === active); });
      }
      input.addEventListener('focus', render);
      input.addEventListener('input', render);
      input.addEventListener('blur', function () { setTimeout(hide, 150); });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); if (list.hidden) render(); else move(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
        else if (e.key === 'Enter') {
          if (!list.hidden && active >= 0) { e.preventDefault(); input.value = items[active]; hide(); run(); }
        } else if (e.key === 'Escape') hide();
      });
    }

    function qValues() {
      var seen = {};
      var out = [];
      Store.suppliers().forEach(function (s) {
        [s.supplierName, s.supplierEmail, s.taxNumber, s.contactNumber].forEach(function (v) {
          v = String(v || '').trim();
          if (v && !seen[v]) { seen[v] = 1; out.push(v); }
        });
      });
      return out;
    }
    function bankValues() {
      var seen = {};
      var out = [];
      Store.suppliers().forEach(function (s) {
        var b = String(s.bankName || '').trim();
        if (b && !seen[b]) { seen[b] = 1; out.push(b); }
      });
      return out;
    }

    combo('q', 'qList', qValues, 'user');
    combo('bank', 'bankList', bankValues, 'building-columns');

    function getFilters() {
      var f = {};
      ['q', 'bank', 'from', 'to'].forEach(function (k) { f[k] = document.getElementById(k).value.trim(); });
      return f;
    }
    function run() {
      state.filters = getFilters();
      history.replaceState(null, '', 'search-suppliers.html' + C4.buildQuery(state.filters));
      state.rows = C4.filterSuppliers(C4.sortNewest(Store.suppliers()), state.filters);
      render();
    }

    form.addEventListener('submit', function (e) { e.preventDefault(); run(); });
    document.getElementById('resetFilters').addEventListener('click', function () {
      ['q', 'bank', 'from', 'to'].forEach(function (k) { document.getElementById(k).value = ''; });
      run();
      UI.toast('تم مسح جميع الفلاتر.', 'info');
    });

    state.filters = getFilters();
    state.rows = C4.filterSuppliers(C4.sortNewest(Store.suppliers()), state.filters);
    render();
  });

  function render() {
    var body = document.querySelector('#suppliersTable tbody');
    var count = state.rows.length;
    document.getElementById('resultCount').innerHTML = 'عرض <strong>' + count + '</strong> من <strong>' + Store.suppliers().length + '</strong> مورد';
    document.getElementById('tableCount').textContent = count + ' مورد';
    if (!count) {
      body.innerHTML = UI.emptyRow(6, 'لا يوجد موردون مطابقون. جرّب كلمة بحث أخرى أو أضف موردًا جديدًا.', 'truck');
      return;
    }
    body.innerHTML = state.rows.map(function (s) {
      return '<tr data-id="' + esc(s.id) + '">' +
        '<td data-label="المورد" data-full><span class="cell-title">' + esc(s.supplierName) + '</span><span class="cell-sub ltr">' + esc(s.contactNumber || s.supplierEmail || '') + '</span></td>' +
        '<td data-label="البنك">' + esc(s.bankName || '—') + '</td>' +
        '<td data-label="الرقم الضريبي" class="hide-mobile mono ltr">' + esc(s.taxNumber || '—') + '</td>' +
        '<td data-label="الآيبان" class="hide-mobile mono ltr">' + esc(s.ibanNumber || '—') + '</td>' +
        '<td data-label="البريد" class="hide-mobile ltr break">' + (s.supplierEmail ? '<a class="ltr" href="mailto:' + esc(s.supplierEmail) + '">' + esc(s.supplierEmail) + '</a>' : '—') + '</td>' +
        '<td data-label="إجراءات" class="cell-actions"><span class="table-actions">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-detail="' + esc(s.id) + '"><i class="fa-solid fa-eye" aria-hidden="true"></i><span class="hide-mobile">تفاصيل</span></button>' +
          '<a class="btn btn-primary btn-sm" href="add-payment.html?supplier=' + encodeURIComponent(s.id) + '" title="طلب دفعة"><i class="fa-solid fa-plus" aria-hidden="true"></i><span class="hide-mobile">دفعة</span></a>' +
        '</span></td></tr>';
    }).join('');
    body.querySelectorAll('[data-detail]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); showSupplier(b.getAttribute('data-detail')); });
    });
    body.querySelectorAll('tr[data-id]').forEach(function (tr) {
      tr.style.cursor = 'pointer';
      tr.addEventListener('click', function (e) {
        if (e.target.closest('a')) return;
        showSupplier(tr.getAttribute('data-id'));
      });
    });
  }

  function showSupplier(id) {
    var s = Store.suppliers().find(function (x) { return String(x.id) === String(id); });
    if (!s) return;
    var payments = Store.payments().filter(function (p) { return String(p.supplierId) === String(s.id); });
    var totals = C4.computeStats(payments);
    function item(label, value, cls) { return '<div class="detail-item"><dt>' + esc(label) + '</dt><dd' + (cls ? ' class="' + cls + '"' : '') + '>' + value + '</dd></div>'; }
    var body = '<div class="detail-section">بيانات المورد</div><dl class="detail-grid">' +
      item('اسم المورد', esc(s.supplierName)) +
      item('الرقم الضريبي', esc(s.taxNumber || '—'), 'mono ltr') +
      item('البنك', esc(s.bankName || '—')) +
      item('رقم الآيبان', esc(s.ibanNumber || '—'), 'mono ltr break') +
      item('البريد الإلكتروني', s.supplierEmail ? '<a class="ltr break" href="mailto:' + esc(s.supplierEmail) + '">' + esc(s.supplierEmail) + '</a>' : '—') +
      item('رقم الاتصال', esc(s.contactNumber || '—'), 'ltr') +
      item('العنوان', esc(s.supplierAddress || '—'), '') +
      item('تاريخ الإضافة', esc(UI.formatDate(s.createdAt))) +
      '</dl><div class="detail-section">ملخص التعاملات</div><dl class="detail-grid">' +
      item('عدد الطلبات', String(totals.total)) +
      item('إجمالي المبالغ', esc(UI.formatMoney(totals.totalAmount))) +
      '</dl>';
    UI.modal({
      title: s.supplierName, subtitle: 'بيانات المورد والمبالغ المرتبطة به', size: 'lg', body: body,
      actions: [
        { label: 'إغلاق', className: 'btn-secondary' },
        { label: 'نسخ الآيبان', className: 'btn-secondary', icon: 'copy', onClick: function () { copyText(s.ibanNumber || ''); return false; } },
        { label: 'إنشاء طلب دفعة', className: 'btn-primary', icon: 'plus', onClick: function () { location.href = 'add-payment.html?supplier=' + encodeURIComponent(s.id); return false; } }
      ]
    });
  }

  function copyText(text) {
    if (!text) { UI.toast('لا يوجد آيبان لنسخه.', 'warn'); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { UI.toast('تم نسخ الآيبان.', 'success'); }, function () { UI.toast('تعذّر النسخ من المتصفح.', 'error'); });
    } else {
      UI.toast('المتصفح لا يدعم النسخ التلقائي.', 'warn');
    }
  }
})();
