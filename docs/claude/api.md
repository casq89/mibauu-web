# API endpoints and contract

Read before adding or changing any route under `app/api/`, a response shape, a status code, or the SSE stream. This file is the **source of truth of the contract** the mobile app uses (`../mibauu-mobile-v2/docs/claude/backend-contract.md` keeps a summary).


Postman: `docs/postman/` has the collection (`mibauu-api.postman_collection.json`, every route below: mobile app folders 0–5, dashboard folder 6) and the local / dev / production environments (`mibauu-{local,dev,production}.postman_environment.json`); its scripts save tokens and ids in the active environment. Keep them in step with this file when an endpoint changes.

## Contract rules

- Success → `{ data: ... }`, error → `{ error: string }` in English (the dashboard reads `error.response.data.error` in `utils/requests.ts`). Exception kept from legacy: login returns `{ token, user }` unwrapped.
- Single-record endpoints (`GET/PUT /x/:id`, `POST /x`) return **arrays** (legacy behavior); a missing id on `GET` returns `{ data: [] }`.
- The app shows its own Spanish messages, never the `{ error }` text, so changing a message is safe; changing a **status code** is not (the app branches on 400/401/404/409/429/503).
- Field names keep the legacy typos `disccount` and `imagen_url`. Image fields are absolute URLs (`${APP_URL}/api/images/<key>`).
- CORS `*` on every `/api` path (`next.config.ts`; allowed headers include `x-order-token`).
- Behavior changes vs. legacy (intentional): the `/functions/v1` paths are gone (removed 2026-11-29, use `/api/...`); explicit auth in code; input validation; 404 for unknown ids on PUT/DELETE (legacy 400); stock can no longer go negative; consent POST only accepts `device_id` + `consent_options`.

## Endpoints

