# Siora Frontend API Inventory

This file lists the API endpoints currently defined or used by the frontend. It is grouped by app area and page.

## API Client

- Base API client: `src/api/axios.ts`
- Endpoint constants: `src/api/endpoints.ts`
- Service files: `src/api/services/*`

## Global APIs

These APIs run through providers, layouts, or axios interceptors and may affect multiple pages.

| API | Method | Frontend usage |
|---|---:|---|
| `/auth/me` | GET | `AuthProvider` loads current user when an access token exists |
| `/auth/logout` | POST | `AuthProvider.logout`, used from admin and storefront headers |
| `/auth/refresh` | POST | Axios interceptor retries after `401` |
| `/cart` | GET | `CartProvider` loads cart on app start |
| `/cart` | POST | Add product to cart |
| `/cart/items/:id` | PUT | Update cart item quantity |
| `/cart/items/:id` | DELETE | Remove or clear cart items |
| `/favorites` | GET | `FavoritesProvider` loads authenticated user favorites |
| `/favorites/:id` | POST | Add product to favorites |
| `/favorites/:id` | DELETE | Remove product from favorites |
| `/homepage` | GET | `HomePageContentProvider`, storefront homepage, storefront footer |

## Storefront Pages

| Page / route | APIs used |
|---|---|
| `/` - `HomePage` | `GET /homepage`, `GET /products`, `GET /brands` |
| `/brands` - `BrandsPage` | `GET /brands` |
| `/products` - `ProductsPage` | `GET /products`, `GET /brands` |
| `/products/:slug` - `ProductDetailsPage` | `GET /products/:id`, `GET /products/:id/reviews`, `POST /products/:id/reviews`, `POST /media/upload`, cart APIs, favorite APIs |
| `/favorites` - `FavoritesPage` | Favorites context: `GET /favorites`, `DELETE /favorites/:id`; product cards can also call favorite/cart APIs |
| `/cart` - `CartPage` | Cart context: `GET /cart`, `PUT /cart/items/:id`, `DELETE /cart/items/:id` |
| `/cart-drawer` - `CartDrawerPage` | Cart context: `GET /cart` |
| `/checkout` - `CheckoutPage` | `GET /geo/divisions`, `GET /account/addresses`, `GET /delivery-charges`, `POST /account/addresses`, `PATCH /account/addresses/:id`, `PATCH /account/addresses/:id/default`, `DELETE /account/addresses/:id`, `POST /checkout` (address selection only), then `GET /cart` through cart refresh |
| `/profile` - `AccountSettingsPage` | `GET /account`, `PUT /account`, `PUT /settings/password`, address book APIs |
| `/settings` - `AccountSettingsPage` | `GET /account`, `PUT /account`, `PUT /settings/password`, `GET /geo/divisions`, address book APIs (Address Book tab, inline form - no modal) |
| `/settings/history` - `OrderHistoryPage` | `GET /account/orders` (History tab in the settings sidebar) |
| `/settings/history/:orderId` - `OrderDetailsPage` | `GET /account/orders/:id`, `POST /account/orders/:id/cancel` |
| `/login` - `LoginPage` | `POST /auth/login` |
| Storefront auth modal | No real auth API; uses local design tokens for login/signup/forgot-password |

## Admin Pages

`AdminLayout` wraps admin pages with `AdminCatalogProvider`, so `GET /products` can load for admin routes even when the current page does not visibly use product data.

| Page / route | APIs used |
|---|---|
| `/admin/dashboard` - `AdminDashboardPage` | `GET /admin/dashboard/summary`, admin catalog `GET /products` |
| `/admin/products` - `AdminProductsPage` | `GET /products`, `POST /products`, `PUT /products/:id`, `POST /media/upload` |
| `/admin/inventory` - `AdminInventoryPage` | `GET /products`, `POST /products`, `PUT /products/:id`, `DELETE /products/:id`, `POST /media/upload` |
| `/admin/orders` - `AdminOrdersPage` | `GET /orders`, `PATCH /orders/:id/status` |
| `/admin/customers` - `CustomersPage` | `GET /customers` |
| `/admin/coupons` - `AdminCouponsPage` | `GET /coupons`, `POST /coupons` |
| `/admin/home-page` - `AdminHomePageControlPage` | `GET /homepage`, `PUT /homepage`, likely `POST /media/upload` through media upload fields |
| `/admin/reports` - `AdminReportsPage` | `GET /admin/dashboard/summary`, admin catalog `GET /products` |
| `/admin/settings` - `AdminSettingsPage` | `GET /account`, `PUT /account`, `PUT /settings/password` |
| `/admin/delivery-charges` - `AdminDeliverySettingsPage` | `GET /admin/delivery-charges`, `PUT /admin/delivery-charges` |

