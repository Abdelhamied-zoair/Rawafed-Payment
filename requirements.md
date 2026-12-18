# C4 Payments — Requirements

Source: user request "إعادة هيكلة للمشروع وتصحيح للأخطاء وإعادة توجيه للمسارات وروابط اللينكات وتصحيح للألوان والريسبونسيف"
applied to the attached `C4Payments.zip` (static Arabic RTL payment/supplier app with localStorage).

## Functional requirements

1. **Login** (`index.html`): Arabic form, email + password, demo mode accepts any valid email and password of
   3+ characters. Role derived from the email (admin/super → superuser, manager → admin, approver → approver,
   otherwise user) or from the users list. Redirect to `next=` page when provided, else dashboard. Already
   signed-in users are redirected to the dashboard. "Forgot password" explains the demo flow. Session persists
   in `localStorage`.
2. **Dashboard** (`home.html`): greeting, totals of payments by status, suppliers, amount summary, five quick
   action cards (add supplier, payment request, search payments, search suppliers, report), latest payments.
3. **Add supplier** (`add-supplier.html`): required name, tax number, bank, IBAN; optional address, email,
   phone. Client validation (IBAN pattern `CCkk…`, email, phone), duplicate detection for name/tax/IBAN.
   Success toast then redirect to supplier search; cancel returns.
4. **Add payment request** (`add-payment.html`): supplier autocomplete search with dropdown; supplier
   details auto-filled read-only; payment type (invoice, advance, other), project name, amount, notes;
   invoice number and image upload (max 2 MB, preview) required for invoice type; optional request details
   (title, reference, due date, description). New request starts as `pending`. Validation messages are inline.
   Supports `?supplier=<id>` preselect.
5. **Search payments** (`search-requests.html`): keyword, status, type, date-from/to; filters synced to the
   URL; status filter can be preset by sidebar links; table of name/status/date/type/amount/invoice; detail
   modal; admins, superusers and approvers can approve/reject a request.
6. **Search suppliers** (`search-suppliers.html`): keyword (name/email/tax/phone), bank, dates; autocomplete;
   table and detail modal; link to create a payment request for the supplier.
7. **Reports** (`report.html`): metrics (users, suppliers, payments, pending amount), status breakdown chart,
   notifications (mark read/all read), supplier notes. `?view=` switches tabs.
8. **Activity log** (`history.html`): every create/approve/reject/login event recorded in `activity`.
9. **Settings** (`settings.html`, admin/superuser): profile (name, email), system preferences (currency,
   date format, items per page, approval mode, language), notifications toggles, role permissions matrix,
   dark mode. Saved to `localStorage` and applied app-wide.
10. **Users** (`users.html`, admin/superuser): list, add, edit role, delete with guards (no self-delete, keep at
    least one superuser, no duplicate email).
11. **Shared layout**: one topbar + sidebar rendered by `js/layout.js`; working settings link on every page,
    notifications panel, user menu, logout, theme toggle, global search, responsive drawer.

## Non-functional requirements

- Arabic RTL (`dir="rtl"`, `lang="ar"`), Cairo font, all spacing/borders direction-aware.
- One color system (CSS variables) with light/dark themes; semantic status colors.
- Responsive: desktop (≥1024), tablet (768–1023), mobile (<768), small (<480); stacked table cards on
  mobile; drawer navigation; forms collapse to one column.
- No dead links: every `href` resolves to an existing file or a real in-page action.
- User-entered text escaped before rendering (no XSS via `innerHTML`).
- Original localStorage data remains readable (keys and field names preserved, roles migrated).
- Demo seed data on first run only; no repeated duplication.
