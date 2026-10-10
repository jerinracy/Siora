# Siora API

celery -A app.core.celery_app.celery_app worker --loglevel=info

## Admin notifications

Real-time, database-backed notifications for the admin dashboard. Implemented in
`app/modules/notifications/`:

| File | Responsibility |
|---|---|
| `models.py` | `Notification` (the business event) and `NotificationRead` (per-admin read receipt) |
| `schemas.py` | REST response models and the WebSocket event envelope |
| `service.py` | Business rules: order-created alert, stock-transition alerts, dedup, read state, commit-gated publishing |
| `router.py` | `/api/admin/notifications` REST endpoints |
| `ws.py` | Authenticated `/api/admin/notifications/ws` WebSocket endpoint |
| `realtime.py` | In-process connection manager + optional Redis Pub/Sub fan-out |

### Visibility model

Notifications are **store-global with per-administrator read state**:

* one row per business event, visible to every authorised administrator;
* reading is recorded in `notification_reads` keyed by the administrator's
  principal id, so one admin marking an alert read never clears it for others;
* the superadmin principal is synthesised from the environment and has no
  `users` row, so `recipient_id` is a plain string rather than a foreign key -
  it still participates in the same read-state model.

### Event types

| Type | Severity | Dedup key | Raised when |
|---|---|---|---|
| `new_order` | `info` | `order_created:{order_id}` | An order row is committed (`checkout`, admin `create_order`) |
| `low_stock` | `warning` | `low_stock:{product_id}:{cycle}` | Stock crosses *down* through the threshold and stays above zero |
| `out_of_stock` | `critical` | `out_of_stock:{product_id}:{cycle}` | Stock crosses *down* to exactly zero |

`products.stock_alert_cycle` increments whenever stock is replenished above the
threshold, which re-arms both stock alerts for the next cycle. The threshold is
`products.low_stock_threshold`, falling back to the `LOW_STOCK_THRESHOLD`
setting when the column is `NULL`.

All inventory movement goes through `adjust_stock()` / `set_stock()` in the
notification service, which lock the product row (`SELECT ... FOR UPDATE`),
read the committed previous value and raise the alert for the transition - so
checkout deductions, cancellation stock releases and admin stock edits all
behave identically, and concurrent deductions cannot emit duplicate alerts.

### Transaction safety

Notification rows are written with the business change, inside the same
transaction. The realtime broadcast is staged on the session and only sent
after the **root** commit (guarded by the `after_commit` /
`after_transaction_end` pair), and any broadcast failure is logged and dropped.
A rolled-back order or stock update therefore leaves neither a row nor a
delivered event, and the WebSocket can never invalidate a successful write.

### REST endpoints (all require an authenticated administrator)

| Endpoint | Purpose |
|---|---|
| `GET /api/admin/notifications` | Paged, newest-first list. Filters: `type`, `is_read`. Returns `items`, `total`, `unread_count`, `skip`, `limit` |
| `GET /api/admin/notifications/unread-count` | `{"unread_count": n}` |
| `GET /api/admin/notifications/{id}` | Single notification |
| `PATCH /api/admin/notifications/{id}/read` | Idempotent mark-as-read, sets `read_at` |
| `PATCH /api/admin/notifications/read-all` | Marks everything read for the current administrator only |
| `POST /api/admin/notifications/ws-ticket` | Short-lived WebSocket ticket |

Notifications are never created from client input: there is no create/update
endpoint, so business alerts can only originate from trusted backend events.

### WebSocket authentication

Browsers cannot attach an `Authorization` header to a WebSocket handshake, and
long-lived access tokens must not be placed in a query string. The dashboard
therefore calls `POST /admin/notifications/ws-ticket` with its normal bearer
token and connects with the returned ticket
(`ws://host/api/admin/notifications/ws?ticket=...`). Tickets are JWTs signed
with `JWT_SECRET_KEY`, typed `ws_ticket`, and expire after
`NOTIFICATIONS_WS_TICKET_TTL_SECONDS` (default 30s). The socket is closed with
code `4401` before acceptance when the ticket is missing, expired, tampered
with, or belongs to a non-admin.

### Deployment

* **Single worker** (default `uvicorn app.main:app`): events are delivered to
  the sockets held by the same process. Nothing else is required.
* **Multiple workers / instances**: the in-memory manager cannot see other
  processes' sockets. Set `NOTIFICATIONS_REDIS_ENABLED=true` (Redis is already a
  dependency and `REDIS_URL` is already configured); every process subscribes to
  the `siora:notifications` channel and forwards events to its own connections.
  This was verified with two uvicorn processes: with the flag on, a socket held
  by process B receives events created by process A; with the flag off it does
  not.

The WebSocket is a delivery mechanism only. Reloading or reconnecting the page
resynchronises from REST, and the app behaves normally with no socket connected
at all.

### Migration

