/* C4 Payments - add payment request */
(function () {
  'use strict';
  var C4 = window.C4;
  if (!C4 || C4.redirected || C4.denied) return;
  var UI = C4.UI;
  var Store = C4.Store;
  var esc = UI.escape;

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('paymentForm');
    var supplierInput = document.getElementById('supplierSearch');
    var supplierList = document.getElementById('supplierList');
    var supplierId = document.getElementById('supplierId');
    var detailsEl = document.getElementById('supplierDetails');
    var supplierHint = document.getElementById('supplierHint');
    var typeEl = document.getElementById('paymentType');
    var invoiceFields = document.getElementById('invoiceFields');
    var detailsToggle = document.getElementById('toggleDetails');
    var additional = document.getElementById('additionalFields');
    var imageInput = document.getElementById('invoiceImage');
    var preview = document.getElementById('invoicePreview');
    var fileName = document.getElementById('invoiceFileName');
    var iconEl = document.getElementById('invoiceIcon');
    var submitBtn = document.getElementById('submitPayment');
    var activeIndex = -1;
    var shown = [];
    var selected = null;
    var detailsVisible = false;
    var imageData = '';

    var symbol = C4.CURRENCIES[UI.currency()] ? C4.CURRENCIES[UI.currency()].symbol : 'ر.س';
    document.querySelectorAll('[data-currency-symbol]').forEach(function (el) { el.textContent = symbol; });

    var me = C4.Auth.get();
    var isSupplier = me && me.role === 'user';
    var linkedSupplier = isSupplier ? Store.suppliers().find(function (s) { return String(s.id) === String(me.supplierId || ''); }) : null;
    function getSuppliers() { return isSupplier ? (linkedSupplier ? [linkedSupplier] : []) : Store.suppliers(); }
    if (isSupplier && !linkedSupplier) { supplierHint.textContent = 'لا يوجد مورد مرتبط بحسابك. تواصل مع المدير لربط الحساب بسجل المورد.'; submitBtn.disabled = true; }
    if (isSupplier) {
      document.querySelectorAll('a[href="add-supplier.html"], a[href="search-suppliers.html"]').forEach(function (link) { link.hidden = true; });
      if (linkedSupplier) selectSupplier(linkedSupplier);
    }
    function matches(s, q) {
      if (!q) return true;
      var needle = q.toLowerCase();
      return [s.supplierName, s.supplierEmail, s.taxNumber, s.bankName, s.ibanNumber, s.contactNumber]
        .some(function (v) { return String(v || '').toLowerCase().indexOf(needle) >= 0; });
    }
    function highlight(value, q) {
      var text = esc(value || '');
      if (!q) return text;
      var raw = String(value || '');
      var pos = raw.toLowerCase().indexOf(q.toLowerCase());
      if (pos < 0) return text;
      return esc(raw.slice(0, pos)) + '<mark>' + esc(raw.slice(pos, pos + q.length)) + '</mark>' + esc(raw.slice(pos + q.length));
    }
    function renderList(query) {
      var q = String(query || '').trim();
      shown = getSuppliers().filter(function (s) { return matches(s, q); }).slice(0, 8);
      activeIndex = -1;
      if (!shown.length) {
        supplierList.innerHTML = isSupplier ? '<div class="combo-empty">لا يوجد مورد مرتبط بحسابك. تواصل مع المدير.</div>' : '<div class="combo-empty">لا توجد نتائج. يمكنك <a href="add-supplier.html">إضافة مورد جديد</a>.</div>';
      } else {
        supplierList.innerHTML = shown.map(function (s, i) {
          return '<button type="button" class="combo-item" role="option" aria-selected="false" data-index="' + i + '">' +
            '<span class="combo-icon"><i class="fa-solid fa-building" aria-hidden="true"></i></span>' +
            '<span class="combo-text"><strong>' + highlight(s.supplierName, q) + '</strong>' +
              '<small>' + highlight(s.bankName || 'بدون بنك', q) + ' · ' + highlight(s.taxNumber || '—', q) + '</small></span>' +
            '</button>';
        }).join('');
      }
      supplierList.hidden = false;
      supplierInput.setAttribute('aria-expanded', 'true');
      supplierList.querySelectorAll('[data-index]').forEach(function (b) {
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('click', function () { selectSupplier(shown[Number(b.getAttribute('data-index'))]); });
      });
    }
    function hideList() {
      supplierList.hidden = true;
      supplierInput.setAttribute('aria-expanded', 'false');
      activeIndex = -1;
    }
    function updateActive(delta) {
      var nodes = Array.prototype.slice.call(supplierList.querySelectorAll('[data-index]'));
      if (!nodes.length) return;
      activeIndex = (activeIndex + delta + nodes.length) % nodes.length;
      nodes.forEach(function (n, i) {
        var active = i === activeIndex;
        n.classList.toggle('active', active);
        n.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      nodes[activeIndex].scrollIntoView({ block: 'nearest' });
    }
    function selectSupplier(s) {
      if (!s) return;
      selected = s;
      supplierId.value = s.id;
      supplierInput.value = s.supplierName;
      detailsEl.innerHTML =
        '<div class="detail-item"><dt>البريد الإلكتروني</dt><dd class="ltr">' + esc(s.supplierEmail || '—') + '</dd></div>' +
        '<div class="detail-item"><dt>الرقم الضريبي</dt><dd class="mono ltr">' + esc(s.taxNumber || '—') + '</dd></div>' +
        '<div class="detail-item"><dt>البنك</dt><dd>' + esc(s.bankName || '—') + '</dd></div>' +
        '<div class="detail-item"><dt>رقم الآيبان</dt><dd class="mono ltr">' + esc(s.ibanNumber || '—') + '</dd></div>';
      detailsEl.hidden = false;
      supplierHint.textContent = 'تم اختيار المورد. ستُحفظ بياناته مع الطلب.';
      hideList();
      UI.applyErrors(form, {});
      updateSummary();
    }
    function clearSupplier() {
      selected = null;
      supplierId.value = '';
      detailsEl.hidden = true;
      detailsEl.innerHTML = '';
      supplierHint.textContent = 'اكتب للبحث ثم اختر المورد من القائمة، أو اضغط على الحقل لعرض كل الموردين.';
      updateSummary();
    }

    supplierInput.addEventListener('focus', function () { renderList(supplierInput.value); });
    supplierInput.addEventListener('input', function () {
      clearSupplier();
      renderList(supplierInput.value);
      var field = supplierInput.closest('.field');
      if (field) field.classList.remove('has-error');
    });
    supplierInput.addEventListener('blur', function () { setTimeout(hideList, 160); });
    supplierInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (supplierList.hidden) renderList(supplierInput.value); else updateActive(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (!supplierList.hidden) updateActive(-1); }
      else if (e.key === 'Enter' && !supplierList.hidden) {
        e.preventDefault();
        if (activeIndex >= 0) selectSupplier(shown[activeIndex]);
        else if (shown.length === 1) selectSupplier(shown[0]);
      } else if (e.key === 'Escape') hideList();
    });

    // Optional preselected supplier from link
    var qs = C4.parseQuery(location.search);
    if (qs.supplier) {
      var pre = getSuppliers().find(function (s) { return String(s.id) === String(qs.supplier); });
      if (pre) selectSupplier(pre);
    }

    typeEl.addEventListener('change', function () {
      var invoice = typeEl.value === 'invoice';
      invoiceFields.hidden = !invoice;
      if (!invoice) {
        document.getElementById('invoiceNumber').value = '';
        imageInput.value = '';
        fileName.textContent = 'PNG أو JPG، بحد أقصى 2 ميجابايت';
        preview.hidden = true; preview.removeAttribute('src'); iconEl.hidden = false; imageData = '';
      }
      var field = typeEl.closest('.field');
      if (field) field.classList.remove('has-error');
      updateSummary();
    });

    detailsToggle.addEventListener('click', function () {
      detailsVisible = !detailsVisible;
      additional.hidden = !detailsVisible;
      detailsToggle.setAttribute('aria-expanded', detailsVisible ? 'true' : 'false');
      detailsToggle.innerHTML = '<i class="fa-solid fa-plus" aria-hidden="true"></i> ' + (detailsVisible ? 'إخفاء تفاصيل الطلب الإضافية' : 'تفاصيل الطلب الإضافية (اختياري)');
    });

    imageInput.addEventListener('change', function () {
      var f = imageInput.files && imageInput.files[0];
      imageData = '';
      preview.hidden = true; preview.removeAttribute('src'); iconEl.hidden = false;
      if (!f) { fileName.textContent = 'PNG أو JPG، بحد أقصى 2 ميجابايت'; return; }
      if (f.size > 2 * 1024 * 1024) {
        imageInput.value = '';
        fileName.textContent = 'الملف كبير جدًا؛ الحد الأقصى 2 ميجابايت';
        UI.toast('صورة الفاتورة يجب ألا تتجاوز 2 ميجابايت.', 'error');
        return;
      }
      if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) {
        imageInput.value = '';
        fileName.textContent = 'صيغة غير مدعومة';
        UI.toast('اختر صورة بصيغة PNG أو JPG أو WEBP أو GIF.', 'error');
        return;
      }
      fileName.textContent = f.name + ' · ' + Math.ceil(f.size / 1024) + ' KB';
      var reader = new FileReader();
      reader.onload = function () { imageData = String(reader.result || ''); preview.src = imageData; preview.hidden = false; iconEl.hidden = true; };
      reader.readAsDataURL(f);
    });

    form.addEventListener('input', function (e) {
      var f = e.target.closest('.field');
      if (f) { f.classList.remove('has-error'); var err = f.querySelector('.field-error'); if (err) err.hidden = true; }
      updateSummary();
    });

    function collect() {
      return {
        supplierId: supplierId.value,
        paymentType: typeEl.value,
        projectName: document.getElementById('projectName').value.trim(),
        amount: document.getElementById('amount').value,
        notes: document.getElementById('notes').value.trim(),
        invoiceNumber: document.getElementById('invoiceNumber').value.trim(),
        invoiceImageName: (imageInput.files && imageInput.files[0] && imageInput.files[0].name) || '',
        requestTitle: document.getElementById('requestTitle').value.trim(),
        requestRef: document.getElementById('requestRef').value.trim(),
        dueDate: document.getElementById('dueDate').value,
        requestDescription: document.getElementById('requestDescription').value.trim()
      };
    }

    function updateSummary() {
      var d = collect();
      var el = document.getElementById('formSummary');
      if (!el) return;
      if (selected && d.amount && Number(d.amount) > 0) el.textContent = selected.supplierName + ' · ' + UI.formatMoney(d.amount);
      else if (selected) el.textContent = selected.supplierName;
      else el.textContent = '';
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = collect();
      var errors = C4.validatePayment(data, { fileProvided: !!data.invoiceImageName, detailsVisible: detailsVisible });
      UI.applyErrors(form, errors);
      if (C4.hasErrors(errors)) {
        UI.toast('يرجى إكمال الحقول المطلوبة قبل الإرسال.', 'error');
        return;
      }
      UI.setLoading(submitBtn, true, 'جارٍ إرسال الطلب…');
      setTimeout(function () {
        var payload = Object.assign({}, data, {
          amount: Number(data.amount), status: 'pending', createdBy: me.email, createdByName: me.name, ownerEmail: me.email,
          supplierName: selected.supplierName, supplierEmail: selected.supplierEmail || '',
          taxNumber: selected.taxNumber || '', bankName: selected.bankName || '', ibanNumber: selected.ibanNumber || '',
          invoiceImageData: imageData
        });
        if (!payload.requestTitle) payload.requestTitle = payload.projectName;
        var row = Store.addPayment(payload);
        Store.log('payment', 'إنشاء طلب دفعة: ' + row.requestTitle + ' (' + UI.formatMoney(row.amount) + ')', me && me.email);
        Store.users().filter(function (u) { return ['admin', 'superuser', 'approver'].indexOf(C4.normalizeRole(u.role)) >= 0; }).forEach(function (u) { Store.addNotification('طلب دفعة جديد: ' + row.requestTitle, me.email, u.email); });
        if (C4.layout) C4.layout.refreshBadges();
        UI.toast('تم إرسال الطلب بنجاح وهو الآن بانتظار الاعتماد.', 'success');
        setTimeout(function () { location.href = 'search-requests.html?status=pending'; }, 650);
      }, 450);
    });
  });
})();
