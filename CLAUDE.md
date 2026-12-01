# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Language rule

**All documentation, code, identifiers, comments, commit messages and file names must be written in English** — including this file and any new docs. (The user may talk to Claude in Spanish; that does not change this rule.) End-user-facing UI copy (labels, toasts, error messages shown in the app) currently stays in Spanish.

## What this project is

**mibauu** is a pet products store made of **one product split in two repos**: a customer mobile app (iOS + Android) and this web app. Treat them as a single project: a change to the API contract is a change to the app too.

**mibauu-web** (this repo) is the **admin dashboard and the backend API** of the whole product. Staff use it to manage products, categories, offers/promotions, orders placed from the mobile app, dashboard users and sales metrics, and to read the consents registered from the app. It also serves the public landing page at `/`. Everything the customer sees in the app (catalog, prices, promotions, stock, the offer banner, category images) comes from data edited here.

Repos (siblings at the same level, `../`, on the user's Desktop):

| Repo | GitHub | Role |
|---|---|---|
| `mibauu-web` (this one) | `casq89/mibauu-web` (public) | Admin dashboard + backend API (Next.js), live at https://mibauu.com |
| `mibauu-mobile-v2` | `Afdz1020/mibauu-mobile-v2` | Customer app: Expo SDK 58 / React Native 0.88, **iOS and Android** native builds (bundle id / package `com.mibauu.mobile`), React Navigation, React Query + Zustand. Consumes only the public `/api/mobile/*` endpoints (guest mode: no login in the app). Its own `CLAUDE.md` describes how it calls this API |
| `mibauu-backend` | — | Legacy backend functions (Deno). **Replaced by `app/api` in this repo**; no longer on disk |
| `mibauu-mobile` | — | First version of the app (Expo Router, `services/common/serviceBase.ts`). **Replaced by `mibauu-mobile-v2`**; no longer on disk. Older notes and `README.md` may still name it |

### Working across both repos

- **This repo owns the contract.** The API section below is the source of truth; `../mibauu-mobile-v2/CLAUDE.md` ("Backend: mibauu-web") keeps a summary of what the app uses.
- When you change, add or remove a `/api/mobile/*` endpoint, a response shape or an error message the app handles, also check `../mibauu-mobile-v2/src/api/` (one module per resource) and its mock routes (`src/api/mock/routes/routes.ts`, which must answer with the same shapes and filters as this API), and update both `CLAUDE.md` files. Ask the user before editing the other repo.
- The app shows its own Spanish messages, never the English `{ error }` text, so changing a message is safe; changing a **status code** is not (the app branches on 400/401/409).
- Brand colors are shared: the app's `src/theme/palette/palette.ts` / `constants/colors.ts` use the same pink `primary` `#F2C4D5`, brown `secondary` `#73493F` and background `#F2F2F2` as `app/globals.css`. Keep them in sync.
- Dashboard data rules that change what the app shows: only `enable` records reach `/api/mobile/*`; products also need `stock > 0`; `disccount` applies only when `promotion` is true; the app banner shows every active offer, in id order, as an auto-advancing slider.

## Migration plan (ongoing goal)

The goal is to run everything on a **self-managed VPS** with no third-party backend platform:

1. **Self-hosted PostgreSQL** on the VPS. — ✅ Docker DB for development, native PostgreSQL 18 in production
2. **Image storage on the VPS disk** (no separate CMS: decided, images are only uploaded through product/offer forms). — ✅ local-disk driver; static assets (logo, favicon, fallback) live in `public/`
3. **This Next.js app also acts as the backend** (Route Handlers under `app/api/**`), which **removes the `mibauu-backend` repo**. — ✅ all endpoints ported and tested
4. **Own auth**. — ✅ done (`admin_user` table + JWT, roles `admin`/`staff`, user management screen). Password reset / account self-service by email is **not** built yet (no mail server).
5. **Frontend talks only to `/api`**. — ✅ done; the old platform SDK and env vars were removed

6. **Deploy to the VPS**. — ✅ live at https://mibauu.com since 2026-11-28 (see "Production" below)

Still pending: the mobile app work listed in "Mobile app integration status" below, migrate legacy images (or re-upload them), an off-server copy of the backups.

The migration is done **step by step, guided by the user**. Do not jump ahead or make changes beyond what is asked at each step.

### Migration constraints
- **Mobile app paths**: the `/functions/v1` rewrites were **removed on 2026-11-29** (user's decision); the app must call the `/api/...` paths directly. `mibauu-mobile-v2` already does for catalog, offers and consents (`EXPO_PUBLIC_BFF_URL=https://mibauu.com`, without `/api`).
- Keep the response contract: success → `{ data: ... }`, error → `{ error: string }` (the frontend reads `error.response.data.error` in `utils/requests.ts`). Exception kept from legacy: login returns `{ token, user }` unwrapped.
- Single-record endpoints (`GET/PUT /x/:id`, `POST /x`) return **arrays** (legacy behavior); a missing id on `GET` returns `{ data: [] }`.
- Legacy image files live in the old hosted storage and are **not migrated yet**: the dashboard shows the fallback image (`public/fallback.webp`) for missing ones. When migrating, rewrite `products.imagen_url` / `offer.image`. Storage ignores URLs it does not own when deleting.
- `next/image` only allows remote URLs listed in `next.config.ts` `images.remotePatterns` (currently `${APP_URL}/api/images/**`); add the CMS host there when it exists.

### Mobile app integration status (`../mibauu-mobile-v2`)

Changes in the app are made in that repo (see "Working across both repos"). State as of 2026-11-30:

| App feature | Endpoint | Status |
|---|---|---|
| Catalog | `GET /api/mobile/products` | ✅ connected |
| Categories | `GET /api/mobile/categories` | ✅ connected (the `image` field is not shown yet) |
| Offer banner | `GET /api/mobile/offers` | ✅ connected |
| Login | — | removed from the app on 2026-11-30: it works in **guest mode** until customer accounts exist (`/api/auth/login` is only for dashboard accounts) |
| Checkout / orders | `POST /api/mobile/orders` | ❌ the app still uses a mock-only contract (`/mobile-orders`, Wompi-style statuses), but as a guest |
| Live order status | `GET /api/mobile/orders/events` | 🚧 temporary list in the app's Profile (needs the app's checkout to create real orders; until then, test with `curl`) |
| Consents | `POST /api/mobile/consents` | ✅ connected: first-launch modal + Profile › Privacidad; `GET …/:deviceId` is not used |

Pending, in order of impact:

1. ~~Login vs. customers~~ — decided 2026-11-30: the app has no login (guest mode); orders are placed through the public endpoint. Customer accounts, if ever built, are a new feature here (not `admin_user`).
2. **Checkout must create an order**: the app's checkout (`src/checkout/`, `src/api/orders/orders.ts`) must `POST /api/mobile/orders` with `{ device_id, first_name, last_name?, email, phone, address, city, notes?, items: [{ product_id, quantity }] }`:
   - The app needs a form for the customer data (there are no customer accounts) and must send the `device_id` already used for consents (`getDeviceId()` in the app's `src/consents/deviceId/deviceId.ts`).
   - Payment (Wompi) is simulated in the app and has no backend; an order is created as `pending` and confirmed by staff from the dashboard. Ask the user before designing payment.
   - Handle the errors: **409** `Not enough stock for "<name>" (available: n)` (stock changed since the cart was filled: refresh the product and let the user adjust) and **400** `Product id: n is not available` (product disabled/deleted: remove it from the cart). Nothing is created on either error.
   - The response is the created order (`status: 'pending'`, prices and total as charged); show it as the confirmation and clear the cart.
   - Prices are computed by the server (promotion discount applied); the app must not send prices.
3. ~~Retire the stock PUT~~ — ✅ done 2026-11-30: `PUT /api/mobile/products/:id { stock }` (used by the first app to subtract stock) was removed with its service, repository and schema code; it now answers 405. Orders are the only way the app changes stock. Dashboard product editing (`PUT /api/products/:id`) is unaffected.
4. ~~Consents~~ — ✅ done 2026-11-30: the app asks on first launch (mandatory modal) and from Profile › Privacidad, and upserts with a stable `device_id` (UUID per install). It sends three options: `1` Tratamiento de datos personales, `2` Notificaciones y promociones, `3` Análisis de uso (the seed data still shows the old example options). Orders must use the same `device_id`.
5. **"My orders" and cancelling from the app are not built** (no endpoints yet). Before building them, decide with the user **how the app proves it owns an order**: `device_id` alone is guessable and should not be enough to cancel. Options: return a random per-order token when the order is created and require it, or introduce customer accounts. Also decide whether the app may cancel in any active status or only while `pending`. Cancelling must go through `ordersService.updateStatus(id, 'cancelled')` so the stock is given back and the final-status rules apply.
6. **Category images**: `/api/mobile/categories` returns `image` (absolute URL). The app does not use it yet (the "Explorar categorías" banner uses a bundled image); show them where categories are listed.
7. **Offer banner**: ✅ the app shows every active offer (by id), full width, 300 px high, with its name, description and button over the bottom-left of the image (a brown gradient darkens the bottom); with more than one offer it is a swipeable slider (`src/components/OfferCarousel/`) that moves to the next one every 5 s, pauses while dragged, does not move on its own with the system's reduce-motion setting, and has tappable dots at the bottom-right. Offer images are 16:9 (e.g. 1600×900), center-cropped to about 1.2:1 in the app: keep the subject centered and the bottom-left corner clear.

## Stack

- **Next.js 15.4 (App Router)** + **React 19** + **TypeScript** (strict, `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`)
- Frontend: **Tailwind CSS v4**, **TanStack React Query v5**, **Axios**, **Formik + Yup**, **react-toastify**, **react-confirm-alert**
- Backend: **pg** (node-postgres, raw SQL), **zod** v4 (validation), **jose** (JWT HS256), Node `crypto.scrypt` (password hashing), `server-only`
- Tests: **Vitest** (HTTP integration tests)
- Package manager: **yarn** (`yarn.lock`)

## Commands

```bash
docker compose up -d            # start Postgres (required by the API and the tests)
yarn dev                        # next dev --turbopack (uses .env.local)
yarn build
yarn start
yarn lint                       # next lint over app, components, server, tests, scripts
yarn typecheck                  # tsc --noEmit
yarn test:api                   # API integration tests (see "Testing")
yarn admin:create <email> <pw>  # create an admin, or make an account an enabled admin and reset its password
yarn snapshot:save              # save the local DB + uploaded images to ../mibauu-backup (SNAPSHOT_DIR)
yarn snapshot:restore           # put them back (deleting records also deletes their image files)
```

## Structure

```
app/
  api/                       # Backend route handlers (thin: parse -> service -> respond)
    auth/login, auth/me
    users, users/[id]        # admin only
    orders, orders/[id]      # list / detail / status change
    metrics                  # sales metrics for the dashboard (?range=7d|30d|90d|12m)
    products, products/[id]
    categories, categories/[id]
    offers, offers/[id]
    consents, consents/[id]
    mobile/products, mobile/products/[id]      # public
    mobile/categories, mobile/categories/[id]  # public
    mobile/offers                              # public
    mobile/consents, mobile/consents/[deviceId] # public
    mobile/orders                              # public: the app places an order
    images/[name]            # serves images from the local storage driver
  layout.tsx, page.tsx, login/page.tsx
  dashboard/                 # 'use client' admin UI (products, categories, offers, consents)
server/                      # Backend code (never imported by client components)
  config/env.ts              # zod-validated env, read lazily via getEnv()
  db/pool.ts                 # pg Pool singleton + query(); INT8/NUMERIC parsed to numbers
  db/sql.ts                  # buildSetClause() for partial UPDATEs (whitelisted columns)
                             # (pool.ts also has withTransaction(tx => ...) for multi-statement work)
  http/                      # handle()/handleAuthed() wrappers, HttpError helpers,
                             # ok/created/fail responses, validate/readJson/readFormData, parseId
  auth/                      # password.ts (scrypt), jwt.ts (sign/verify access tokens)
  storage/                   # ImageStorage interface, local-disk driver, image validation
  modules/<resource>/        # <resource>.schemas.ts (zod), .repository.ts (SQL), .service.ts (rules)
components/, hooks/, services/, stores/, types/, utils/, constants/, theme/   # frontend
db/init/                     # SQL run by the Postgres container on first start
scripts/create-admin.ts      # CLI (run with tsx)
tests/api/                   # Vitest integration tests + global setup
```

Import alias: `@/*` → repo root.

## Backend conventions

- **Layers**: route handler → service → repository. Handlers only parse/validate input and shape the response; business rules (existence checks, image lifecycle, stock) live in services; SQL lives in repositories. Keep this split when adding endpoints.
- **Every handler is wrapped** in `handle()` (public) or `handleAuthed()` (requires `Authorization: Bearer <jwt>`; gives `ctx.user`). Throw `HttpError` (`badRequest`, `notFound`, ...) instead of building error responses. Postgres client errors are mapped (FK `23503`→400, unique `23505`→409, check `23514`→400, `22P02`→400); anything else → 500 `Internal server error` and is logged.
- **Validation** with zod via `validate(schema, input)`; the error message is `"<field>: <issue>"`. Multipart fields go through helpers in `server/http/form-schemas.ts` (`"true"` → true, `""` → null for optional ids).
- **SQL**: parameterized queries only. Column names in dynamic UPDATEs come from a whitelist (`buildSetClause`), never from input.
- **Next 15 route params are async**: `const { id } = await params;` then `parseId(id, 'product')`.
- **Server modules import `server-only`**, except `server/auth/password.ts`, which is reused by scripts and the test setup.
- **Images**: max 2MB, JPEG/PNG/WebP, type detected from magic bytes (not the client-declared MIME). Stored as `<uuid>.<ext>`. **The DB stores only the key** (`products.imagen_url` / `category.image` / `offer.image` = `<uuid>.<ext>`); services convert it to an absolute URL (`${APP_URL}/api/images/<key>`, needed by the mobile app) with `toPublicImageUrl` before responding, so changing the domain never breaks images. Values that are already absolute URLs (legacy data) are returned unchanged and never deleted from disk. On update/delete the old file is removed best-effort (`removeImageQuietly`); if a DB write fails, the newly uploaded file is removed. Another backend (e.g. S3-compatible) would implement `server/storage/types.ts#ImageStorage`.
- **Auth**: dashboard users live in `admin_user`; passwords stored as `scrypt$N$r$p$salt$hash`; login returns the same message for unknown email / wrong password / disabled user. Tokens: HS256, issuer `mibauu`, audience `mibauu-admin`, expiry `JWT_EXPIRES_IN`, claim `ver` = `admin_user.token_version`.
- **Sessions are checked against the DB on every request** (`server/auth/session.ts#resolveSession`, used by `handleAuthed`): the user must exist, be enabled and have the same `token_version` as the token. So disabling or deleting a user, or changing its password (which bumps `token_version`), revokes its sessions immediately. `ctx.user` is a `CurrentUser` (`id`, `email`, `name`, `role`).
- **Roles**: `admin` (created/promoted only with `yarn admin:create`) can do everything, including user management; `staff` (created from the dashboard) can do everything else. Admin-only routes use `handleAdmin()` (403 `Only administrators can do this`). User rules (`users.service.ts`): new users are always `staff` (a client-sent role is ignored); admin accounts cannot be disabled or deleted and only their owner can edit them; nobody can disable or delete their own account; emails are unique (409 `Email is already in use`).
- **Orders** (`orders.service.ts`, everything in one transaction with the products locked `FOR UPDATE` in id order): creating an order subtracts the stock of all its products; if any product is missing/disabled (400) or short on stock (409 `Not enough stock for "<name>" (available: n)`), nothing is created. Repeated products are merged into one line. Each item copies the product name, `original_price` and `unit_price` (promotion discount applied, same rule as `finalPrice()`), so later product edits/deletions do not change past orders. Statuses: `pending` → `confirmed` → `shipped` → `delivered`, plus `cancelled`; active statuses can move freely, `delivered` and `cancelled` are final (400), and cancelling gives the stock back. Orders are never deleted. Staff users can manage orders.
- **Metrics** (`metrics.service.ts`): a range is N calendar buckets ending with the current one, in `America/Bogota` (`STORE_TIME_ZONE`): `7d` = 7 days, `30d` = 30 days, `90d` = 13 weeks (Monday start), `12m` = 12 months; the previous period is the N buckets before it. Sales (revenue, orders, units, average ticket, series, top products) only count orders that are **not cancelled**, by `created_at`; `cancelled` and `statuses` count all the orders created in the period. Top products group by `product_id` (deleted products by name) and use the name of the latest purchase.

## Frontend conventions

- **The whole dashboard is client-side** (`'use client'`).
- **Public landing** (`app/page.tsx`, `/`): a server component (`dynamic = 'force-dynamic'`, so `next build` never needs the DB) that reads the enabled categories (up to 5), the first active offer and the available products (up to 8, promotions first) straight from the services; each of those sections hides itself if there is no data or the DB is unavailable. It does **not** use Tailwind: its look comes from `app/landing.css` (a hand-made design: "sticker" borders, grain, organic blobs; fonts Fraunces + Plus Jakarta Sans via `next/font`), where **every rule is scoped under `.landing`** so nothing leaks into the dashboard, and dark mode follows the site's `.dark` class. Pieces live in `app/_landing/`: `art.tsx` (icons and pet/product illustrations), `phones.tsx` (decorative app mockups), `landing-client.tsx` (theme button + `LandingBehaviors`, which wires the menu, carousel, cart counter, waitlist, FAQ and reveal-on-scroll on the server-rendered markup). Much of the copy is still design placeholder (shipping/payment/returns claims, sample brands, social links, WhatsApp number, waitlist that stores nothing, "Agregar"/favorite buttons that are visual only): review it before relying on it. It has no link to `/login` on purpose (the dashboard is not advertised to visitors). The favicon lives **only** in `public/favicon.ico` (declared in `app/layout.tsx` metadata): an `app/favicon.ico` next to it makes Next answer 500.
- **Light / dark theme**: `dark` class on `<html>` (Tailwind `@custom-variant dark` in `app/globals.css`). An inline script in `app/layout.tsx` (`THEME_INIT_SCRIPT`) applies the saved choice (`localStorage.theme`) or the system preference before the first paint; `hooks/use-theme.ts` + `components/theme-toggle` (header and login) switch it. **Colors are theme-aware tokens, never hardcoded**: `bg-canvas` (page), `bg-surface` (cards, tables, drawers, inputs), `gray-50…900` as roles (remapped in dark: 50 subtle bg, 200 borders, 500 muted text, 900 main text), `primary` (pink, backgrounds/highlights) with `text-on-primary`, `secondary` (brown, lighter in dark) for links/focus/main action with `text-on-secondary`; status colors (red/green/amber/blue/violet 50/200/600-800) are remapped too. Do not use `bg-white` for surfaces or pink (`text-primary`) for text on light backgrounds (low contrast); `white` is only for content over colored/photo backgrounds. Use `dark:` only for the rare case a token cannot express. react-confirm-alert and react-toastify follow the theme (CSS overrides / `theme` prop).
- **API client** (`services/common/serviceBase.ts`): `miBauuClient` has `baseURL: '/api'` (same origin, so paths look like `/products/${id}`), adds `Authorization: Bearer <token>` from `localStorage` automatically and, on a 401 from a non-`/auth/` endpoint, clears the session and redirects to `/login`.
- **Auth** (`hooks/use-auth.ts`): login stores `token` and `user` in `localStorage`; `verifyToken` calls `GET /api/auth/me` and on failure clears the session and redirects to `/login`; logout only clears the local session (stateless JWT).
- **Services** (`services/<resource>/`, one hook per file): query/mutation functions **throw** on error. Queries export a `<RESOURCE>_QUERY_KEY` and expose `isError`/`refetch` for the error state. Mutations show the error toast in `onError` (`handleError`), a success toast and **invalidate the affected queries** in `onSuccess` (category changes also invalidate products, which show the category name). Callers use `mutate(input, { onSuccess })` to close forms.
- **State**: server data lives only in React Query (no Zustand / no copies). Local UI state (filters, open drawer) is component state.
- **List screens** (products `app/dashboard/page.tsx`, `categories/page.tsx`, `offers/page.tsx`, `consents/page.tsx`) share one structure: `PageHeader` + a white panel with a toolbar (search, filters, sort) + table on `md+` / cards on mobile + `Pagination`; loading/error/empty/no-matches states; quick enable toggle per row (optimistic via the mutation `variables`); create/edit in a right-side `FormDrawer`. Consents is read-only (no drawer/toggles): it shows an acceptance summary per option and filters by option accepted/rejected. The drawer is mounted only while open with a `key`, so its form always starts fresh.
- **Metrics screen** (`app/dashboard/metrics/page.tsx`, "Métricas" in the sidebar, staff too): range picker (7 días / 30 días / 3 meses / 12 meses, default 30 días) above everything; 4 stat tiles (Ventas, Pedidos, Ticket promedio, Unidades vendidas) with the change vs. the previous period of the same length (arrow + word, not color alone); "Ventas por día/semana/mes" column chart (hand-made SVG in `_components/metrics/sales-chart.tsx`, no chart library: one series, only the best bucket is labeled, hover/focus tooltip per column, "Ver tabla" toggle with the same data); "Productos más vendidos" (top 5 by revenue) and "Pedidos por estado" (orders created in the period, current status) as bar lists (`_components/metrics/breakdowns.tsx`). Chart marks use the `chart` color token (`bg-chart`/`fill-chart`, terracotta, validated for contrast in both themes; the brand brown reads gray in a chart). `useGetMetrics(range)` refetches every minute and keeps the previous range on screen (dimmed) while a new one loads; order status changes invalidate it. Formatting helpers in `utils/metrics.ts`.
- **Orders screen** (`app/dashboard/orders/page.tsx`): read-mostly list (no create button) refetched every minute; the drawer (`order-drawer.tsx`, built on `FormDrawer` with `deleteLabel="Cancelar pedido"`/`closeLabel="Cerrar"`) shows customer + items and changes the status; cancelling and marking as delivered ask for confirmation because they are final. Status labels/helpers live in `utils/orders.ts`.
- **Navigation & roles**: the dashboard layout verifies the session once (`verifyToken` → `GET /api/auth/me`) and exposes the user through `hooks/use-current-user.tsx` (`useCurrentUser`, `useSetCurrentUser`, `isAdmin`). The sidebar (`components/side-bar`) lists `NAV_ITEMS`; `adminOnly` items (Usuarios) are hidden for staff; "Pedidos" shows a red counter badge with the active orders (not `delivered`/`cancelled`, `isActiveOrder`), using the same `useGetOrders` query as the orders screen (shared cache, refetched every minute); and admin-only pages also render a "no access" state for direct navigation (the API enforces it with 403 anyway). There is no "Opciones" menu: password change / account deletion by email are not built yet.
- **Dashboard components** live in `app/dashboard/_components/` (private folder, not routes):
  - `shared/`: `ui.tsx` (Badge, IconButton, RowActions, Thumbnail, PrimaryButton, PageHeader, pluralize), `states.tsx` (EmptyState, ErrorState, NoMatchesState, ListSkeleton, Pagination), `toolbar.tsx` (Toolbar, SearchInput, FilterSelect, StatusSelect, ResetFiltersButton), `form.tsx` (Field, SwitchRow, inputClass, visibleError), `form-drawer.tsx` (Escape/overlay close, unsaved-changes confirmation, scroll lock, footer with delete/cancel/submit), `use-list-state.ts` (client-side filters + pagination, `PAGE_SIZE` 10; pass a module-level `filterAndSort` so it stays memoized).
  - `orders/`: `use-order-filters.ts`, `orders-table.tsx`, `order-drawer.tsx`, `order-status-badge.tsx`.
  - `products/`, `categories/`, `offers/`, `users/`: `use-<x>-filters.ts`, `<x>-table.tsx`, `<x>-form-drawer.tsx`; `consents/`: `use-consent-filters.ts` (+ `summarizeOptions`), `consents-table.tsx` (+ `ConsentSummary`).
- **Forms**: Formik + Yup. Per resource, `utils/<resource>.ts` holds the form values type mapping (`emptyXForm`, `xToFormValues`), the Yup schema and the request body builder (`buildProductFormData`, `buildOfferFormData`, `buildCategoryFormData`, all multipart; categories send only the given fields because their PUT is partial). Images are required on create and only sent when a new file was chosen; product `code` only on edit. `utils/validation-schema.ts` only has the login schema.
- **Domain rules in the UI**: product `disccount` is a **percentage (0-100)** only applied when `promotion` is true (`finalPrice()`); low stock is `<= LOW_STOCK_THRESHOLD` (5). Prices are shown with `formatPrice()` (COP), dates with `formatDateTime()`. Deleting a category warns how many products will be left without category. The mobile app shows **every active offer** (id order) in its Home banner slider.
- **Shared UI components**: `components/image-uploader` (click/drag & drop, preview, validation via `utils/images.ts`; `shape="wide"` for 16:9 offer banners, square otherwise), `components/toggle-switch` (accessible `role="switch"`, pass `label`). The dashboard layout is responsive: below `md` the sidebar is an off-canvas menu.
- ESLint: `no-console` only allows `debug`, `error`, `warn`.

## API endpoints

CORS `*` on every `/api` path (`next.config.ts`).

| Path | Methods | Auth | Notes |
|---|---|---|---|
| `/api/auth/login` | POST | no | `{ email, password }` → `{ token, user: { id, email, name, role } }` (unwrapped). Dashboard only (the mobile app has no login) |
| `/api/auth/me` | GET | yes | `{ data: { user: { id, email, name, role } } }`; used by the dashboard to verify the session and read the role. Login's `user` has the same shape |
| `/api/users[/:id]` | GET, POST, PUT, DELETE | **admin** | JSON. POST `{ email, password (≥ 8), name?, enable? }`; PUT is partial, `password: ''` keeps it; responses never include `password_hash`/`token_version` |
| `/api/orders[/:id]` | GET, PUT | yes | newest first, each with `items`; PUT `{ status }` only (see Orders rules) |
| `/api/products[/:id]` | GET, POST, PUT, DELETE | yes | multipart; `code` from sequence on create; image required on create |
| `/api/categories[/:id]` | GET, POST, PUT, DELETE | yes | multipart; image required on create; PUT is partial (only the fields sent, image optional); deleting sets products' `category_id` to NULL and removes the image |
| `/api/offers[/:id]` | GET, POST, PUT, DELETE | yes | multipart; image required on create (16:9 banner: the mobile app shows it full width with the name/description over the bottom-left) |
| `/api/consents[/:id]` | GET | yes | |
| `/api/metrics` | GET | yes | `?range=7d\|30d\|90d\|12m` (default `30d`) → `{ range, unit, first_day, last_day, current, previous, series, top_products, statuses }` (see Metrics rules) |
| `/api/mobile/products[/:id]` | GET | no | `enable` and `stock > 0`, filters `?promotion=true\|false&category_id=n`. The legacy stock PUT was removed (405): stock changes only through orders |
| `/api/mobile/categories[/:id]` | GET | no | enabled only |
| `/api/mobile/offers` | GET | no | enabled only |
| `/api/mobile/consents` | POST | no | upsert by `device_id`: `{ device_id, consent_options: [{ id, name, description, enable }] }` |
| `/api/mobile/orders` | POST | no | JSON `{ device_id, first_name, last_name?, email, phone, address, city, notes?, items: [{ product_id, quantity }] }` → 201 with the created order (status `pending`) |
| `/api/mobile/orders/events` | GET | no | **SSE** `?device_id=…` (live order status, see Order events). Errors are JSON `{ error }` (400 without `device_id`) |
| `/api/mobile/consents/:deviceId` | GET | no | |
| `/api/images/:name` | GET | no | serves stored images (immutable cache) |

Behavior changes vs. legacy (intentional): the `/functions/v1` paths are gone (use `/api/...`); explicit auth in code (legacy relied on the platform's JWT check); input validation (legacy accepted anything); 404 for unknown ids on PUT/DELETE (legacy 400); stock can no longer go negative; consent POST only accepts `device_id` + `consent_options`.

### Order events (SSE)

`GET /api/mobile/orders/events?device_id=<id>` (public) keeps the connection open (`text/event-stream`) so the mobile app learns about status changes without polling. Code: `app/api/mobile/orders/events/route.ts`, bus in `server/modules/orders/orders.events.ts`, emitted by `ordersService` after the transaction commits.

- Frames: `retry: 5000`; `event: snapshot` on connect (and on every reconnection) with `{ data: [{ id, status, updated_at }] }` for all the device's orders, newest first; `event: order` with `{ data: { id, status, updated_at } }` when an order of that device is created or changes status (a `PUT` with the same status sends nothing); `: ping` every 25 s (Cloudflare closes idle connections after ~100 s).
- It carries **only id, status and date**, no customer data: `device_id` alone does not prove ownership of an order. Decide how the app proves it before exposing details in a stream or a "my orders" endpoint.
- The bus is an in-memory `EventEmitter` kept on `globalThis` (one copy per process, not per route bundle), valid while production runs **one** instance (`mibauu-web.service`). With several, replace it with Postgres `LISTEN/NOTIFY` (only `emitOrderChanged`/`onDevice` change).
- Headers `Cache-Control: no-cache, no-transform` and `Content-Encoding: none` keep Next's compression from buffering the stream. Check after each deploy: `curl -N "https://mibauu.com/api/mobile/orders/events?device_id=<id>"` must print the snapshot at once and a change made in the dashboard right away.
- Tests: `tests/api/order-events.test.ts`.

## Database

The original hosted database is **not accessible**, so the schema was rebuilt from the legacy backend code.

- `docker-compose.yml` → `db` service, `postgres:17-alpine` (same major as the original), port `5432`, volume `db-data`, **ICU `es` collation** (Alpine's default collation sorts by byte value).
- `db/init/001_schema.sql` → tables `category`, `products`, `offer`, `consent`, `admin_user`, `orders`, `order_item`; sequence `product_code` (starts at 1000, default of `products.code`) and `get_next_product_code()`.
- `db/init/002_seed.sql` → development sample data (no admin user: create one with `yarn admin:create`).
- Init scripts **only run when the volume is empty**. Rebuild from scratch: `docker compose down -v && docker compose up -d`. Schema changes after that are applied manually (no migration tool chosen yet) — keep `001_schema.sql` as the source of truth **and** add an idempotent script to `db/migrations/` (dated name) for existing databases, e.g. `docker compose exec -T db psql -U mibauu -d mibauu < db/migrations/2026-11-28_admin_user_roles.sql`.
- Column names keep the legacy typos `disccount` and `imagen_url` (API contract).
- `pg` returns INT8/NUMERIC as strings by default; `server/db/pool.ts` parses them to numbers.

```bash
docker compose exec db psql -U mibauu -d mibauu
```

### Data model
- **products**: `id`, `code` (unique), `name`, `description`, `price` NUMERIC(12,2), `stock` (≥ 0), `category_id` (FK → `category.id`, ON UPDATE CASCADE, ON DELETE SET NULL), `promotion`, `disccount`, `imagen_url` (image key), `enable`, `created_at`
- **category**: `id`, `name`, `description`, `image` (image key), `enable`, `created_at`
- **offer**: `id`, `name`, `description`, `image` (image key), `price`, `enable`, `created_at`
- **consent**: `id`, `device_id` (unique), `consent_options` JSONB, `created_at`, `updated_at`
- **orders**: `id`, `device_id`, `first_name`, `last_name`, `email`, `phone`, `address`, `city`, `notes`, `status`, `total`, `created_at`, `updated_at`
- **order_item**: `id`, `order_id` (FK, ON DELETE CASCADE), `product_id` (FK → products, ON DELETE SET NULL), `product_name`, `original_price`, `unit_price`, `quantity`, `subtotal`
- **admin_user**: `id`, `email` (unique, lowercase), `name`, `password_hash`, `role` (`admin`|`staff`), `enable`, `token_version`, `created_at`, `updated_at`

## Testing

`yarn test:api` runs HTTP integration tests (`tests/api/*.test.ts`) against a real server and database:

- `tests/api/global-setup.ts` creates the **`mibauu_test`** database if missing, rebuilds its schema, creates the test users, and starts its own `next dev` on port **3100** with `NEXT_DIST_DIR=.next-test` (so it can run next to your own `yarn dev`) and `UPLOADS_DIR=./storage/test-uploads`.
- Requires `docker compose up -d`. Override with `TEST_DATABASE_URL`, or set `API_BASE_URL` to run against an already-running server.
- The test schema is **rebuilt from `001_schema.sql` on every run** (`DROP SCHEMA public CASCADE`), so schema changes need no manual step there. Test users: `ADMIN` (admin), `STAFF` (staff), `DISABLED_ADMIN` (disabled); use `login(credentials)` from `helpers.ts` to get a token for a specific user.
- Every new endpoint needs tests here: happy path, validation errors, auth (`expectUnauthorized`), not-found.

## Environment variables

`.env.local` (gitignored, used by `yarn dev`); template in `.env.example`:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `JWT_SECRET` | ≥ 32 chars, signs admin tokens |
| `JWT_EXPIRES_IN` | token lifetime (default `8h`) |
| `APP_URL` | public base URL, used for absolute image URLs |
| `UPLOADS_DIR` | local image storage directory (default `./storage/uploads`, gitignored) |
| `POSTGRES_USER/PASSWORD/DB/PORT` | Docker Compose DB settings (have defaults) |

In production they live in `/opt/mibauu/.env` (see below). `APP_URL` is also read **at build time** by `next.config.ts` (`images.remotePatterns`), so it must be set when running `yarn build`.

## Production (VPS)

Live at **https://mibauu.com** since 2026-11-28. The user runs the server commands themselves; Claude prepares the commands/scripts and reviews the output. Step-by-step operator instructions are in `README.md` ("Production").

- **Shared server**: Ubuntu 26.04, 1 vCPU, ~1.6 GB RAM (+1 GB swap, +2 GB `/swapfile-mibauu` added because `next build` needs it). Another unrelated site runs on the same VPS: its own block in `/etc/caddy/Caddyfile`, a Node backend on `127.0.0.1:3000` (`backend.service`) and the system Node (`/usr/bin/node`, v26). **Never modify that block, that port or the system Node**; mibauu uses port **3001**. No Docker on the server (decided: not needed).
- **DNS**: Cloudflare. `A @` → VPS IP, `CNAME www` → apex (Caddy redirects `www` to the apex). Caddy gets the certificates itself; with the Cloudflare proxy on, SSL mode must be **Full (strict)** (Flexible causes a redirect loop).
- **Caddy** (system service): `mibauu.com { encode zstd gzip; reverse_proxy 127.0.0.1:3001 }`. Always `caddy validate` before `systemctl reload caddy` (reload does not drop the other site).
- **App**: systemd `mibauu-web.service`, user `mibauu` (system user, home `/opt/mibauu`), `EnvironmentFile=/opt/mibauu/.env`, `ExecStart=/opt/mibauu/app/node_modules/.bin/next start -H 127.0.0.1 -p 3001`, `Restart=on-failure`, enabled at boot, `After=postgresql.service`. yarn 1 is installed in `/usr/local/bin` (it must be on `sudo`'s PATH). Build/install run as `mibauu` with the `.env` sourced.
- **Folders**: `/opt/mibauu/app` (code, replaced on deploy), `/opt/mibauu/uploads` (`UPLOADS_DIR`, persistent, never inside the app folder), `/opt/mibauu/.env` (`chmod 600`).
- **Database**: native PostgreSQL **18** (dev uses 17 in Docker; dumps from 17 restore fine), localhost only. Role and database `mibauu`, created with `TEMPLATE template0 LOCALE_PROVIDER icu ICU_LOCALE 'es'` to match dev ordering. Connection string in `/root/mibauu-db.env`. The initial data is the dev snapshot (`yarn snapshot:save`), restored with `psql --single-transaction`; the admin password was changed afterwards (dev password is not valid there). Schema changes: apply the `db/migrations/` scripts there too.
- **Backups**: `/usr/local/bin/mibauu-backup` via `/etc/cron.d/mibauu-backup` (03:30 daily): `pg_dump -Fc` + `uploads` tarball in `/var/backups/mibauu`, 14 days. They are on the same server: off-server copy is pending.
- **Deploys**: use the `deploy` skill (`.claude/skills/deploy`) when the user asks to deploy/push. GitHub Actions `.github/workflows/deploy.yml` (same approach as the user's other project on this VPS): on push to `main` (not for Markdown-only changes) or by hand, it builds on GitHub (`APP_URL=https://mibauu.com`), runs typecheck + lint, rsyncs the repo with `.next` and `node_modules` to `/opt/mibauu/app` (`--rsync-path='sudo rsync' --chown=mibauu:mibauu`, `--delete`, excluding `.git`, `.github`, `/storage`, `/.next/cache`, `.env*`) and restarts `mibauu-web`, failing if `/login` does not answer 200. Building on GitHub avoids `next build` on the 1.6 GB VPS. Secrets in the GitHub environment `production`: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS` (the repo is **public**: never write the IP, the SSH user or keys in it). `VPS_USER` needs passwordless `sudo rsync` and `sudo systemctl restart mibauu-web`. **Migrations are not run by the workflow**: apply new `db/migrations` scripts on the VPS before pushing code that needs them. The first deploy was a hand-made tarball; if one is ever needed again, anchor the tar excludes to the root (`--exclude=./storage`): an unanchored `storage` also dropped `server/storage` and broke the build.

## Git history note

On 2026-11-28 all the migration work was committed as `migration` and **`main` was force-pushed** (user's decision), replacing 4 older remote commits from a collaborator (product/category name filters, category/price-range filters, category image structure) built on the pre-migration structure. They are kept only in the local branch `backup/remote-main-adiaz` on the user's PC. The price-range filter is the only feature from them not present in the current dashboard. Collaborators with an old clone must reset to `origin/main`.