`alembic/versions/d4e5f6a7b8c9_add_admin_notifications.py` is additive only: it
creates `notifications` and `notification_reads`, and adds
`products.low_stock_threshold` (nullable) and `products.stock_alert_cycle`.
No existing table is dropped, renamed or retyped, and no data is rewritten.

## Address book and delivery charges

Customer delivery addresses plus the admin-configured delivery pricing that
checkout quotes from. Implemented in `app/modules/addresses/`:

| File | Responsibility |
|---|---|
| `models.py` | `Address` (per-user delivery address) and `DeliveryChargeSetting` (singleton settings row, id = 1) |
| `schemas.py` | Address create/update/out, delivery charge out/update, phone normalisation |
| `service.py` | Ownership-scoped CRUD, default-address rules, charge lookup and the free-delivery threshold |
| `geo.py` | The Bangladesh division/district taxonomy (8 divisions, 64 districts) and pair validation |
| `delivery.py` | The delivery-area policy: district -> inside/outside Dhaka |
| `router.py` | `/api/account/addresses*`, `/api/geo/divisions`, `/api/delivery-charges`, `/api/admin/delivery-charges` |

### One default address per user

Enforced twice, so a race cannot produce two defaults:

* `uq_addresses_single_default` - a partial unique index on
  `addresses.user_id WHERE is_default`.
* `_clear_default()` in the service - unsets the previous default inside the
  same transaction as the insert/update, so the swap is atomic.

Rules: the first saved address becomes the default; a lone address is promoted
to default when the book is read; deleting the default promotes the oldest
remaining address. Every read and write is scoped by `user_id`, so one customer
can never see or modify another's address (unknown ids return 404, never 403,
so the API does not confirm that someone else's address exists).

### Geography and the delivery zone

An address stores the official administrative units (`division`, `district`)
and **never** a delivery area chosen by the customer. `GET /api/geo/divisions`
publishes the taxonomy to the storefront so the dropdowns cannot drift from
what the backend validates; `geo.validate_division_district` rejects unknown
names and pairs whose district belongs to a different division.

`delivery.delivery_area_for_division` maps a division to a delivery zone, and it
is the only place that decision lives. Under the current two-category policy
exactly one division is inside Dhaka:

```python
INSIDE_DELIVERY_DIVISIONS = frozenset({"Dhaka"})
```

Every other division in the country is outside Dhaka. Widening the policy later
means editing that one constant; no form, UI or service changes. Division values
run through `geo.normalize_division`, so `" dhaka "`, `"Dhaka"` and `"DHAKA"` all
resolve to the same zone, and the city, postal code and any client-sent area are
never consulted.

An address whose division cannot be resolved returns `None`, and checkout
refuses the order instead of applying a guess. That only affects addresses saved
before the division field existed; the customer is asked to complete the address
(inline in Settings, or from checkout).

`geo.normalize_*` also normalises spelling, so `" dhaka "` is stored as
`"Dhaka"`, and each district string in the payload must match the taxonomy
exactly.

### Delivery pricing

`delivery_charge_settings` holds `inside_dhaka_charge`, `outside_dhaka_charge`
and `free_shipping_min_subtotal`. The row is seeded by the migration with the
previous flat rate (60 inside Dhaka) and 120 outside Dhaka.

`GET /api/delivery-charges` is public so the checkout page can show the exact
amount before an order is placed; `GET`/`PUT /api/admin/delivery-charges`
require the `system_management` admin permission. If the settings row is
missing, the public read answers 503 and checkout refuses the order rather than
silently charging zero.

### Checkout

`POST /api/checkout` accepts an optional `address_id` and `delivery_area`:

* With `address_id`, the address is loaded through the owner-scoped lookup and
  its stored fields win, so a tampered body cannot redirect an order.
* Without it, the customer-supplied `delivery_area` decides the charge
  (absent area keeps the previous inside-Dhaka behaviour for older clients).

The subtotal is always recomputed from `products.price`, the delivery charge
comes from the settings row, and the total is `subtotal - discount + delivery`.
The order stores a snapshot (`address_id`, `address_city`,
`address_postal_code`, `delivery_area`, `shipping_cost`), so editing or deleting
the address later — or re-pricing delivery — never rewrites a placed order.

### Migrations

`b5e0c1a2f304_add_address_book_and_delivery_charges.py` creates `addresses` and
`delivery_charge_settings` (seeded) and adds the four snapshot columns to
`orders`.

`d1a6c4f92b83_add_order_customer_email.py` adds the nullable
`orders.customer_email` column, filled from the session at checkout so a later
account email change cannot rewrite a placed order.

`c7f4b9e2a651_add_address_division_and_district.py` adds the nullable
`addresses.division` / `addresses.district` columns and relaxes `city` to
nullable. Existing rows are left untouched: their free-text `city` values are
ambiguous (an area, a city and a district all appear there), so no division or
district is guessed from them and their stored `delivery_area` keeps deciding the
delivery charge. Editing such a row with a division/district pair upgrades it
and re-derives the zone.
