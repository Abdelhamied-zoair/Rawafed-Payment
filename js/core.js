/*
 * C4 Payments - core layer
 * Pure logic (exported for Node tests) + browser store, auth, theme and UI helpers.
 * Loaded synchronously in <head> so the access guard and theme run before paint.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.C4 = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * Constants
   * ------------------------------------------------------------------ */

  var KEYS = {
    user: 'currentUser',
    users: 'users',
    suppliers: 'suppliers',
    payments: 'payments',
    notifications: 'notifications',
    notes: 'supplierNotes',
    activity: 'activity',
    settings: 'settings',
    dark: 'darkMode',
    visits: 'siteVisits'
  };

  var ROLES = ['superuser', 'admin', 'approver', 'user'];

  /* Primary system administrator. It can still be renamed from users.html. */
  var PRIMARY_ADMIN = { id: 'u1', email: 'abdelhamid@c4payments.com', name: 'abdelhamid' };
  var LEGACY_ADMIN_EMAILS = ['admin@c4payments.com', 'admin@example.com'];

  var ROLE_LABELS = {
    superuser: 'مدير النظام',
    admin: 'مدير',
    approver: 'معتمد الدفعات',
    user: 'مورد'
  };

  var ROLE_CLASS = {
    superuser: 'badge--purple',
    admin: 'badge--info',
    approver: 'badge--teal',
    user: 'badge--neutral'
  };

  var STATUS = {
    pending: { label: 'معلق', cls: 'badge--warn' },
    accepted: { label: 'مكتمل', cls: 'badge--ok' },
    cancel: { label: 'مرفوض', cls: 'badge--err' }
  };

  var PAYMENT_TYPES = { invoice: 'فاتورة', advance: 'تحت الحساب', other: 'أخرى' };

  var CURRENCIES = {
    SAR: { label: 'ريال سعودي', symbol: 'ر.س' },
    EGP: { label: 'جنيه مصري', symbol: 'ج.م' },
    USD: { label: 'دولار أمريكي', symbol: '$' },
    EUR: { label: 'يورو', symbol: '€' }
  };

  var DATE_FORMATS = ['dd/mm/yyyy', 'mm/dd/yyyy', 'yyyy-mm-dd'];

  var PERMISSION_GROUPS = [
    {
      title: 'المدفوعات',
      items: [
        { key: 'viewPayments', label: 'عرض المدفوعات' },
        { key: 'addPayments', label: 'إضافة طلبات دفعة' },
        { key: 'editPayments', label: 'تعديل الطلبات' },
        { key: 'deletePayments', label: 'حذف الطلبات' },
        { key: 'approvePayments', label: 'اعتماد أو رفض الطلبات' }
      ]
    },
    {
      title: 'الموردون',
      items: [
        { key: 'viewSuppliers', label: 'عرض الموردين' },
        { key: 'manageSuppliers', label: 'إضافة وتعديل الموردين' }
      ]
    },
    {
      title: 'التقارير والإدارة',
      items: [
        { key: 'viewReports', label: 'عرض التقارير' },
        { key: 'manageUsers', label: 'إدارة المستخدمين' }
      ]
    }
  ];

  var DEFAULT_PERMISSIONS = {
    admin: {
      viewPayments: true, addPayments: true, editPayments: true, deletePayments: true,
      approvePayments: true, viewSuppliers: true, manageSuppliers: true, viewReports: true, manageUsers: true
    },
    approver: {
      viewPayments: true, addPayments: false, editPayments: false, deletePayments: false,
      approvePayments: true, viewSuppliers: false, manageSuppliers: false, viewReports: false, manageUsers: false
    },
    user: {
      viewPayments: true, addPayments: true, editPayments: false, deletePayments: false,
      approvePayments: false, viewSuppliers: false, manageSuppliers: false, viewReports: false, manageUsers: false
    }
  };

  var DEFAULT_SETTINGS = {
    currency: 'SAR',
    dateFormat: 'dd/mm/yyyy',
    itemsPerPage: 20,
    language: 'ar',
    approval: 'manual',
    notifications: {
      enabled: true, email: true, payment: true, status: true, supplier: false, user: true,
      frequency: 'instant'
    },
    permissions: DEFAULT_PERMISSIONS
  };

  /* ------------------------------------------------------------------ *
   * Small utilities (pure)
   * ------------------------------------------------------------------ */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function deepMerge(base, extra) {
    if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return base;
    var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    Object.keys(extra).forEach(function (k) {
      var b = out[k];
      var e = extra[k];
      if (b && e && typeof b === 'object' && !Array.isArray(b) && typeof e === 'object' && !Array.isArray(e)) {
        out[k] = deepMerge(b, e);
      } else if (e !== undefined) {
        out[k] = e;
      }
    });
    return out;
  }

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function normalizeRole(role) {
    var r = String(role || '').toLowerCase().trim();
    if (r === 'super' || r === 'super_admin' || r === 'superadmin') return 'superuser';
    if (r === 'pro') return 'approver';
    return ROLES.indexOf(r) >= 0 ? r : 'user';
  }

  function canManageUsers(role) { return ['admin', 'superuser'].indexOf(normalizeRole(role)) >= 0; }
  function canReviewPayments(role) { return ['admin', 'superuser', 'approver'].indexOf(normalizeRole(role)) >= 0; }
  function isAdminRole(role) { return canManageUsers(role); }
  function isSupplierRole(role) { return normalizeRole(role) === 'user'; }

  function roleFromEmail(email) {
    var local = String(email || '').split('@')[0].toLowerCase();
    if (/abdelhamid|abdlehamid|abdulhamid|anas|admin|super/.test(local)) return 'superuser';
    if (/manager/.test(local)) return 'admin';
    if (/approver/.test(local)) return 'approver';
    return 'user';
  }

  function displayNameFromEmail(email, role) {
    var fixed = { superuser: 'مدير النظام', admin: 'مدير العمليات', approver: 'معتمد الدفعات' };
    if (/abdelhamid|abdlehamid|abdulhamid/i.test(String(email || ''))) return PRIMARY_ADMIN.name;
    if (fixed[role]) return fixed[role];
    var local = String(email || '').split('@')[0].replace(/[._-]+/g, ' ').trim();
    if (!local) return 'مستخدم';
    return local.charAt(0).toUpperCase() + local.slice(1);
  }

  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
  }

  function normalizeIban(value) {
    return String(value || '').replace(/[\s-]+/g, '').toUpperCase();
  }

  /* Pattern only (no mod-97 checksum) so demo IBANs are accepted. */
  function isValidIban(value) {
    var iban = normalizeIban(value);
    if (iban.length < 15 || iban.length > 34) return false;
    return /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban);
  }

  function isValidPhone(value) {
    var v = String(value || '').replace(/[\s()\-.]/g, '');
    return /^\+?\d{8,15}$/.test(v);
  }

  function toDateKey(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function parseQuery(search) {
    var out = {};
    try {
      new URLSearchParams(search || '').forEach(function (v, k) {
        if (v !== '') out[k] = v;
      });
    } catch (e) { /* ignore malformed query */ }
    return out;
  }

  function buildQuery(obj) {
    var params = new URLSearchParams();
    Object.keys(obj || {}).forEach(function (k) {
      var v = obj[k];
      if (v !== '' && v !== null && v !== undefined) params.set(k, v);
    });
    var qs = params.toString();
    return qs ? '?' + qs : '';
  }

  function safeNext(next) {
    if (!next || typeof next !== 'string') return null;
    var v = next.trim();
    try { v = decodeURIComponent(v); } catch (e) { /* keep raw */ }
    if (!/^[a-z0-9_-]+\.html(\?[^\s#<>"']*)?$/i.test(v)) return null;
    if (v.toLowerCase().indexOf('index.html') === 0) return null;
    return v;
  }

  function formatMoney(amount, currency) {
    var code = CURRENCIES[currency] ? currency : 'SAR';
    var n = Number(amount);
    if (!isFinite(n)) n = 0;
    var text = n.toLocaleString('en-US', {
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2
    });
    return text + ' ' + CURRENCIES[code].symbol;
  }

  function formatDate(iso, pattern) {
    var d = iso instanceof Date ? iso : new Date(iso);
    if (isNaN(d.getTime())) return '-';
    var y = String(d.getFullYear());
    var m = pad2(d.getMonth() + 1);
    var day = pad2(d.getDate());
    switch (pattern) {
      case 'mm/dd/yyyy': return m + '/' + day + '/' + y;
      case 'yyyy-mm-dd': return y + '-' + m + '-' + day;
      default: return day + '/' + m + '/' + y;
    }
  }

  function formatDateTime(iso, pattern) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return formatDate(d, pattern) + ' · ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function sortNewest(rows) {
    return (rows || []).slice().sort(function (a, b) {
      return new Date(b.createdAt || b.time || 0) - new Date(a.createdAt || a.time || 0);
    });
  }

  function withinDates(iso, from, to) {
    var key = toDateKey(iso);
    if (!key) return false;
    if (from && key < from) return false;
    if (to && key > to) return false;
    return true;
  }

  function filterPayments(rows, filters) {
    var f = filters || {};
    var q = String(f.q || '').trim().toLowerCase();
    return (rows || []).filter(function (r) {
      if (f.status && r.status !== f.status) return false;
      if (f.type && r.paymentType !== f.type) return false;
      if ((f.from || f.to) && !withinDates(r.createdAt, f.from, f.to)) return false;
      if (q) {
        var hay = [
          r.requestTitle, r.projectName, r.notes, r.supplierName, r.invoiceNumber,
          r.requestRef, r.requestDescription, PAYMENT_TYPES[r.paymentType]
        ].map(function (v) { return String(v || '').toLowerCase(); }).join(' ');
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function filterSuppliers(rows, filters) {
    var f = filters || {};
    var q = String(f.q || '').trim().toLowerCase();
    var bank = String(f.bank || '').trim().toLowerCase();
    return (rows || []).filter(function (r) {
      if ((f.from || f.to) && !withinDates(r.createdAt, f.from, f.to)) return false;
      if (bank && String(r.bankName || '').toLowerCase().indexOf(bank) === -1) return false;
      if (q) {
        var hay = [r.supplierName, r.supplierEmail, r.taxNumber, r.contactNumber, r.ibanNumber, r.supplierAddress]
          .map(function (v) { return String(v || '').toLowerCase(); }).join(' ');
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function computeStats(payments, suppliers, users) {
    var rows = payments || [];
    var stats = {
      total: rows.length, pending: 0, accepted: 0, cancel: 0,
      totalAmount: 0, pendingAmount: 0, acceptedAmount: 0,
      suppliers: (suppliers || []).length, users: (users || []).length
    };
    rows.forEach(function (r) {
      var amount = Number(r.amount) || 0;
      stats.totalAmount += amount;
      if (r.status === 'accepted') { stats.accepted++; stats.acceptedAmount += amount; }
      else if (r.status === 'cancel') { stats.cancel++; }
      else { stats.pending++; stats.pendingAmount += amount; }
    });
    return stats;
  }

  function validateSupplier(data, existing, options) {
    var d = data || {};
    var opts = options || {};
    var errors = {};
    var others = (existing || []).filter(function (s) { return String(s.id) !== String(opts.ignoreId || ''); });
    var same = function (a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); };

    var name = String(d.supplierName || '').trim();
    if (!name) errors.supplierName = 'اسم المورد مطلوب';
    else if (name.length < 2) errors.supplierName = 'الاسم قصير جدًا';
    else if (others.some(function (s) { return same(s.supplierName, name); })) errors.supplierName = 'يوجد مورد مسجّل بنفس الاسم';

    var tax = String(d.taxNumber || '').trim();
    if (!tax) errors.taxNumber = 'الرقم الضريبي مطلوب';
    else if (!/^[A-Za-z0-9-]{5,20}$/.test(tax)) errors.taxNumber = 'الرقم الضريبي غير صالح (5–20 حرفًا أو رقمًا)';
    else if (others.some(function (s) { return same(s.taxNumber, tax); })) errors.taxNumber = 'الرقم الضريبي مسجّل لمورد آخر';

    if (!String(d.bankName || '').trim()) errors.bankName = 'اسم البنك مطلوب';

    var iban = normalizeIban(d.ibanNumber);
    if (!iban) errors.ibanNumber = 'رقم الآيبان مطلوب';
    else if (!isValidIban(iban)) errors.ibanNumber = 'صيغة الآيبان غير صحيحة (مثال: EG380019000500000000263180002)';
    else if (others.some(function (s) { return normalizeIban(s.ibanNumber) === iban; })) errors.ibanNumber = 'رقم الآيبان مسجّل لمورد آخر';

    if (d.supplierEmail && !validateEmail(d.supplierEmail)) errors.supplierEmail = 'البريد الإلكتروني غير صحيح';
    if (d.contactNumber && !isValidPhone(d.contactNumber)) errors.contactNumber = 'رقم الاتصال غير صحيح';

    return errors;
  }

  function validatePayment(data, options) {
    var d = data || {};
    var opts = options || {};
    var errors = {};
    if (!PAYMENT_TYPES[d.paymentType]) errors.paymentType = 'اختر نوع الدفعة';
    if (!String(d.projectName || '').trim()) errors.projectName = 'اسم المشروع مطلوب';
    if (!d.supplierId) errors.supplierId = 'اختر المورد من القائمة';
    var amount = Number(d.amount);
    if (!isFinite(amount) || amount <= 0) errors.amount = 'أدخل مبلغًا صحيحًا أكبر من صفر';
    if (d.paymentType === 'invoice') {
      if (!String(d.invoiceNumber || '').trim()) errors.invoiceNumber = 'رقم الفاتورة مطلوب';
      if (!opts.fileProvided && !d.invoiceImageName) errors.invoiceImage = 'صورة الفاتورة مطلوبة';
    }
    if (opts.detailsVisible && !String(d.requestTitle || '').trim()) errors.requestTitle = 'عنوان الطلب مطلوب';
    return errors;
  }

  function validateUser(data, existing, options) {
    var d = data || {};
    var opts = options || {};
    var errors = {};
    var others = (existing || []).filter(function (u) { return String(u.id) !== String(opts.ignoreId || ''); });
    var email = String(d.email || '').trim().toLowerCase();
    if (!email) errors.email = 'البريد الإلكتروني مطلوب';
    else if (!validateEmail(email)) errors.email = 'البريد الإلكتروني غير صحيح';
    else if (others.some(function (u) { return String(u.email || '').toLowerCase() === email; })) errors.email = 'البريد الإلكتروني مسجّل بالفعل';
    if (!String(d.name || '').trim()) errors.name = 'الاسم مطلوب';
    else if (String(d.name).trim().length < 2) errors.name = 'الاسم قصير جدًا';
    if (!ROLES.includes(d.role)) errors.role = 'اختر الدور';
    return errors;
  }

  function hasErrors(errors) { return Object.keys(errors || {}).length > 0; }

  /* ------------------------------------------------------------------ *
   * Storage (browser only)
   * ------------------------------------------------------------------ */

  var hasLS = typeof localStorage !== 'undefined';

  function read(key, fallback) {
    if (!hasLS) return fallback;
    try {
      var raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      var val = JSON.parse(raw);
      return val === null || val === undefined ? fallback : val;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    if (!hasLS) return false;
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function readText(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function daysAgo(n) { return new Date(Date.now() - n * 86400000).toISOString(); }

  function seedIfMissing(key, factory) {
    var raw = readText(key);
    if (raw !== null) {
      try { JSON.parse(raw); return false; } catch (e) { /* corrupt: replace */ }
    }
    write(key, factory());
    return true;
  }

  function seedIban(i) {
    var digits = String(1000000000000000000000000 + i * 1234567890123).slice(0, 25);
    return 'EG38' + digits;
  }

  function seedSuppliers() {
    var banks = ['البنك الأهلي المصري', 'بنك مصر', 'QNB مصر', 'بنك القاهرة', 'ADIB مصر'];
    var names = ['شركة ألف للتجارة', 'مؤسسة بيتا للمقاولات', 'تجارة جاما الدولية', 'حلول دلتا التقنية',
      'مزود إبسيلون للخدمات', 'شركة أوميغا للتوريدات', 'توريدات فيجا', 'خدمات كابا المتكاملة',
      'ألفا برو للحلول', 'سما التجارية'];
    return names.map(function (name, i) {
      return {
        id: 1001 + i,
        supplierName: name,
        taxNumber: String(100000000 + i * 7341),
        bankName: banks[i % banks.length],
        ibanNumber: seedIban(i + 1),
        supplierEmail: 'supplier' + (i + 1) + '@example.com',
        supplierAddress: 'القاهرة، مصر',
        contactNumber: '010' + String(10000000 + i * 1234567).slice(0, 8),
        createdAt: daysAgo(30 - i * 2)
      };
    });
  }

  function seedPayments() {
    var plan = [
      ['invoice', 'pending', 'توريد معدات لمشروع النخبة', 'مشروع النخبة', 18500, 1],
      ['advance', 'pending', 'دفعة مقدمة لمشروع الواحة', 'مشروع الواحة', 12000, 2],
      ['invoice', 'accepted', 'فاتورة صيانة الأنظمة', 'مشروع التحديث', 7450, 3],
      ['other', 'pending', 'مصروفات نقل وشحن', 'مشروع الرمال', 2600, 4],
      ['invoice', 'cancel', 'فاتورة مكررة', 'مشروع النخبة', 5400, 5],
      ['advance', 'accepted', 'دفعة توريد مواد', 'مشروع النخبة', 22000, 6],
      ['invoice', 'pending', 'فاتورة خدمات استشارية', 'مشروع التحديث', 9900, 7],
      ['invoice', 'accepted', 'فاتورة أجهزة الحاسب', 'مشروع الواحة', 31200, 8],
      ['other', 'pending', 'رسوم اشتراكات', 'الإدارة العامة', 1350, 9],
      ['invoice', 'cancel', 'فاتورة بدون مستندات', 'مشروع الرمال', 4700, 10],
      ['invoice', 'accepted', 'فاتورة برمجيات متخصصة', 'مشروع الرمال', 15800, 2],
      ['advance', 'pending', 'دفعة مقدمة لتجهيز الموقع', 'مشروع الواحة', 6400, 1]
    ];
    var suppliers = read(KEYS.suppliers, []);
    return plan.map(function (p, i) {
      var sup = suppliers[(p[5] - 1) % Math.max(suppliers.length, 1)] || { id: null, supplierName: '' };
      return {
        id: 2001 + i,
        status: p[1],
        paymentType: p[0],
        requestTitle: p[2],
        projectName: p[3],
        amount: p[4],
        notes: '',
        supplierId: sup.id,
        supplierName: sup.supplierName,
        invoiceNumber: p[0] === 'invoice' ? 'INV-2026-' + String(i + 1).padStart(4, '0') : '',
        invoiceImageName: p[0] === 'invoice' ? 'invoice-' + (i + 1) + '.png' : '',
        createdAt: daysAgo(24 - i * 2)
      };
    });
  }

  function seedUsers() {
    return [
      { id: PRIMARY_ADMIN.id, email: PRIMARY_ADMIN.email, name: PRIMARY_ADMIN.name, role: 'superuser', createdAt: daysAgo(60) },
      { id: 'u2', email: 'manager@c4payments.com', name: 'مدير العمليات', role: 'admin', createdAt: daysAgo(45) },
      { id: 'u3', email: 'approver@c4payments.com', name: 'معتمد الدفعات', role: 'approver', createdAt: daysAgo(30) },
      { id: 'u4', email: 'user@c4payments.com', name: 'مورد تجريبي', role: 'user', supplierId: 1001, createdAt: daysAgo(12) }
    ];
  }

  function seedNotifications() {
    return [
      { id: 'n1', title: 'طلب موافقة على دفعة توريد معدات', from: 'user@c4payments.com', time: daysAgo(0.02), status: 'unread' },
      { id: 'n2', title: 'تمت إضافة مورد جديد: سما التجارية', from: 'manager@c4payments.com', time: daysAgo(1), status: 'unread' },
      { id: 'n3', title: 'فاتورة صيانة الأنظمة جاهزة للمراجعة', from: 'approver@c4payments.com', time: daysAgo(2), status: 'unread' },
      { id: 'n4', title: 'التقرير الأسبوعي متاح', from: 'system', time: daysAgo(4), status: 'read' }
    ];
  }

  function seedNotes() {
    var sups = read(KEYS.suppliers, []).slice(0, 4);
    return sups.map(function (s, i) {
      return {
        supplierName: s.supplierName, taxNumber: s.taxNumber, bankName: s.bankName, ibanNumber: s.ibanNumber,
        note: ['تم التحقق من بيانات الحساب البنكي.', 'المورد معتمد ويمكن التعامل معه.', 'بانتظار إرفاق شهادة تسجيل ضريبية محدثة.', 'تم تحديث بيانات الاتصال.'][i],
        createdAt: daysAgo(i * 3 + 1)
      };
    });
  }

  function ensureSeed() {
    if (!hasLS) return;
    seedIfMissing(KEYS.users, seedUsers);
    seedIfMissing(KEYS.suppliers, seedSuppliers);
    seedIfMissing(KEYS.payments, seedPayments);
    seedIfMissing(KEYS.notifications, seedNotifications);
    seedIfMissing(KEYS.notes, seedNotes);
    seedIfMissing(KEYS.activity, function () {
      return [{ id: uid('act'), type: 'system', text: 'تم تهيئة بيانات تجريبية للنظام', user: 'system', time: daysAgo(5) }];
    });
    seedIfMissing(KEYS.settings, function () { return clone(DEFAULT_SETTINGS); });
    if (readText(KEYS.visits) === null) write(KEYS.visits, 0);
    migrate();
  }

  function migrate() {
    var users = read(KEYS.users, []);
    if (Array.isArray(users)) {
      var changed = false;
      users.forEach(function (u, i) {
        var r = normalizeRole(u.role);
        if (r !== u.role) { u.role = r; changed = true; }
        if (!u.id) { u.id = 'u-' + i + '-' + Math.random().toString(36).slice(2, 6); changed = true; }
        var email = String(u.email || '').toLowerCase();
        var isLegacyAdmin = u.id === PRIMARY_ADMIN.id || LEGACY_ADMIN_EMAILS.indexOf(email) >= 0 ||
          /^anas(@|$)/.test(email) || String(u.name || '').toLowerCase() === 'anas';
        if (isLegacyAdmin && (u.email !== PRIMARY_ADMIN.email || u.name !== PRIMARY_ADMIN.name)) {
          u.email = PRIMARY_ADMIN.email;
          u.name = PRIMARY_ADMIN.name;
          u.role = 'superuser';
          changed = true;
        }
        if (normalizeRole(u.role) === 'user' && !u.supplierId) {
          var linkedSupplier = read(KEYS.suppliers, []).find(function (supplier) { return String(supplier.supplierEmail || '').toLowerCase() === email; });
          if (!linkedSupplier && email === 'user@c4payments.com') linkedSupplier = read(KEYS.suppliers, [])[0];
          if (linkedSupplier) { u.supplierId = linkedSupplier.id; changed = true; }
        }
        if (!u.name) { u.name = displayNameFromEmail(u.email, r); changed = true; }
      });
      // One account per email; the primary admin wins over a renamed duplicate.
      var out = [];
      users.forEach(function (u) {
        var key = String(u.email || '').toLowerCase();
        var idx = key ? out.findIndex(function (x) { return String(x.email || '').toLowerCase() === key; }) : -1;
        if (idx === -1) { out.push(u); return; }
        if (u.id === PRIMARY_ADMIN.id) { out[idx] = u; changed = true; }
        else changed = true;
      });
      users = out;
      if (changed) write(KEYS.users, users);
    }
    var me = read(KEYS.user, null);
    if (me && typeof me === 'object') {
      var nr = normalizeRole(me.role);
      if (nr !== me.role) { me.role = nr; write(KEYS.user, me); }
      var meEmail = String(me.email || '').toLowerCase();
      if (LEGACY_ADMIN_EMAILS.indexOf(meEmail) >= 0 || /^anas(@|$)/.test(meEmail) || String(me.name || '').toLowerCase() === 'anas') {
        me.email = PRIMARY_ADMIN.email;
        me.name = PRIMARY_ADMIN.name;
        me.role = 'superuser';
        write(KEYS.user, me);
      }
    }
    var settings = read(KEYS.settings, null);
    if (settings && settings.permissions && settings.permissions.user && settings.permissions.user.approvePayments === false) {
      settings.permissions.user.approvePayments = true;
      write(KEYS.settings, settings);
    }
  }

  var Store = {
    read: read,
    write: write,
    uid: uid,
    seedIfMissing: seedIfMissing,

    users: function () { return read(KEYS.users, []); },
    saveUsers: function (rows) { return write(KEYS.users, rows); },
    suppliers: function () { return read(KEYS.suppliers, []); },
    saveSuppliers: function (rows) { return write(KEYS.suppliers, rows); },
    payments: function () { return read(KEYS.payments, []); },
    savePayments: function (rows) { return write(KEYS.payments, rows); },
    notifications: function () {
      var rows = read(KEYS.notifications, []);
      var me = read(KEYS.user, null);
      if (!me && typeof sessionStorage !== 'undefined') { try { me = JSON.parse(sessionStorage.getItem(KEYS.user)); } catch (e) { me = null; } }
      var email = me && String(me.email || '').toLowerCase();
      return email ? rows.filter(function (n) { return !n.to || String(n.to).toLowerCase() === email; }) : rows;
    },
    saveNotifications: function (rows) { return write(KEYS.notifications, rows); },
    notes: function () { return read(KEYS.notes, []); },
    saveNotes: function (rows) { return write(KEYS.notes, rows); },
    activity: function () { return read(KEYS.activity, []); },
    saveActivity: function (rows) { return write(KEYS.activity, rows.slice(0, 300)); },

    settings: function () { return deepMerge(clone(DEFAULT_SETTINGS), read(KEYS.settings, {})); },
    saveSettings: function (partial) {
      var next = deepMerge(Store.settings(), partial || {});
      write(KEYS.settings, next);
      return next;
    },

    addSupplier: function (data) {
      var rows = Store.suppliers();
      var row = Object.assign({}, data, { id: Date.now(), createdAt: new Date().toISOString() });
      rows.push(row);
      Store.saveSuppliers(rows);
      return row;
    },
    addPayment: function (data) {
      var rows = Store.payments();
      var row = Object.assign({ status: 'pending', createdAt: new Date().toISOString() }, data, { id: Date.now() });
      rows.push(row);
      Store.savePayments(rows);
      return row;
    },
    setPaymentStatus: function (id, status) {
      var rows = Store.payments();
      var found = null;
      rows.forEach(function (r) {
        if (String(r.id) === String(id)) { r.status = status; r.updatedAt = new Date().toISOString(); found = r; }
      });
      if (found) Store.savePayments(rows);
      return found;
    },
    updatePayment: function (id, changes) {
      var rows = Store.payments();
      var found = null;
      rows.forEach(function (r) {
        if (String(r.id) === String(id)) { Object.assign(r, changes || {}); r.updatedAt = new Date().toISOString(); found = r; }
      });
      if (found) Store.savePayments(rows);
      return found;
    },

    addNotification: function (title, from, to) {
      var rows = read(KEYS.notifications, []);
      rows.unshift({ id: uid('n'), title: title, from: from || 'system', to: to || '', time: new Date().toISOString(), status: 'unread' });
      Store.saveNotifications(rows.slice(0, 100));
    },
    markNotificationRead: function (id) {
      var rows = read(KEYS.notifications, []);
      var visible = Store.notifications().map(function (n) { return String(n.id); });
      rows.forEach(function (n) { if (String(n.id) === String(id) && visible.indexOf(String(n.id)) >= 0) n.status = 'read'; });
      Store.saveNotifications(rows);
    },
    markAllNotificationsRead: function () {
      var rows = read(KEYS.notifications, []);
      var visible = Store.notifications().map(function (n) { return String(n.id); });
      rows.forEach(function (n) { if (visible.indexOf(String(n.id)) >= 0) n.status = 'read'; });
      Store.saveNotifications(rows);
    },
    unreadCount: function () {
      return Store.notifications().filter(function (n) { return n.status !== 'read'; }).length;
    },

    log: function (type, text, userEmail) {
      var rows = Store.activity();
      rows.unshift({ id: uid('act'), type: type || 'system', text: text, user: userEmail || 'system', time: new Date().toISOString() });
      Store.saveActivity(rows);
    },

    visit: function () {
      var flag = null;
      try { flag = sessionStorage.getItem('c4_visited'); } catch (e) { flag = null; }
      if (flag) return Number(readText(KEYS.visits) || 0) || 0;
      try { sessionStorage.setItem('c4_visited', '1'); } catch (e) { /* ignore */ }
      var v = (Number(readText(KEYS.visits) || 0) || 0) + 1;
      write(KEYS.visits, v);
      return v;
    }
  };

  /* ------------------------------------------------------------------ *
   * Auth (browser only)
   * ------------------------------------------------------------------ */

  var Auth = {
    get: function () {
      var me = read(KEYS.user, null);
      if (!me && typeof sessionStorage !== 'undefined') {
        try { me = JSON.parse(sessionStorage.getItem(KEYS.user)); } catch (e) { me = null; }
      }
      if (!me || typeof me !== 'object' || !me.email) return null;
      var account = Store.users().find(function (u) { return String(u.email || '').toLowerCase() === String(me.email).toLowerCase(); });
      if (!account) { Auth.logout(); return null; }
      me.name = account.name || me.name;
      me.role = normalizeRole(account.role);
      me.supplierId = account.supplierId || null;
      try { if (localStorage.getItem(KEYS.user)) localStorage.setItem(KEYS.user, JSON.stringify(me)); else sessionStorage.setItem(KEYS.user, JSON.stringify(me)); } catch (e) { /* use session snapshot */ }
      return me;
    },
    login: function (email, password, remember) {
      var em = String(email || '').trim().toLowerCase();
      if (!em || !password) return { ok: false, error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' };
      if (!validateEmail(em)) return { ok: false, error: 'صيغة البريد الإلكتروني غير صحيحة.' };
      if (String(password).length < 3) return { ok: false, error: 'كلمة المرور يجب أن تكون 3 أحرف على الأقل.' };
      var match = Store.users().find(function (u) { return String(u.email || '').toLowerCase() === em; });
      if (!match) return { ok: false, error: 'هذا البريد غير مسجل. اطلب من مدير النظام إنشاء حساب لك.' };
      var role = normalizeRole(match.role);
      var name = match.name || displayNameFromEmail(em, role);
      var user = { email: em, name: name, role: role, supplierId: match.supplierId || null, since: new Date().toISOString() };
      try {
        localStorage.removeItem(KEYS.user);
        sessionStorage.removeItem(KEYS.user);
        if (remember === false) sessionStorage.setItem(KEYS.user, JSON.stringify(user));
        else localStorage.setItem(KEYS.user, JSON.stringify(user));
      } catch (e) { return { ok: false, error: 'تعذّر حفظ الجلسة في هذا المتصفح.' }; }
      Store.log('auth', 'تسجيل دخول: ' + user.name + ' (' + ROLE_LABELS[role] + ')', em);
      return { ok: true, user: user };
    },
    logout: function () {
      try { localStorage.removeItem(KEYS.user); } catch (e) { /* ignore */ }
      try { sessionStorage.removeItem(KEYS.user); } catch (e) { /* ignore */ }
    },
    isAdmin: function () { var u = Auth.get(); return !!u && canManageUsers(u.role); },
    canReview: function () { var u = Auth.get(); return !!u && canReviewPayments(u.role); }
  };

  /* ------------------------------------------------------------------ *
   * Theme
   * ------------------------------------------------------------------ */

  var Theme = {
    isDark: function () { return readText(KEYS.dark) === 'true'; },
    apply: function () {
      var dark = Theme.isDark();
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      return dark;
    },
    set: function (dark) {
      try { localStorage.setItem(KEYS.dark, dark ? 'true' : 'false'); } catch (e) { /* ignore */ }
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      return dark;
    },
    toggle: function () { return Theme.set(!Theme.isDark()); }
  };

  /* ------------------------------------------------------------------ *
   * UI helpers (browser only)
   * ------------------------------------------------------------------ */

  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function icon(name, cls) {
    return '<i class="fa-solid fa-' + name + (cls ? ' ' + cls : '') + '" aria-hidden="true"></i>';
  }

  var TOAST_ICONS = { success: 'circle-check', error: 'circle-exclamation', info: 'circle-info', warn: 'triangle-exclamation' };

  function toastStack() {
    var stack = document.getElementById('c4Toasts');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'c4Toasts';
      stack.className = 'toast-stack';
      stack.setAttribute('aria-live', 'polite');
      stack.setAttribute('aria-atomic', 'true');
      document.body.appendChild(stack);
    }
    return stack;
  }

  function toast(message, type) {
    var kind = type || 'success';
    var stack = toastStack();
    while (stack.children.length >= 4) stack.removeChild(stack.firstElementChild);
    var el = document.createElement('div');
    el.className = 'toast toast--' + kind;
    el.innerHTML = '<span class="toast-icon">' + icon(TOAST_ICONS[kind] || 'circle-check') + '</span>' +
      '<span class="toast-msg">' + escapeHtml(message) + '</span>' +
      '<button type="button" class="toast-close" aria-label="إغلاق">' + icon('xmark') + '</button>';
    stack.appendChild(el);
    var timer = setTimeout(function () { dismiss(); }, 3800);
    function dismiss() {
      clearTimeout(timer);
      el.classList.add('is-leaving');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
    }
    el.querySelector('.toast-close').addEventListener('click', dismiss);
    return el;
  }

  var modalState = null;

  function modalRoot() {
    var root = document.getElementById('c4Modal');
    if (!root) {
      root = document.createElement('div');
      root.id = 'c4Modal';
      root.className = 'modal-backdrop';
      root.hidden = true;
      root.addEventListener('click', function (e) { if (e.target === root) closeModal(); });
      document.body.appendChild(root);
    }
    return root;
  }

  function trapFocus(e) {
    if (!modalState || e.key !== 'Tab') return;
    var nodes = modalState.el.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])');
    if (!nodes.length) return;
    var first = nodes[0];
    var last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function closeModal() {
    if (!modalState) return;
    var st = modalState;
    modalState = null;
    document.removeEventListener('keydown', st.onKey);
    st.root.hidden = true;
    st.root.innerHTML = '';
    document.body.classList.remove('no-scroll');
    if (st.previous && st.previous.focus) { try { st.previous.focus(); } catch (e) { /* ignore */ } }
  }

  function modal(options) {
    var opts = options || {};
    var root = modalRoot();
    var previous = document.activeElement;
    root.innerHTML =
      '<div class="modal' + (opts.size === 'lg' ? ' modal--lg' : '') + (opts.size === 'sm' ? ' modal--sm' : '') + '" role="dialog" aria-modal="true" aria-labelledby="c4ModalTitle">' +
      '<div class="modal-head"><div><h2 class="modal-title" id="c4ModalTitle">' + escapeHtml(opts.title || '') + '</h2>' +
      (opts.subtitle ? '<p class="modal-subtitle">' + escapeHtml(opts.subtitle) + '</p>' : '') + '</div>' +
      '<button type="button" class="icon-btn modal-close" data-close aria-label="إغلاق">' + icon('xmark') + '</button></div>' +
      '<div class="modal-body">' + (opts.body || '') + '</div>' +
      (opts.actions && opts.actions.length ? '<div class="modal-foot"></div>' : '') +
      '</div>';
    var el = root.querySelector('.modal');
    var body = root.querySelector('.modal-body');
    var foot = root.querySelector('.modal-foot');
    root.hidden = false;
    document.body.classList.add('no-scroll');

    var onKey = function (e) {
      if (e.key === 'Escape' && opts.dismissible !== false) closeModal();
      trapFocus(e);
    };
    document.addEventListener('keydown', onKey);
    modalState = { root: root, el: el, previous: previous, onKey: onKey };

    function bind() {
      var closeBtn = root.querySelector('[data-close]');
      if (closeBtn) closeBtn.addEventListener('click', closeModal);
    }
    bind();

    (opts.actions || []).forEach(function (a) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ' + (a.className || 'btn-secondary');
      btn.innerHTML = (a.icon ? icon(a.icon) + ' ' : '') + escapeHtml(a.label);
      btn.addEventListener('click', function () {
        if (typeof a.onClick !== 'function') { closeModal(); return; }
        var result = a.onClick({ close: closeModal, body: body, el: el });
        if (result && typeof result.then === 'function') {
          btn.disabled = true;
          result.then(function (keep) { btn.disabled = false; if (keep !== false) closeModal(); }, function () { btn.disabled = false; });
        } else if (result !== false) {
          closeModal();
        }
      });
      foot.appendChild(btn);
    });

    setTimeout(function () {
      var target = body.querySelector('[autofocus], input:not([type=hidden]), select, textarea') || root.querySelector('[data-close]');
      if (target) target.focus();
    }, 20);

    return { close: closeModal, el: el, body: body };
  }

  function confirmDialog(options) {
    var o = options || {};
    return new Promise(function (resolve) {
      var done = false;
      modal({
        title: o.title || 'تأكيد الإجراء',
        body: '<p class="confirm-text">' + escapeHtml(o.message || '') + '</p>',
        size: 'sm',
        actions: [
          { label: o.cancelLabel || 'إلغاء', className: 'btn-secondary', onClick: function () { done = true; resolve(false); } },
          { label: o.confirmLabel || 'تأكيد', className: o.danger ? 'btn-danger' : 'btn-primary', icon: o.icon || null, onClick: function () { done = true; resolve(true); } }
        ]
      });
      var root = document.getElementById('c4Modal');
      var mo = new MutationObserver(function () {
        if (root.hidden && !done) { done = true; mo.disconnect(); resolve(false); }
      });
      mo.observe(root, { attributes: true, attributeFilter: ['hidden'] });
    });
  }

  function applyErrors(form, errors) {
    if (!form) return;
    qsa('.field', form).forEach(function (field) {
      var key = field.getAttribute('data-field');
      var input = field.querySelector('input:not([type=hidden]), select, textarea');
      var err = field.querySelector('.field-error');
      var msg = key && errors ? errors[key] : null;
      field.classList.toggle('has-error', !!msg);
      if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (err) { err.textContent = msg || ''; err.hidden = !msg; }
    });
    var first = form.querySelector('.has-error input:not([type=hidden]), .has-error select, .has-error textarea');
    if (first) first.focus();
  }

  function clearErrors(form) { applyErrors(form, {}); }

  function setLoading(btn, on, text) {
    if (!btn) return;
    if (on) {
      btn.dataset.label = btn.innerHTML;
      btn.disabled = true;
      btn.classList.add('is-loading');
      btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> ' + escapeHtml(text || 'جارٍ التنفيذ…');
    } else {
      btn.disabled = false;
      btn.classList.remove('is-loading');
      if (btn.dataset.label) btn.innerHTML = btn.dataset.label;
    }
  }

  function statusBadge(status) {
    var s = STATUS[status] || { label: status || '-', cls: 'badge--neutral' };
    return '<span class="badge ' + s.cls + '">' + escapeHtml(s.label) + '</span>';
  }

  function roleBadge(role) {
    var r = normalizeRole(role);
    return '<span class="badge ' + (ROLE_CLASS[r] || 'badge--neutral') + '">' + escapeHtml(ROLE_LABELS[r]) + '</span>';
  }

  function initials(name) {
    var parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }

  function avatar(name) { return '<span class="avatar" aria-hidden="true">' + escapeHtml(initials(name)) + '</span>'; }

  function emptyRow(cols, text, iconName) {
    return '<tr><td colspan="' + cols + '" class="empty-cell">' +
      '<div class="empty-state">' + icon(iconName || 'inbox', 'empty-icon') +
      '<p>' + escapeHtml(text || 'لا توجد بيانات لعرضها.') + '</p></div></td></tr>';
  }

  function emptyBlock(text, iconName) {
    return '<div class="empty-state">' + icon(iconName || 'inbox', 'empty-icon') + '<p>' + escapeHtml(text) + '</p></div>';
  }

  function currency() { return Store.settings().currency; }
  function dateFormat() { return Store.settings().dateFormat; }

  var UI = {
    qs: qs, qsa: qsa, icon: icon, escape: escapeHtml, toast: toast, modal: modal, confirm: confirmDialog,
    applyErrors: applyErrors, clearErrors: clearErrors, setLoading: setLoading,
    statusBadge: statusBadge, roleBadge: roleBadge, avatar: avatar, emptyRow: emptyRow, emptyBlock: emptyBlock,
    formatMoney: function (n) { return formatMoney(n, currency()); },
    formatDate: function (iso) { return formatDate(iso, dateFormat()); },
    formatDateTime: function (iso) { return formatDateTime(iso, dateFormat()); },
    currency: currency, dateFormat: dateFormat
  };

  /* ------------------------------------------------------------------ *
   * Guard (runs before paint because core.js is loaded in <head>)
   * ------------------------------------------------------------------ */

  var pageConfig = null;
  var denied = false;

  function readPageConfig() {
    var html = document.documentElement;
    return {
      page: html.getAttribute('data-page') || 'page',
      auth: html.getAttribute('data-auth') || 'required',
      roles: (html.getAttribute('data-roles') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean)
    };
  }

  function currentFile() {
    var f = location.pathname.split('/').pop() || 'index.html';
    return f;
  }

  function guard() {
    ensureSeed();
    Theme.apply();
    pageConfig = readPageConfig();
    var me = Auth.get();
    if (pageConfig.auth === 'guest') {
      if (me) {
        location.replace('home.html');
        return true;
      }
      return false;
    }
    if (!me) {
      var next = currentFile() + location.search;
      location.replace('index.html' + buildQuery({ next: next }));
      return true;
    }
    var file = currentFile();
    if ((me.role === 'user' || me.role === 'approver') && file === 'home.html') {
      location.replace('search-requests.html?status=pending');
      return true;
    }
    var rolePages = {
      user: ['add-payment.html', 'search-requests.html'],
      approver: ['search-requests.html'],
      admin: null, superuser: null
    };
    if (rolePages[me.role] && rolePages[me.role].indexOf(file) < 0) denied = true;
    if (me.role === 'user' && file === 'search-requests.html' && parseQuery(location.search).status === 'accepted') {
      location.replace('search-requests.html?status=pending');
      return true;
    }
    if (pageConfig.roles.length && pageConfig.roles.indexOf(me.role) === -1) denied = true;
    return false;
  }

  var redirected = false;
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    redirected = guard();
  }

  /* ------------------------------------------------------------------ *
   * Exports
   * ------------------------------------------------------------------ */

  var api = {
    KEYS: KEYS, ROLES: ROLES, ROLE_LABELS: ROLE_LABELS, STATUS: STATUS, PAYMENT_TYPES: PAYMENT_TYPES,
    CURRENCIES: CURRENCIES, DATE_FORMATS: DATE_FORMATS, PERMISSION_GROUPS: PERMISSION_GROUPS,
    DEFAULT_PERMISSIONS: DEFAULT_PERMISSIONS, DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    escapeHtml: escapeHtml, normalizeRole: normalizeRole, canManageUsers: canManageUsers,
    canReviewPayments: canReviewPayments, isAdminRole: isAdminRole, isSupplierRole: isSupplierRole, roleFromEmail: roleFromEmail,
    displayNameFromEmail: displayNameFromEmail, validateEmail: validateEmail, normalizeIban: normalizeIban,
    isValidIban: isValidIban, isValidPhone: isValidPhone, toDateKey: toDateKey, parseQuery: parseQuery,
    buildQuery: buildQuery, safeNext: safeNext, formatMoney: formatMoney, formatDate: formatDate,
    formatDateTime: formatDateTime, sortNewest: sortNewest, filterPayments: filterPayments,
    filterSuppliers: filterSuppliers, computeStats: computeStats, validateSupplier: validateSupplier,
    validatePayment: validatePayment, validateUser: validateUser, hasErrors: hasErrors, deepMerge: deepMerge,
    pad2: pad2, clone: clone, initials: initials, read: read, write: write, ensureSeed: ensureSeed,
    Store: Store, Auth: Auth, Theme: Theme, UI: UI, get page() { return pageConfig; },
    get denied() { return denied; }, get redirected() { return redirected; }
  };

  return api;
});
