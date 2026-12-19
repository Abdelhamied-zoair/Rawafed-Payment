# C4 Payments — Requirements

Source: original restructuring request plus the follow-up role-based access request (static Arabic RTL payment/supplier app with localStorage).

## Functional requirements

1. **Login** (`index.html`): only provisioned emails can sign in in demo mode; any password of 3+ characters is accepted. Role comes from the saved users list. Supplier and approver land on payment requests; administrators land on the dashboard. Session persists in browser storage.
2. **Dashboard** (`home.html`): greeting, totals of payments by status, suppliers, amount summary, quick actions and latest payments. Visible to administrators only.
3. **Add supplier** (`add-supplier.html`): required name, tax number, bank, IBAN; optional address, email,
   phone. Client validation (IBAN pattern `CCkk…`, email, phone), duplicate detection for name/tax/IBAN.
   Success toast then redirect to supplier search; cancel returns.
4. **Add payment request** (`add-payment.html`): supplier autocomplete search with dropdown; supplier
   details auto-filled read-only; payment type (invoice, advance, other), project name, amount, notes;
   invoice number and image upload (max 2 MB, preview) required for invoice type; optional request details
   (title, reference, due date, description). New request starts as `pending`. Validation messages are inline.
   Supports `?supplier=<id>` preselect.
5. **Search payments** (`search-requests.html`): keyword/status/type/date filters; supplier users see only their own pending/rejected requests and can request reminders or urgency. Approvers, admins and superusers can accept/reject; approvers can postpone and send a note to the request owner.
6. **Search suppliers** (`search-suppliers.html`): keyword (name/email/tax/phone), bank, dates; autocomplete;
   table and detail modal; link to create a payment request for the supplier.
7. **Reports** (`report.html`): metrics (users, suppliers, payments, pending amount), status breakdown chart,
   notifications (mark read/all read), supplier notes. `?view=` switches tabs.
8. **Activity log** (`history.html`): every create/approve/reject/login event recorded in `activity`.
9. **Settings** (`settings.html`, admin/superuser): profile (name, email), system preferences (currency,
   date format, items per page, approval mode, language), notifications toggles, role permissions matrix,
   dark mode. Saved to `localStorage` and applied app-wide.
10. **Users** (`users.html`, admin/superuser): list, create, promote supplier users to approver, edit permitted accounts, and delete with guards (no self-delete, keep at least one superuser, no duplicate email). Supplier users are linked to one supplier record.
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
- Role and ownership enforcement in this static build is client-side only; production requires server-side authentication and authorization.