## Service-by-Service Endpoint List

### AuthService

| Service method | API | Method |
|---|---|---:|
| `login` | `/auth/login` | POST |
| `register` | `/auth/register` | POST |
| `logout` | `/auth/logout` | POST |
| `me` | `/auth/me` | GET |

### AccountService

| Service method | API | Method |
|---|---|---:|
| `get` | `/account` | GET |
| `update` | `/account` | PUT |
| `updatePassword` | `/settings/password` | PUT |

### GeoService

| Service method | API | Method |
|---|---|---:|
| `getDivisions` | `/geo/divisions` | GET |

### AddressService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/account/addresses` | GET |
| `create` | `/account/addresses` | POST |
| `update` | `/account/addresses/:id` | PATCH |
| `setDefault` | `/account/addresses/:id/default` | PATCH |
| `delete` | `/account/addresses/:id` | DELETE |

### DeliveryChargeService

| Service method | API | Method |
|---|---|---:|
| `get` | `/delivery-charges` | GET |
| `getForAdmin` | `/admin/delivery-charges` | GET |
| `update` | `/admin/delivery-charges` | PUT |

### ProductService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/products` | GET |
| `getById` | `/products/:id` | GET |
| `create` | `/products` | POST |
| `update` | `/products/:id` | PUT |
| `delete` | `/products/:id` | DELETE |
| `search` | `/products?q=:query` | GET |

### ReviewService

| Service method | API | Method |
|---|---|---:|
| `getByProduct` | `/products/:id/reviews` | GET |
| `create` | `/products/:id/reviews` | POST |

### BrandService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/brands` | GET |

### CartService

| Service method | API | Method |
|---|---|---:|
| `get` | `/cart` | GET |
| `add` | `/cart` | POST |
| `update` | `/cart/items/:id` | PUT |
| `delete` | `/cart/items/:id` | DELETE |
| `checkout` | `/checkout` (body: `address_id`, optional `note`/`coupon_code`) | POST |

### FavoriteService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/favorites` | GET |
| `add` | `/favorites/:id` | POST |
| `remove` | `/favorites/:id` | DELETE |

### OrderService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/orders` | GET |
| `getById` | `/orders/:id` | GET |
| `create` | `/orders` | POST |
| `update` | `/orders/:id` | PUT |
| `delete` | `/orders/:id` | DELETE |
| `search` | `/orders?q=:query` | GET |
| `updateStatus` | `/orders/:id/status` | PATCH |
| `getMyOrders` | `/account/orders` | GET |
| `getMyOrder` | `/account/orders/:id` | GET |
| `cancelMyOrder` | `/account/orders/:id/cancel` | POST |

`/orders*` is the admin surface (see `isAdminApiRequest` in `api/axios.ts`). The
customer order history uses the `/account/orders*` endpoints, which are scoped
by the backend to the bearer token's user.

### CustomerService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/customers` | GET |
| `getById` | `/customers/:id` | GET |
| `create` | `/customers` | POST |
| `update` | `/customers/:id` | PUT |
| `delete` | `/customers/:id` | DELETE |
| `search` | `/customers?q=:query` | GET |

### CouponService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/coupons` | GET |
| `create` | `/coupons` | POST |

### DashboardService

| Service method | API | Method |
|---|---|---:|
| `getSummary` | `/admin/dashboard/summary` | GET |

### HomePageService

| Service method | API | Method |
|---|---|---:|
| `get` | `/homepage` | GET |
| `update` | `/homepage` | PUT |

### MediaService

| Service method | API | Method |
|---|---|---:|
| `upload` | `/media/upload` | POST |

## Defined But Not Currently Used By Pages

These endpoints or service methods exist in the frontend API layer but are not currently wired into active page behavior.

- `POST /auth/register`
- `GET /customers/:id`
- `POST /customers`
- `PUT /customers/:id`
- `DELETE /customers/:id`
- `GET /customers?q=:query`
- `GET /orders/:id`
- `POST /orders`
- `PUT /orders/:id`
- `DELETE /orders/:id`
- `GET /orders?q=:query`
- `POST /orders/:id/payment`
- `GET /products?q=:query`
- `/categories`
- `/admin/inventory`
