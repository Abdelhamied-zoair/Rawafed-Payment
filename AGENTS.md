<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Rawafed architecture

- **Backend is Lovable Cloud.** No app data in browser storage (only the light/dark choice). Why: the original build kept everything in localStorage, so nothing was shared or protected.
- **Accounts are created only by server functions** in `src/lib/users.functions.ts` (privileged work in `users.server.ts`), after reading the caller's role with the caller's own session. Public sign-up stays off. Why: only a manager may create, edit or delete accounts.
- **Roles live in `public.user_roles`**, one per user; `src/lib/access.ts` holds the page and account rules for menus and route guards, and the database policies and server functions enforce the same rules. Change all three together, and keep `src/test/access.test.ts` in step.
- **Signed-in pages read and write in the browser with the person's own session** (`src/lib/queries.ts`, `supabase` client), so row-level security decides what each role gets. Use a server function only for work a role may not do directly (accounts, invoice files).
- **Notifications and the activity log are written by database triggers**, never by page code. Why: they must not depend on which screen made the change.
- **Invoice images** sit in the private `invoices` bucket and are reached only through `src/lib/invoices.functions.ts`.
- **Every signed-in page lives under `src/routes/_authenticated/`** and calls `requirePage(...)` in `beforeLoad`.
- **UI is Arabic, right-to-left**: logical utilities (`ps-`, `ms-`, `text-start`, `start-`) instead of left/right, and semantic color tokens from `src/styles.css`.