| Path | Methods | Auth | Notes |
|---|---|---|---|
| `/api/auth/login` | POST | no | `{ email, password }` → `{ token, user: { id, email, name, role } }` (unwrapped). Dashboard only (the mobile app has no login) |
| `/api/auth/me` | GET | yes | `{ data: { user: { id, email, name, role } } }`; used by the dashboard to verify the session and read the role |
| `/api/users[/:id]` | GET, POST, PUT, DELETE | **admin** | JSON. POST `{ email, password (≥ 8), name?, enable? }`; PUT is partial, `password: ''` keeps it; responses never include `password_hash`/`token_version` |
| `/api/orders[/:id]` | GET, PUT | yes | newest first, each with `items` and `payments`; PUT `{ status }` only (see `backend.md`, Orders) |
| `/api/products[/:id]` | GET, POST, PUT, DELETE | yes | multipart; `code` from sequence on create; image required on create |
| `/api/categories[/:id]` | GET, POST, PUT, DELETE | yes | multipart; image required on create; PUT is partial (only the fields sent, image optional); deleting sets products' `category_id` to NULL and removes the image |
| `/api/offers[/:id]` | GET, POST, PUT, DELETE | yes | multipart; image required on create (16:9 banner: the mobile app shows it full width with the name/description over the bottom-left) |
| `/api/consents[/:id]` | GET | yes | |
| `/api/pets` | GET | yes | every pet, newest first (read-only) |
| `/api/feedback[/:id]` | GET, PUT | yes | newest first; PUT `{ status: 'new' \| 'reviewed' \| 'resolved' }` only (404 unknown id) |
| `/api/metrics` | GET | yes | `?range=7d\|30d\|90d\|12m` (default `30d`) → `{ range, unit, first_day, last_day, current, previous, series, top_products, statuses }` |
| `/api/mobile/products[/:id]` | GET | no | `enable` and `stock > 0`, filters `?promotion=true\|false&category_id=n`. The legacy stock PUT was removed (405): stock changes only through orders |
| `/api/mobile/categories[/:id]` | GET | no | enabled only |
| `/api/mobile/offers` | GET | no | enabled only |
| `/api/mobile/consents` | POST | optional token | upsert by `device_id`: `{ device_id, consent_options: [{ id, name, description, enable }] }`. `GET /api/mobile/consents/:deviceId` was **removed** (2026-12-02): it exposed any install's consents to whoever knew its id and the app never used it (404 now) |
| `/api/mobile/me/merge` | POST | **customer token** | called right after the customer signs into an existing account: `{ previous_token }` (the guest session's Firebase token from before signing in) → `[{ moved: { orders, pets, consents, feedback, contact_messages } }]`; the guest customer is removed. 400 `Invalid previous token`, 400 `Only a guest session can be merged` (the source must be an **anonymous** session and not the same customer: a real account cannot be taken over); repeating it moves nothing |
| `/api/mobile/me` | GET, PUT, DELETE | **customer token** | the signed-in customer (Firebase token, anonymous at first): GET → `[{ id, email, display_name, is_anonymous, created_at }]`; PUT `{ display_name (1–100) }` → same; **DELETE** erases the customer's personal data (pets, consents, opinions, contact messages) and **anonymizes their orders**, which stay for the books (name, email, phone, address, city, notes empty and `device_id` = `deleted`) → `[{ deleted: true }]`; **409 `You have orders in progress`** (awaiting payment, pending, confirmed or shipped) deletes nothing. The app then deletes the Firebase user. 401 without a valid token (see "Customer tokens" in `backend.md`) |
| `/api/mobile/orders` | POST | optional token | JSON `{ device_id, first_name, last_name?, email, phone, address, city, notes?, items: [{ product_id, quantity }] }` → 201 `[order]` with status `awaiting_payment`, `payment: { reference, status, payment_method_type, expires_at, checkout_url }` and `access_token` (returned only here). 409 stock, 400 unavailable product, **503** without Wompi keys |
| `/api/mobile/orders/:id` | GET | order token | header `X-Order-Token` → `[order]` with its latest `payment` (asks Wompi while unpaid); 404 `Order not found` for an unknown id or a wrong token |
| `/api/mobile/orders/:id/payments` | POST | order token | new checkout link for an unpaid order → 201 `[order]`; 409 `A payment is in progress` / `The order is not awaiting payment` |
| `/api/mobile/orders/:id/cancel` | POST | order token | cancels an unpaid order (stock back) → `[order]`; 409 `The order is already paid` / `A payment is in progress` |
| `/api/mobile/orders/events` | GET | no | **SSE** `?device_id=…` (see below). Errors are JSON `{ error }` (400 without `device_id`) |
| `/api/mobile/payments/return` | GET | no | Wompi's `redirect-url` (`?order_id=n`, Wompi adds `id`): checks the transaction with Wompi, then 302 to `MOBILE_PAYMENT_RETURN_URL?order_id=n` (the app's deep link) |
| `/api/webhooks/wompi` | POST | signed | Wompi events; checksum checked (400 `Invalid signature`), `transaction.updated` applied → `{ data: { received: true } }` |
| `/api/mobile/feedback` | POST | optional token | JSON `{ device_id, survey_id, survey_version, trigger?, nps_score (0–10), answers?: [{ question_id, value: string \| number \| string[] }] (≤ 10), comment? (≤ 500), app_version?, platform? }` → 201 `[feedback]` (status `new`); **429** if the device answered the same survey in the last 24 h |
| `/api/mobile/pets` | GET, POST | no (POST: optional token) | GET `?device_id=` → the device's pets (oldest first, `[]` if none; 400 without it). POST JSON `{ device_id, name, species: 'dog' \| 'cat' \| 'other', breed?, age_years? (0–40 or null) }` → 201 `[pet]`; **409** at 20 pets |
| `/api/mobile/pets/:id` | PUT, DELETE | no | PUT: same body as POST, replaces every field → `[pet]`. DELETE `?device_id=` → `[pet]`. **404** if the pet does not exist or belongs to another device |
| `/api/mobile/contact` | POST | optional token | contact form: JSON `{ device_id, name (≤ 100), email, phone? (≤ 30), message (≤ 2000), app_version?, platform? }` → 201 `[contact_message]` (`email_status: 'sent'`). The server emails it to `CONTACT_EMAIL_TO` (**no recipient field**: the app cannot choose it) with the customer as reply-to. **429** at 3 messages per device in 24 h, **502** if the email provider fails (retrying is fine), **503** without email configured |
| `/api/images/:name` | GET | no | serves stored images (immutable cache) |

## Order events (SSE)

`GET /api/mobile/orders/events?device_id=<id>` (public) keeps the connection open (`text/event-stream`) so the mobile app learns about status changes without polling. Code: `app/api/mobile/orders/events/route.ts`, bus in `server/modules/orders/orders.events.ts` (`emitOrderChanged`, `notifyOrderChange`, `onDevice`), emitted by the orders and payments services after the transaction commits.

- Frames: `retry: 5000`; `event: snapshot` on connect (and on every reconnection) with `{ data: [{ id, status, updated_at }] }` for all the device's orders, newest first; `event: order` with `{ data: { id, status, updated_at } }` when an order of that device is created or changes status (staff or Wompi; the same status twice sends nothing); `: ping` every 25 s (Cloudflare closes idle connections after ~100 s).
- It carries **only id, status and date**, no customer data: `device_id` alone does not prove ownership. Order details go through the token-protected `/api/mobile/orders/:id`.
- The bus is an in-memory `EventEmitter` kept on `globalThis` (one copy per process, not per route bundle), valid while production runs **one** instance (`mibauu-web.service`). With several, replace it with Postgres `LISTEN/NOTIFY` (only `emitOrderChanged`/`onDevice` change).
- Headers `Cache-Control: no-cache, no-transform` and `Content-Encoding: none` keep Next's compression from buffering the stream. Check after each deploy: `curl -N "https://mibauu.com/api/mobile/orders/events?device_id=<id>"` must print the snapshot at once and a change made in the dashboard right away.
- Tests: `tests/api/order-events.test.ts`.
