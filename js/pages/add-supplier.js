/* C4 Payments - add supplier */
(function () {
  'use strict';
  var C4 = window.C4;
  if (!C4 || C4.redirected || C4.denied) return;
  var UI = C4.UI;
  var Store = C4.Store;

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('supplierForm');
    if (!form) return;
    var ibanInput = document.getElementById('ibanNumber');
    var saveBtn = document.getElementById('saveSupplier');
    var anotherBtn = document.getElementById('saveAnother');

    function collect() {
      return {
        supplierName: document.getElementById('supplierName').value.trim(),
        taxNumber: document.getElementById('taxNumber').value.trim(),
        bankName: document.getElementById('bankName').value.trim(),
        ibanNumber: C4.normalizeIban(ibanInput.value),
        supplierEmail: document.getElementById('supplierEmail').value.trim(),
        contactNumber: document.getElementById('contactNumber').value.trim(),
        supplierAddress: document.getElementById('supplierAddress').value.trim()
      };
    }

    // Normalise IBAN while typing/blurring (keeps caret simple: apply on blur/change only)
    ibanInput.addEventListener('blur', function () {
      var v = C4.normalizeIban(ibanInput.value);
      if (ibanInput.value !== v) ibanInput.value = v;
    });
    ibanInput.addEventListener('input', function () {
      var err = form.querySelector('[data-field="ibanNumber"]');
      if (err) err.classList.remove('has-error');
      var e = document.querySelector('[data-error-for="ibanNumber"]');
      if (e) e.hidden = true;
    });

    form.addEventListener('input', function (e) {
      var field = e.target.closest('.field');
      if (field) {
        field.classList.remove('has-error');
        var msg = field.querySelector('.field-error');
        if (msg) msg.hidden = true;
      }
    });

    function persist(data) {
      var errors = C4.validateSupplier(data, Store.suppliers());
      UI.applyErrors(form, errors);
      if (C4.hasErrors(errors)) {
        UI.toast('يرجى تصحيح الحقول المحددة قبل الحفظ.', 'error');
        return false;
      }
      var row = Store.addSupplier(data);
      var me = C4.Auth.get();
      Store.log('supplier', 'إضافة مورد: ' + row.supplierName + ' - ' + row.bankName, me && me.email);
      Store.addNotification('مورد جديد: ' + row.supplierName, me && me.email);
      if (C4.layout) C4.layout.refreshBadges();
      return true;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      UI.setLoading(saveBtn, true, 'جارٍ الحفظ…');
      setTimeout(function () {
        if (persist(collect())) {
          UI.toast('تم إضافة المورد بنجاح. جارٍ فتح دليل الموردين…', 'success');
          var q = encodeURIComponent(collect().supplierName);
          setTimeout(function () { location.href = 'search-suppliers.html' + C4.buildQuery({ q: q }); }, 650);
        } else {
          UI.setLoading(saveBtn, false);
        }
      }, 350);
    });

    anotherBtn.addEventListener('click', function () {
      UI.setLoading(anotherBtn, true, 'جارٍ الحفظ…');
      setTimeout(function () {
        var name = collect().supplierName;
        if (persist(collect())) {
          UI.toast('تم حفظ "' + name + '". يمكنك إضافة مورد آخر.', 'success');
          form.reset();
          UI.clearErrors(form);
          ibanInput.value = '';
          document.getElementById('supplierName').focus();
        }
        UI.setLoading(anotherBtn, false);
      }, 350);
    });
  });
})();
