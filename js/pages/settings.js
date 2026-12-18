/* C4 Payments - settings */
(function () {
  'use strict';
  var C4 = window.C4;
  if (!C4 || C4.redirected || C4.denied) return;
  var UI = C4.UI;
  var Store = C4.Store;
  var esc = UI.escape;
  var me = C4.Auth.get();

  document.addEventListener('DOMContentLoaded', function () {
    var settings = Store.settings();

    /* Account */
    document.querySelector('[data-account-avatar]').textContent = C4.initials(me.name);
    document.querySelector('[data-account-name]').textContent = me.name;
    document.querySelector('[data-account-email]').textContent = me.email;
    document.querySelector('[data-account-role]').innerHTML = UI.roleBadge(me.role);
    document.getElementById('accName').value = me.name;
    document.getElementById('accEmail').value = me.email;
    document.getElementById('accLanguage').value = settings.language || 'ar';

    document.getElementById('accountForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var form = e.target;
      var name = document.getElementById('accName').value.trim();
      var email = document.getElementById('accEmail').value.trim().toLowerCase();
      var errors = {};
      if (name.length < 2) errors.name = 'الاسم من حرفين على الأقل';
      if (!C4.validateEmail(email)) errors.email = 'البريد الإلكتروني غير صحيح';
      var users = Store.users();
      if (!errors.email && users.some(function (u) { return String(u.email).toLowerCase() === email && String(u.email).toLowerCase() !== me.email; })) errors.email = 'هذا البريد مستخدم لحساب آخر';
      UI.applyErrors(form, errors);
      if (C4.hasErrors(errors)) { UI.toast('تحقق من البيانات قبل الحفظ.', 'error'); return; }

      var idx = users.findIndex(function (u) { return String(u.email).toLowerCase() === me.email; });
      if (idx >= 0) { users[idx].name = name; users[idx].email = email; } else { users.push({ id: C4.Store.uid('u'), email: email, name: name, role: me.role, createdAt: new Date().toISOString() }); }
      Store.saveUsers(users);
      me = Object.assign({}, me, { name: name, email: email });
      Store.write(C4.KEYS.user, me);
      try { if (sessionStorage.getItem(C4.KEYS.user)) sessionStorage.setItem(C4.KEYS.user, JSON.stringify(me)); } catch (err) { /* ignore */ }
      Store.saveSettings({ language: document.getElementById('accLanguage').value });
      if (C4.layout && C4.layout.refreshUser) C4.layout.refreshUser(me);
      document.querySelector('[data-account-avatar]').textContent = C4.initials(name);
      document.querySelector('[data-account-name]').textContent = name;
      document.querySelector('[data-account-email]').textContent = email;
      Store.log('settings', 'تحديث بيانات الحساب', email);
      UI.toast('تم حفظ بيانات الحساب.', 'success');
    });

    /* Preferences */
    document.getElementById('prefCurrency').value = settings.currency;
    document.getElementById('prefDateFormat').value = settings.dateFormat;
    document.getElementById('prefItems').value = String(settings.itemsPerPage);
    var darkToggle = document.getElementById('prefDarkMode');
    darkToggle.checked = C4.Theme.isDark();
    darkToggle.addEventListener('change', function () {
      C4.Theme.set(darkToggle.checked);
      var top = document.getElementById('themeToggle');
      if (top) top.innerHTML = UI.icon(darkToggle.checked ? 'sun' : 'moon');
      UI.toast(darkToggle.checked ? 'تم تفعيل الوضع الداكن.' : 'تم تفعيل الوضع الفاتح.', 'info');
    });
    document.getElementById('prefForm').addEventListener('submit', function (e) {
      e.preventDefault();
      Store.saveSettings({
        currency: document.getElementById('prefCurrency').value,
        dateFormat: document.getElementById('prefDateFormat').value,
        itemsPerPage: Number(document.getElementById('prefItems').value)
      });
      Store.log('settings', 'تحديث التفضيلات العامة (العملة: ' + document.getElementById('prefCurrency').value + ')', me.email);
      UI.toast('تم حفظ التفضيلات. ستُطبّق عند فتح أي صفحة.', 'success');
    });

    /* Notifications */
    document.querySelectorAll('[data-notif]').forEach(function (input) {
      input.checked = !!settings.notifications[input.getAttribute('data-notif')];
    });
    document.getElementById('notifFrequency').value = settings.notifications.frequency || 'instant';
    document.getElementById('notifForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var next = {};
      document.querySelectorAll('[data-notif]').forEach(function (i) { next[i.getAttribute('data-notif')] = i.checked; });
      next.frequency = document.getElementById('notifFrequency').value;
      Store.saveSettings({ notifications: next });
      Store.log('settings', 'تحديث إعدادات الإشعارات', me.email);
      UI.toast('تم حفظ إعدادات الإشعارات.', 'success');
    });

    /* Password (demo) */
    document.getElementById('passwordForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var form = e.target;
      var current = document.getElementById('pwCurrent').value;
      var next = document.getElementById('pwNext').value;
      var confirm = document.getElementById('pwConfirm').value;
      var errors = {};
      if (current.length < 3) errors.current = 'كلمة المرور الحالية مطلوبة';
      if (next.length < 6) errors.next = 'كلمة المرور الجديدة من 6 أحرف على الأقل';
      if (confirm !== next) errors.confirm = 'كلمتا المرور غير متطابقتين';
      UI.applyErrors(form, errors);
      if (C4.hasErrors(errors)) return;
      form.reset();
      Store.log('settings', 'طلب تغيير كلمة المرور (وضع تجريبي)', me.email);
      UI.toast('تم تسجيل طلب تغيير كلمة المرور. (وضع تجريبي)', 'success');
    });

    /* Permissions */
    var permRole = 'admin';
    var perms = C4.clone(settings.permissions || C4.DEFAULT_PERMISSIONS);
    function renderPerms() {
      var data = perms[permRole] || {};
      document.getElementById('permGroups').innerHTML = C4.PERMISSION_GROUPS.map(function (g) {
        return '<div class="perm-group"><h4>' + esc(g.title) + '</h4><div class="perm-items">' + g.items.map(function (it) {
          return '<label class="check"><input type="checkbox" data-perm="' + esc(it.key) + '"' + (data[it.key] ? ' checked' : '') + '> ' + esc(it.label) + '</label>';
        }).join('') + '</div></div>';
      }).join('');
    }
    document.querySelectorAll('.perm-tabs [data-role]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.perm-tabs [data-role]').forEach(function (b) { b.classList.remove('is-active'); b.setAttribute('aria-selected', 'false'); });
        btn.classList.add('is-active');
        btn.setAttribute('aria-selected', 'true');
        permRole = btn.getAttribute('data-role');
        renderPerms();
      });
    });
    renderPerms();
    document.getElementById('permForm').addEventListener('submit', function (e) {
      e.preventDefault();
      document.querySelectorAll('[data-perm]').forEach(function (i) { perms[permRole][i.getAttribute('data-perm')] = i.checked; });
      Store.saveSettings({ permissions: perms });
      Store.log('settings', 'تحديث صلاحيات الدور: ' + C4.ROLE_LABELS[permRole], me.email);
      UI.toast('تم حفظ صلاحيات دور "' + C4.ROLE_LABELS[permRole] + '".', 'success');
    });
  });
})();
