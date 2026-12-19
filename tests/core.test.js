'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C4 = require('../js/core.js');

test('normalizeRole migrates legacy role names', () => {
  assert.equal(C4.normalizeRole('super'), 'superuser');
  assert.equal(C4.normalizeRole('SUPER_ADMIN'), 'superuser');
  assert.equal(C4.normalizeRole('pro'), 'approver');
  assert.equal(C4.normalizeRole('admin'), 'admin');
  assert.equal(C4.normalizeRole('guest'), 'user');
  assert.equal(C4.normalizeRole(undefined), 'user');
});

test('roleFromEmail derives demo roles', () => {
  assert.equal(C4.roleFromEmail('admin@c4payments.com'), 'superuser');
  assert.equal(C4.roleFromEmail('abdelhamid@c4payments.com'), 'superuser');
  assert.equal(C4.displayNameFromEmail('abdelhamid@c4payments.com', 'superuser'), 'abdelhamid');
  assert.equal(C4.roleFromEmail('manager@c4payments.com'), 'admin');
  assert.equal(C4.roleFromEmail('approver@x.com'), 'approver');
  assert.equal(C4.roleFromEmail('user@x.com'), 'user');
  assert.equal(C4.canManageUsers('super'), true);
  assert.equal(C4.canManageUsers('approver'), false);
  assert.equal(C4.canReviewPayments('approver'), true);
  assert.equal(C4.canReviewPayments('user'), false);
  assert.equal(C4.canReviewPayments('approver'), true);
  assert.equal(C4.canReviewPayments('admin'), true);
  assert.equal(C4.isSupplierRole('user'), true);
  assert.equal(C4.isSupplierRole('approver'), false);
  assert.equal(C4.DEFAULT_PERMISSIONS.user.approvePayments, false);
  assert.equal(C4.DEFAULT_PERMISSIONS.approver.manageUsers, false);
});

test('escapeHtml neutralises markup', () => {
  assert.equal(C4.escapeHtml('<b>"x" & \'y\'</b>'), '&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');
  assert.equal(C4.escapeHtml(null), '');
});

test('IBAN normalisation and validation', () => {
  assert.equal(C4.normalizeIban(' eg38 0019-0005 '), 'EG3800190005');
  assert.equal(C4.isValidIban('EG380019000500000000263180002'), true);
  assert.equal(C4.isValidIban('SA0380000000608010167519'), true);
  assert.equal(C4.isValidIban('EG123'), false);
  assert.equal(C4.isValidIban('1234567890123456'), false);
});

test('validateSupplier reports required fields and duplicates', () => {
  const existing = [{ id: 1, supplierName: 'شركة ألف', taxNumber: '1001001', ibanNumber: 'EG380019000500000000263180002' }];
  const bad = C4.validateSupplier({}, []);
  assert.ok(bad.supplierName && bad.taxNumber && bad.bankName && bad.ibanNumber);
  const dup = C4.validateSupplier({ supplierName: 'شركة ألف', taxNumber: '2002002', bankName: 'بنك', ibanNumber: 'EG380019000500000000263180003' }, existing);
  assert.equal(dup.supplierName, 'يوجد مورد مسجّل بنفس الاسم');
  const dupIban = C4.validateSupplier({ supplierName: 'جديد', taxNumber: '2002002', bankName: 'بنك', ibanNumber: 'EG38 0019 0005 0000 0000 2631 8000 2' }, existing);
  assert.ok(dupIban.ibanNumber.includes('الآيبان'));
  const ok = C4.validateSupplier({ supplierName: 'جديد', taxNumber: '2002002', bankName: 'بنك', ibanNumber: 'EG380019000500000000263180003', supplierEmail: 'a@b.co', contactNumber: '01012345678' }, existing);
  assert.deepEqual(ok, {});
  const sameRecord = C4.validateSupplier({ supplierName: 'شركة ألف', taxNumber: '1001001', bankName: 'بنك', ibanNumber: 'EG380019000500000000263180002' }, existing, { ignoreId: 1 });
  assert.deepEqual(sameRecord, {});
});

test('validatePayment enforces invoice rules', () => {
  const base = { paymentType: 'advance', projectName: 'P', supplierId: 1, amount: 10 };
  assert.deepEqual(C4.validatePayment(base), {});
  const inv = C4.validatePayment(Object.assign({}, base, { paymentType: 'invoice' }));
  assert.ok(inv.invoiceNumber && inv.invoiceImage);
  assert.deepEqual(C4.validatePayment(Object.assign({}, base, { paymentType: 'invoice', invoiceNumber: 'INV1' }), { fileProvided: true }), {});
  assert.ok(C4.validatePayment(Object.assign({}, base, { amount: 0 })).amount);
  assert.ok(C4.validatePayment({}).supplierId);
});

