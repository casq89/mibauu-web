# Mobile app integration and project history

Read when planning work that involves the mobile app (`../mibauu-mobile-v2`), or when old notes mention legacy repos, the migration or the force-push.

## Integration status (2026-12-01)

Changes in the app are made in that repo; **ask the user before editing it**.

| App feature | Endpoint | Status |
|---|---|---|
| Catalog | `GET /api/mobile/products` | ✅ connected |
| Categories | `GET /api/mobile/categories` | ✅ connected (images only in the Home shortcuts) |
| Offer banner | `GET /api/mobile/offers` | ✅ connected: every active offer (by id), full width, 300 px, auto-advancing slider; images 16:9, center-cropped to ~1.2:1 (keep the subject centered and the bottom-left clear) |
| Login | `GET/PUT /api/mobile/me` | 🚧 Firebase Auth (started 2026-12-02): the app opens an invisible anonymous Firebase session and sends its token; the server verifies it, keeps a `customer` per `uid` and links new orders, pets, consents, feedback and contact messages to it (still optional: guests and old versions work as before). Account screens (email, Google), merge and deletion are pending; `admin_user` stays dashboard-only |
| Checkout / orders + Wompi payment | `POST /api/mobile/orders`, `GET /api/mobile/orders/:id`, `POST …/:id/payments`, `POST …/:id/cancel`, `GET /api/mobile/payments/return`, `POST /api/webhooks/wompi` | ✅ deployed 2026-12-02 (migrations applied by the workflow). Production uses Wompi **sandbox** keys for now; switch to `prod` keys before customers use the app (see `payments.md`) |
| Live order status | `GET /api/mobile/orders/events` | ✅ Mi espacio personal › Pedidos; also tells the app when a payment is approved |
| Consents | `POST /api/mobile/consents` | ✅ first-launch modal + Profile › Privacidad; options `1` datos personales, `2` notificaciones, `3` análisis de uso (the seed still shows old example options); `GET …/:deviceId` is not used |
| Feedback (NPS) | `POST /api/mobile/feedback` | ✅ Profile › «Danos tu opinión» |
| Pets | `GET/POST /api/mobile/pets`, `PUT/DELETE /api/mobile/pets/:id` | ✅ Profile › Mis Mascotas |
| Contact form | `POST /api/mobile/contact` | ✅ 2026-12-02: Profile › «Contáctanos» (`ContactScreen`); emails `contacto@mibauu.com` via Resend. Needs `RESEND_API_KEY` in production |
| Stock PUT | `PUT /api/mobile/products/:id` | removed 2026-11-30 (405): orders are the only way the app changes stock |

Pending: a "my orders" detail screen in the app (the endpoint and tokens exist), cancelling paid orders from the app (decide with the user), category images outside Home.

## Migration plan (history)

Goal: run everything on a **self-managed VPS** with no third-party backend platform. Done step by step, **guided by the user**: do not jump ahead or make changes beyond what is asked at each step.

1. Self-hosted PostgreSQL — ✅ Docker for development, native PostgreSQL 18 in production.
2. Image storage on the VPS disk (no CMS: images are only uploaded through product/offer forms) — ✅ local-disk driver; static assets in `public/`.
3. This Next.js app is the backend (`app/api/**`), replacing `mibauu-backend` — ✅.
4. Own auth — ✅ (`admin_user` + JWT, roles). Password reset by email is **not** built (email sending exists since 2026-12-02: `server/modules/email`).
5. Frontend talks only to `/api` — ✅.
6. Deploy to the VPS — ✅ live since 2026-11-28.

Still pending: migrate legacy images (or re-upload them), an off-server copy of the backups (daily backups run since 2026-12-02; see `production.md`).

Legacy repos, no longer on disk: `mibauu-backend` (Deno functions, replaced by `app/api`) and `mibauu-mobile` (first app, Expo Router, `services/common/serviceBase.ts`, replaced by `mibauu-mobile-v2`). Older notes and `README.md` may still name them.

## Git history note

On 2026-11-28 all the migration work was committed as `migration` and **`main` was force-pushed** (user's decision), replacing 4 older remote commits from a collaborator (product/category name filters, category/price-range filters, category image structure). They are kept only in the local branch `backup/remote-main-adiaz` on the user's PC. The price-range filter is the only feature from them not present in the current dashboard. Collaborators with an old clone must reset to `origin/main`.
