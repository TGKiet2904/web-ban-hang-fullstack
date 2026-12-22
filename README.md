# Nova Shop E-commerce

Production-oriented MERN e-commerce application with a React storefront and Express/MongoDB API.

## Features

- User registration and login with JWT access/refresh tokens
- Product catalog with search, category/brand/price/sale/newness/popularity filters, pagination, favorites, and detail pages
- Persistent MongoDB cart and server-side checkout
- COD checkout, coupon validation, stock deduction, and cancellation inventory restoration
- Order history and account pages
- Dedicated `/admin` dashboard with date-filtered revenue/order charts, top products, and CSV export
- Admin inventory adjustments with auditable stock movement records
- Return/refund requests with admin approval and stock restoration on approved returns
- Admin reports grouped by day, ISO week, or month with inventory and cost-snapshot profit metrics
- Admin order search, status filtering, server pagination, order details, and validated status transitions
- Admin user search, role/status filters, spending totals, and account lock controls
- Customer feedback/contact intake and admin response tracking
- Admin product create/edit/stock/price controls and soft hide/unhide
- Every `/api/admin/*` endpoint requires a JWT and the exact `admin` role
- Seed data for local development

## Requirements

- Node.js 20+
- MongoDB running locally or a MongoDB Atlas connection

## Setup

```powershell
npm install --prefix backend
npm install --prefix frontend
npm install
Copy-Item backend/.env.example backend/.env
```

Update `backend/.env` with your MongoDB URI and strong JWT secrets. Start MongoDB, then:

```powershell
npm run seed
npm run dev
```

`npm run seed` resets the development collections and recreates the sample catalog, accounts, orders, and feedback. Do not use it against production data.

- Storefront: http://localhost:5173
- API: http://localhost:5000/api
- Admin: http://localhost:5173/admin
- Customer feedback form: http://localhost:5173/feedback

## Development accounts

Seed creates:

- Admin: `admin@novashop.vn` / `Admin@123`
- Customer: `customer@novashop.vn` / `Customer@123`

## API overview

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public (`user` role assigned by server) |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/refresh` | Public |
| GET/PATCH | `/api/auth/me` | Authenticated |
| POST | `/api/feedback` | Public |
| GET | `/api/products` | Public |
| GET | `/api/products/categories` | Public |
| GET | `/api/products/:slug` | Public |
| POST/PATCH/DELETE | `/api/products` | Admin/manager |
| GET/PUT | `/api/cart` | Authenticated |
| DELETE | `/api/cart/:productId` | Authenticated |
| GET/POST | `/api/orders` | Authenticated |
| GET/PATCH cancel | `/api/orders/:id` | Authenticated |
| GET | `/api/admin/overview?range=7d\|30d\|all` | Admin |
| GET | `/api/admin/orders?page=1&limit=10&status=&search=` | Admin |
| GET | `/api/admin/orders/:id` | Admin |
| PATCH | `/api/admin/orders/:id/status` | Admin |
| GET | `/api/admin/orders/export.csv?range=30d` | Admin |
| GET | `/api/admin/users?page=1&search=&role=&state=` | Admin |
| PATCH | `/api/admin/users/:id` | Admin |
| GET | `/api/admin/feedback?status=&page=1` | Admin |
| PATCH | `/api/admin/feedback/:id` | Admin |
| GET/POST | `/api/admin/products` | Admin |
| PATCH/DELETE | `/api/admin/products/:id` | Admin |
| GET | `/api/admin/inventory?low=true&threshold=5` | Admin |
| POST | `/api/admin/products/:id/inventory` | Admin |
| GET | `/api/admin/inventory/logs` | Admin |
| GET | `/api/admin/returns?status=requested` | Admin |
| PATCH | `/api/admin/returns/:id` | Admin |
| GET | `/api/admin/reports?period=daily&range=30d` | Admin |
| GET | `/api/admin/reports/export.csv?period=monthly&range=all` | Admin |
| GET | `/api/admin/users/:id/orders` | Admin |
| GET/POST | `/api/admin/categories` | Admin |
| GET/POST | `/api/admin/coupons` | Admin |

Order state transitions are enforced by the API: pending → confirmed → processing → shipping → delivered; cancellation is allowed before shipping, delivered orders may be returned, and returned orders may be refunded. Cancelling restores inventory. Dashboard revenue and user spending include delivered or paid orders (excluding cancelled/refunded orders).

## Admin workflow

1. Sign in using the seeded admin account.
2. Visit `/admin`; customer and unauthenticated accounts are redirected away.
3. Use the sidebar to manage products, orders, users, and customer feedback.
4. On the dashboard choose 7 days, 30 days, or all-time; the CSV button downloads orders in the selected period.
5. Submit customer messages from `/feedback`; admins can assign a status and save an internal response note.

Admins authenticate to `/admin/dashboard`; successful admin login redirects there. Storefront registrations are always assigned the `user` role. Legacy `customer` accounts remain valid as storefront accounts. Return requests may be filed after delivery; approved returns restore stock and are recorded in inventory history. Refund status is administrative bookkeeping only: no payment provider is configured, so actual money transfers must be completed and verified separately before an admin marks the refund as done. Profit reporting is only calculated for order items with a stored cost-price snapshot; older orders may not have cost data.

The seed script resets development collections. Run it only against a disposable local database.

## External payments

No real payment credentials are embedded. `VNPAY` and `MOMO` are accepted checkout values, but should only be enabled after credentials, callback URLs, webhook verification, and payment-provider SDK configuration are supplied.