test('filterPayments by keyword, status, type and dates', () => {
  const rows = [
    { id: 1, status: 'pending', paymentType: 'invoice', requestTitle: 'توريد معدات', supplierName: 'ألف', createdAt: '2026-12-10T10:00:00' },
    { id: 2, status: 'accepted', paymentType: 'advance', requestTitle: 'دفعة مقدمة', supplierName: 'بيتا', createdAt: '2026-12-14T10:00:00' },
    { id: 3, status: 'cancel', paymentType: 'other', notes: 'رسوم', supplierName: 'جاما', createdAt: '2026-12-16T23:30:00' }
  ];
  assert.equal(C4.filterPayments(rows, { status: 'pending' }).length, 1);
  assert.equal(C4.filterPayments(rows, { type: 'advance' })[0].id, 2);
  assert.equal(C4.filterPayments(rows, { q: 'معدات' })[0].id, 1);
  assert.equal(C4.filterPayments(rows, { q: 'فاتورة' })[0].id, 1);
  assert.equal(C4.filterPayments(rows, { from: '2026-12-14', to: '2026-12-16' }).length, 2);
  assert.equal(C4.filterPayments(rows, { q: 'لا شيء' }).length, 0);
});

test('filterSuppliers by bank and keyword', () => {
  const rows = [
    { supplierName: 'ألف', bankName: 'البنك الأهلي المصري', taxNumber: '1', createdAt: '2026-12-01T00:00:00' },
    { supplierName: 'بيتا', bankName: 'بنك مصر', contactNumber: '01099998888', createdAt: '2026-12-09T00:00:00' }
  ];
  assert.equal(C4.filterSuppliers(rows, { bank: 'بنك مصر' }).length, 1);
  assert.equal(C4.filterSuppliers(rows, { bank: 'الأهلي' })[0].supplierName, 'ألف');
  assert.equal(C4.filterSuppliers(rows, { q: '0109' })[0].supplierName, 'بيتا');
  assert.equal(C4.filterSuppliers(rows, { from: '2026-12-05' }).length, 1);
});

test('parseQuery / buildQuery round-trip', () => {
  assert.deepEqual(C4.parseQuery('?status=pending&q=%D9%85%D8%B4&empty='), { status: 'pending', q: 'مش' });
  assert.equal(C4.buildQuery({ status: 'accepted', q: '', x: null }), '?status=accepted');
  assert.equal(C4.buildQuery({}), '');
});

test('safeNext only allows local html pages', () => {
  assert.equal(C4.safeNext('users.html'), 'users.html');
  assert.equal(C4.safeNext('search-requests.html?status=pending'), 'search-requests.html?status=pending');
  assert.equal(C4.safeNext('https://evil.com'), null);
  assert.equal(C4.safeNext('//evil.com/x.html'), null);
  assert.equal(C4.safeNext('index.html'), null);
  assert.equal(C4.safeNext(null), null);
});

test('formatMoney and formatDate respect settings', () => {
  assert.equal(C4.formatMoney(1234.5, 'SAR'), '1,234.50 ر.س');
  assert.equal(C4.formatMoney(1000, 'EGP'), '1,000 ج.م');
  assert.equal(C4.formatDate('2026-03-07T12:00:00', 'dd/mm/yyyy'), '07/03/2026');
  assert.equal(C4.formatDate('2026-03-07T12:00:00', 'mm/dd/yyyy'), '03/07/2026');
  assert.equal(C4.formatDate('2026-03-07T12:00:00', 'yyyy-mm-dd'), '2026-03-07');
});

test('computeStats aggregates by status', () => {
  const s = C4.computeStats([
    { status: 'pending', amount: 100 }, { status: 'accepted', amount: 50 },
    { status: 'accepted', amount: 25 }, { status: 'cancel', amount: 999 }, { amount: 10 }
  ], [{}, {}], [{}, {}, {}]);
  assert.equal(s.total, 5);
  assert.equal(s.pending, 2);
  assert.equal(s.accepted, 2);
  assert.equal(s.cancel, 1);
  assert.equal(s.totalAmount, 1184);
  assert.equal(s.pendingAmount, 110);
  assert.equal(s.acceptedAmount, 75);
  assert.equal(s.suppliers, 2);
  assert.equal(s.users, 3);
});

test('deepMerge keeps defaults for missing keys', () => {
  const merged = C4.deepMerge({ a: { x: 1, y: 2 }, b: 1 }, { a: { y: 9 } });
  assert.deepEqual(merged, { a: { x: 1, y: 9 }, b: 1 });
});
