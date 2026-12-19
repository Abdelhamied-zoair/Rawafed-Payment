/* C4 Payments - login page */
(function () {
  'use strict';
  var C4 = window.C4;
  if (!C4) return;
  var UI = C4.UI;
  var q = C4.parseQuery(location.search);
  var next = C4.safeNext(q.next);

  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  var form = document.getElementById('loginForm');
  if (!form) return;
  var alertEl = document.getElementById('authAlert');
  var alertText = document.getElementById('authAlertText');
  var btn = document.getElementById('loginBtn');
  var emailInput = document.getElementById('email');
  var passwordInput = document.getElementById('password');
  var remember = document.getElementById('remember');

  function showAlert(message, type) {
    alertText.textContent = message;
    alertEl.className = 'alert alert--' + (type || 'error');
    alertEl.hidden = false;
  }
  function hideAlert() { alertEl.hidden = true; }

  [emailInput, passwordInput].forEach(function (input) {
    input.addEventListener('input', function () {
      hideAlert();
      C4.UI.applyErrors(form, {});
    });
  });

  document.getElementById('togglePassword').addEventListener('click', function () {
    var show = passwordInput.type === 'password';
    passwordInput.type = show ? 'text' : 'password';
    this.innerHTML = '<i class="fa-solid fa-' + (show ? 'eye-slash' : 'eye') + '" aria-hidden="true"></i>';
    this.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
  });

  document.querySelectorAll('[data-demo]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      emailInput.value = chip.getAttribute('data-demo');
      passwordInput.value = '123456';
      hideAlert();
      C4.UI.applyErrors(form, {});
      UI.toast('تم تعبئة بيانات الحساب التجريبي. اضغط "دخول".', 'info');
      btn.focus();
    });
  });

  document.getElementById('forgotBtn').addEventListener('click', function () {
    var email = emailInput.value.trim();
    if (!email) {
      showAlert('اكتب بريدك الإلكتروني أولًا ثم اضغط "نسيت كلمة المرور؟".', 'error');
      emailInput.focus();
      return;
    }
    showAlert('هذا نظام تجريبي يعتمد على بيانات المتصفح. تواصل مع مدير النظام لإعادة تعيين كلمة المرور.', 'info');
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    hideAlert();
    var email = emailInput.value.trim();
    var password = passwordInput.value;
    var errors = {};
    if (!email) errors.email = 'البريد الإلكتروني مطلوب';
    else if (!C4.validateEmail(email)) errors.email = 'صيغة البريد الإلكتروني غير صحيحة';
    if (!password) errors.password = 'كلمة المرور مطلوبة';
    else if (password.length < 3) errors.password = 'كلمة المرور من 3 أحرف على الأقل';
    C4.UI.applyErrors(form, errors);
    if (Object.keys(errors).length) { showAlert('تحقق من البيانات المدخلة ثم حاول مرة أخرى.'); return; }

    UI.setLoading(btn, true, 'جارٍ تسجيل الدخول…');
    setTimeout(function () {
      var result = C4.Auth.login(email, password, remember.checked);
      if (!result.ok) {
        UI.setLoading(btn, false);
        showAlert(result.error);
        return;
      }
      showAlert('مرحبًا ' + result.user.name + '، جارٍ فتح الصفحات المتاحة لحسابك…', 'success');
      setTimeout(function () {
        UI.setLoading(btn, false);
        var landing = (result.user.role === 'user' || result.user.role === 'approver') ? 'search-requests.html?status=pending' : 'home.html';
        location.replace(next || landing);
      }, 700);
    }, 450);
  });
})();
