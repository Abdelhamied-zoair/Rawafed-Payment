# C4 Payments — Architecture

## Overview

C4 Payments is a static, client-side web application (HTML + CSS + vanilla JavaScript) for a payment-requests
and supplier-management workflow. It was reorganized from the original flat export. There is no server and no
build step: every page is plain HTML that loads shared CSS/JS, and all data lives in the browser's
`localStorage` under the same keys the original app used, so existing local data keeps working.

## Directory structure

```
/
├── index.html              Login page (entry point)
├── home.html               Dashboard
├── add-payment.html        Create a payment request
├── add-supplier.html       Create a supplier
├── search-requests.html    Search / filter payments
├── search-suppliers.html   Search / filter suppliers
├── report.html             Reports (?view=overview|notifications|notes)
├── history.html            Activity log
├── settings.html           System settings (admin + superuser)
├── users.html              User management (admin + superuser)
├── css/
│   ├── base.css            Design tokens, reset, typography, shared components
│   ├── layout.css          Topbar, sidebar, drawer, footer, responsive shell
│   └── pages.css           Page-specific blocks (auth, forms, tables, reports, settings)
├── js/
│   ├── core.js             Store, seeds, validators, formatting, toast, modal, auth, theme
│   ├── layout.js           Renders topbar/sidebar, routing, drawer, menus, logout, search
│   ├── pages/*.js          One script per page (home, add-payment, ...)
│   └── (lib helpers live inside core.js and are exported for Node tests)
├── tests/                  Node built-in test runner for pure logic
└── manus-routes.json       Route manifest
```

## Shell and routing

Each page declares itself with `<body data-page="…" data-auth="required|guest" data-roles="…">`. `core.js`
runs the access guard before paint, then `layout.js` injects the single shared topbar and sidebar. All
navigation uses plain `<a href>` links to real HTML files, so there is no JavaScript-driven navigation to
break. The active sidebar item is derived from the current file name plus query parameters (`status`, `view`).

Route map (all relative to the site root):

| Page | URL | Access |
| --- | --- | --- |
| Login | `index.html` | guest |
| Dashboard | `home.html` | any signed-in user |
| Payment request | `add-payment.html` | any signed-in user |
| Add supplier | `add-supplier.html` | any signed-in user |
| Payments search | `search-requests.html?q=&status=&type=&from=&to=` | any signed-in user |
| Suppliers search | `search-suppliers.html?q=&bank=&from=&to=` | any signed-in user |
| Reports | `report.html?view=overview|notifications|notes` | any signed-in user |
| Activity log | `history.html` | any signed-in user |
| Settings | `settings.html` | admin, superuser |
| Users | `users.html` | admin, superuser |

## Data model (localStorage)

| Key | Shape |
| --- | --- |
| `currentUser` | `{ email, name, role }` |
| `users` | `[{ id, email, name, role, createdAt }]` |
| `suppliers` | `[{ id, supplierName, taxNumber, bankName, ibanNumber, supplierEmail, supplierAddress, contactNumber, createdAt }]` |
| `payments` | `[{ id, status: pending|accepted|cancel, paymentType: invoice|advance|other, projectName, requestTitle, amount, notes, supplierId, supplierName, invoiceNumber, invoiceImageName, createdAt, … }]` |
| `notifications` | `[{ id, title, from, time, status: read|unread }]` |
| `supplierNotes` | `[{ supplierName, taxNumber, bankName, ibanNumber, note, createdAt }]` |
| `activity` | `[{ type, text, user, time }]` |
| `settings` | `{ currency, dateFormat, itemsPerPage, language, notifications…, permissions… }` |
| `darkMode`, `siteVisits` | existing preferences kept from the original app |

Roles: `superuser`, `admin`, `approver`, `user`. The old values `super` and `pro` are migrated to
`superuser` and `approver` on load.

## Design

- **Design movement**: Enterprise Swiss-modern admin interface — calm, dense but breathable, logical.
- **Core principles**: One palette from tokens; direction-aware layout (logical CSS properties, RTL first);
  information hierarchy through weight and surface rather than decoration; every action has feedback.
- **Color philosophy**: Deep navy conveys trust for financial operations; the C4 azure is the single
  actionable color (links, primary buttons, active nav). Status colors are semantic only: amber = pending,
  green = completed, red = rejected. Neutral greys handle surfaces and text. Dark mode swaps surfaces,
  never hue semantics.
- **Layout paradigm**: Persistent right-side rail (RTL) + top bar; content column with wide, scrollable
  data surfaces. On smaller screens the rail becomes an overlay drawer.
- **Signature elements**: (1) rounded "C4" wordmark tile with azure gradient; (2) 3px azure bar on the
  inline-start edge of the active nav item; (3) stat tiles with a tinted icon chip.
- **Interaction philosophy**: Immediate validation, optimistic toast feedback, destructive actions confirmed.
- **Animation**: 150–220ms ease-out for hover/press, drawer 240ms, no animation on data tables.
- **Typography system**: Cairo (300–800) for Arabic + Latin; headings 700, body 400/500, captions 600 at
  12px with letter-spacing 0; tabular numerals for amounts.
- **Brand essence**: A dependable internal payment desk for Core Code teams — precise, calm, quick.
- **Brand voice**: Short, direct Arabic. Example: "تم إرسال الطلب، سيظهر الآن ضمن المعلقة." /
  "لم نجد أي نتائج مطابقة."
- **Wordmark & logo**: "C4" in a navy-to-azure rounded square with a small ledger-line glyph; text
  "C4 Payments" next to it.
- **Signature brand color**: C4 Azure `#1f57e8`.

## Accessibility and responsiveness

Semantic landmarks, labeled inputs, visible focus rings, `aria-expanded`/`aria-current`, keyboard-navigable
menus and modals. Breakpoints: 1024px (drawer), 768px (compact topbar), 640px (stacked tables),
480px (single-column forms). Layout uses `margin-inline-start`, `inset-inline-start` and logical borders so
the whole app mirrors correctly for RTL.

## Tests

`node --test tests/` runs pure-logic tests (validators, filters, role mapping, currency/date formatting,
IBAN/tax normalization) extracted from `core.js` via its UMD export.
