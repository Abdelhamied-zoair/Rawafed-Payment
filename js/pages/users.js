/* C4 Payments - user management (admin / superuser) */
(function () {
  'use strict';
  var C4 = window.C4;
  if (!C4 || C4.redirected || C4.denied) return;
  var UI = C4.UI;
  var Store = C4.Store;
  var esc = UI.escape;
  var me = C4.Auth.get();

  function roleOptions(selected) {
    var allowed = me.role === 'superuser' ? C4.ROLES : ['user', 'approver'];
    if (selected && allowed.indexOf(selected) < 0) allowed = allowed.concat([selected]);
    return allowed.map(function (r) {
      return '<option value="' + r + '"' + (r === selected ? ' selected' : '') + '>' + C4.ROLE_LABELS[r] + '</option>';
    }).join('');
  }

  function superuserCount(excludeId) {
    return Store.users().filter(function (u) { return C4.normalizeRole(u.role) === 'superuser' && String(u.id) !== String(excludeId || ''); }).length;
  }

  function renderSummary() {
    var users = Store.users();
    var counts = C4.ROLES.map(function (r) { return { role: r, n: users.filter(function (u) { return C4.normalizeRole(u.role) === r; }).length }; });
    var tones = { superuser: 'purple', admin: 'azure', approver: 'teal', user: 'amber' };
    document.getElementById('roleSummary').innerHTML = counts.map(function (c) {
      return '<article class="stat stat--' + tones[c.role] + '"><span class="stat-icon">' + UI.icon(c.role === 'user' ? 'user' : c.role === 'approver' ? 'user-check' : 'user-shield') + '</span>' +
        '<p class="stat-label">' + C4.ROLE_LABELS[c.role] + '</p><p class="stat-value">' + c.n + '</p><p class="stat-note">حساب</p></article>';
    }).join('');
    document.getElementById('usersSummary').textContent = users.length + ' حساب مسجل';
  }

  function render() {
    var q = document.getElementById('userSearch').value.trim().toLowerCase();
    var users = Store.users().slice().sort(function (a, b) { return new Date(b.createdAt || 0) - new Date(a.createdAt || 0); });
    var rows = users.filter(function (u) { return !q || (u.name + ' ' + u.email).toLowerCase().indexOf(q) >= 0; });
    var body = document.querySelector('#usersTable tbody');
    if (!rows.length) { body.innerHTML = UI.emptyRow(5, q ? 'لا يوجد مستخدمون مطابقون للبحث.' : 'لا يوجد مستخدمون بعد.', 'users'); return; }
    body.innerHTML = rows.map(function (u) {
      var self = String(u.email).toLowerCase() === me.email;
      var lastSuper = C4.normalizeRole(u.role) === 'superuser' && superuserCount(u.id) === 0;
      var canManageTarget = me.role === 'superuser' || ['user', 'approver'].indexOf(C4.normalizeRole(u.role)) >= 0;
      return '<tr>' +
        '<td data-label="المستخدم" data-full><div class="user-cell">' + UI.avatar(u.name) + '<span class="uc-meta"><strong>' + esc(u.name) + (self ? '<span class="me-tag">أنت</span>' : '') + '</strong><small class="ltr">' + esc(u.email) + '</small></span></div></td>' +
        '<td data-label="الدور">' + UI.roleBadge(u.role) + '</td>' +
        '<td data-label="المورد المرتبط">' + esc((Store.suppliers().find(function (s) { return String(s.id) === String(u.supplierId); }) || {}).supplierName || '—') + '</td>' +
        '<td data-label="تاريخ الإضافة" class="hide-mobile num">' + esc(u.createdAt ? UI.formatDate(u.createdAt) : '—') + '</td>' +
        '<td data-label="إجراءات" class="cell-actions"><span class="table-actions">' +
          (canManageTarget ? '<button type="button" class="btn btn-secondary btn-sm" data-edit="' + esc(u.id) + '" title="تعديل"><i class="fa-solid fa-pen" aria-hidden="true"></i><span class="hide-mobile">تعديل</span></button>' : '<span class="muted small">إدارة مدير النظام محمية</span>') +
          (canManageTarget ? '<button type="button" class="btn btn-danger btn-sm" data-del="' + esc(u.id) + '"' + (self || lastSuper ? ' disabled' : '') + ' title="' + (self ? 'لا يمكنك حذف حسابك' : lastSuper ? 'يجب الإبقاء على مدير نظام واحد' : 'حذف') + '"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>' : '') +
        '</span></td></tr>';
    }).join('');
    body.querySelectorAll('[data-edit]').forEach(function (b) { b.addEventListener('click', function () { openUserForm(b.getAttribute('data-edit')); }); });
    body.querySelectorAll('[data-del]').forEach(function (b) { b.addEventListener('click', function () { removeUser(b.getAttribute('data-del')); }); });
  }

  function openUserForm(id) {
    var users = Store.users();
    var user = id ? users.find(function (u) { return String(u.id) === String(id); }) : null;
    if (user && me.role !== 'superuser' && ['user', 'approver'].indexOf(C4.normalizeRole(user.role)) < 0) { UI.toast('لا يمكنك تعديل حساب المدير أو مدير النظام.', 'error'); return; }
    var isEdit = !!user;
    var self = isEdit && String(user.email).toLowerCase() === me.email;
    var supplierOptions = '<option value="">اختر المورد المرتبط</option>' + Store.suppliers().map(function (s) { return '<option value="' + esc(s.id) + '"' + (String((user && user.supplierId) || '') === String(s.id) ? ' selected' : '') + '>' + esc(s.supplierName) + '</option>'; }).join('');
    var body =
      '<div class="form-grid" style="grid-template-columns: 1fr">' +
      '<div class="field" data-field="name"><label for="mName">الاسم <span class="req">*</span></label><input class="input" id="mName" maxlength="60" value="' + (user ? esc(user.name) : '') + '" placeholder="اسم المستخدم" autofocus><p class="field-error" data-error-for="name" hidden></p></div>' +
      '<div class="field" data-field="email"><label for="mEmail">البريد الإلكتروني <span class="req">*</span></label><input class="input ltr" type="email" id="mEmail" maxlength="120" value="' + (user ? esc(user.email) : '') + '" placeholder="user@company.com"><p class="field-error" data-error-for="email" hidden></p></div>' +
      '<div class="field" data-field="role"><label for="mRole">الدور <span class="req">*</span></label><select class="select" id="mRole">' + roleOptions(user ? C4.normalizeRole(user.role) : 'user') + '</select>' +
        (self ? '<p class="hint">لا يمكنك تغيير دور حسابك الحالي هنا.</p>' : '') + '<p class="field-error" data-error-for="role" hidden></p></div>' +
      '<div class="field" data-field="supplierId" id="supplierLinkField"><label for="mSupplier">المورد المرتبط بحساب المورد</label><select class="select" id="mSupplier">' + supplierOptions + '</select><p class="hint">يُستخدم هذا الربط لحصر طلبات المورد بحسابه فقط.</p><p class="field-error" data-error-for="supplierId" hidden></p></div>' +
      '</div>';
    setTimeout(function () { var role = document.getElementById('mRole'); var field = document.getElementById('supplierLinkField'); if (role && field) { field.hidden = role.value !== 'user'; role.addEventListener('change', function () { field.hidden = role.value !== 'user'; }); } }, 0);
    var m = UI.modal({
      title: isEdit ? 'تعديل المستخدم' : 'إضافة مستخدم',
      subtitle: isEdit ? 'تحديث بيانات الحساب ودوره' : 'سيُسجَّل الدخول بأي كلمة مرور في الوضع التجريبي',
      body: body,
      actions: [
        { label: 'إلغاء', className: 'btn-secondary' },
        {
          label: isEdit ? 'حفظ التعديلات' : 'إضافة المستخدم', className: 'btn-primary', icon: 'floppy-disk',
          onClick: function () {
            var form = m.body;
            var data = { name: document.getElementById('mName').value.trim(), email: document.getElementById('mEmail').value.trim().toLowerCase(), role: self ? C4.normalizeRole(user.role) : document.getElementById('mRole').value, supplierId: document.getElementById('mSupplier').value };
            var errors = C4.validateUser(data, Store.users(), { ignoreId: user ? user.id : null });
            if (data.role === 'user' && !data.supplierId) errors.supplierId = 'اختر المورد الذي يمثله هذا الحساب';
            if (self) delete errors.role;
            if (errors.role && isEdit && user && C4.normalizeRole(user.role) === 'superuser' && data.role !== 'superuser' && superuserCount(user.id) === 0) {
              errors.role = 'يجب الإبقاء على مدير نظام واحد على الأقل';
            }
            UI.applyErrors(form, errors);
            if (C4.hasErrors(errors)) return false;
            var rows = Store.users();
            if (isEdit) {
              var target = rows.find(function (u) { return String(u.id) === String(user.id); });
              Object.assign(target, data); if (data.role !== 'user') target.supplierId = null;
            } else {
              rows.push({ id: C4.Store.uid('u'), name: data.name, email: data.email, role: data.role, supplierId: data.role === 'user' ? data.supplierId : null, createdAt: new Date().toISOString() });
            }
            Store.saveUsers(rows);
            Store.log('user', (isEdit ? 'تعديل مستخدم: ' : 'إضافة مستخدم: ') + data.name + ' (' + C4.ROLE_LABELS[data.role] + ')', me.email);
            if (!isEdit) Store.addNotification('مستخدم جديد: ' + data.name, me.email);
            renderSummary();
            render();
            UI.toast(isEdit ? 'تم حفظ تعديلات المستخدم.' : 'تمت إضافة المستخدم بنجاح.', 'success');
            return true;
          }
        }
      ]
    });
  }

  function removeUser(id) {
    var users = Store.users();
    var user = users.find(function (u) { return String(u.id) === String(id); });
    if (!user) return;
    if (me.role !== 'superuser' && ['user', 'approver'].indexOf(C4.normalizeRole(user.role)) < 0) { UI.toast('لا يمكنك حذف حساب المدير أو مدير النظام.', 'error'); return; }
    if (String(user.email).toLowerCase() === me.email) { UI.toast('لا يمكنك حذف حسابك الحالي.', 'error'); return; }
    if (C4.normalizeRole(user.role) === 'superuser' && superuserCount(user.id) === 0) { UI.toast('يجب الإبقاء على مدير نظام واحد على الأقل.', 'error'); return; }
    UI.confirm({ title: 'حذف المستخدم', message: 'هل تريد حذف حساب "' + user.name + '" (' + user.email + ')؟', confirmLabel: 'حذف', danger: true, icon: 'trash-can' }).then(function (ok) {
      if (!ok) return;
      Store.saveUsers(Store.users().filter(function (u) { return String(u.id) !== String(id); }));
      Store.log('user', 'حذف مستخدم: ' + user.name, me.email);
      renderSummary();
      render();
      UI.toast('تم حذف المستخدم.', 'success');
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderSummary();
    render();
    document.getElementById('addUserBtn').addEventListener('click', function () { openUserForm(null); });
    document.getElementById('userSearch').addEventListener('input', render);
  });
})();
