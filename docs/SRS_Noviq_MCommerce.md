# Software Requirements Specification (SRS)
## Noviq — Cross-Platform Mobile Commerce (M-Commerce) Application

**Version:** 1.1  
**Date:** December 2026  
**Stack:** React Native (Expo SDK 52) · React 19 + Vite · Node.js + Express.js · MySQL / JSON Persistence · PayHere Sandbox Gateway

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the functional, non-functional, interface, security, and database requirements for **Noviq**, a role-based cross-platform Mobile Commerce (M-Commerce) shopping platform. Customers browse the **Shop** and must register/log in to complete purchases via **PayHere Sandbox** or **Cash on Delivery (COD)**, while **Admins** must log in to perform all system activities (Catalog CRUD, Image File Uploads, Orders Management, and Project/Schema Exports).

### 1.2 Scope
The application consists of three integrated layers:
1. **Mobile Client (`mobile-expo/`)**: Cross-platform Android & iOS mobile application built with React Native and Expo Go, featuring Customer/Admin authentication, Shop browsing, Cart management, PayHere Sandbox WebView checkout, and Admin management tabs.
2. **Responsive Web Storefront (`src/`)**: Mobile-first web client built with React, TypeScript, and Tailwind CSS enforcing Shop-only access for Users and Admin-gated system administration.
3. **Backend REST API (`server.ts`)**: Node.js + Express.js server exposing RESTful CRUD endpoints, `scrypt` password hashing, HMAC-SHA256 Bearer authentication, magic-byte-verified image uploads, and PayHere Sandbox signing + IPN verification.

### 1.3 Definitions & Acronyms
- **M-Commerce**: Mobile Commerce conducted via smartphones/tablets.
- **RBAC**: Role-Based Access Control (`user` vs `admin`).
- **CRUD**: Create, Read, Update, and Delete data persistence operations.
- **LKR**: Sri Lankan Rupee currency (`ISO 4217`).
- **IPN**: Instant Payment Notification server-to-server webhook callback from PayHere.

---

## 2. Overall Description

### 2.1 User Classes & Access Matrix
1. **Guest (Unauthenticated)**: Can browse the **Shop**, filter/search products, view Product Details, and add items to the Shopping Bag. Must log in or register before completing checkout.
2. **Customer (`role: 'user'`)**: Registers and logs in via `/api/auth/register` or `/api/auth/login`. Has access strictly to **Shop** and purchasing (Checkout & PayHere Sandbox payment). Cannot access Admin inventory, all-orders management, or project exports.
3. **Administrator (`role: 'admin'`)**: Registers (first-run bootstrap or via `ADMIN_INVITE_CODE`) and logs in before performing any system activity: Catalog Inventory CRUD (`POST`/`PUT`/`DELETE /api/products`), Product Image File Uploads (`POST /api/uploads/product-image`), Order Lifecycle Management (`GET`/`PATCH`/`DELETE /api/orders`), Sandbox Transaction Simulation, and Project/SRS/MySQL Exports.

### 2.2 Design & Compliance Constraints
- **No External Image URLs in Catalog Manager**: Admins upload product images directly from local device files (`PNG`, `JPG`, `WEBP` up to 2.5 MB), validated via binary magic-byte inspection on the server.
- **No Card Storage**: Payment card numbers, CVVs, and expiry dates are never collected or stored in the database or browser storage.

---

## 3. System Features & Functional Requirements

### 3.1 Authentication & RBAC (`FR-0`)
- **FR-0.1**: Passwords are salted with 16 random bytes and hashed via `crypto.scryptSync`, verified using `crypto.timingSafeEqual`.
- **FR-0.2**: Authenticated sessions issue HMAC-SHA256 signed Bearer tokens held strictly in client runtime memory.
- **FR-0.3**: Purchase endpoints (`POST /api/orders`, `POST /api/payhere/checkout-session`) enforce authenticated user login; all administrative endpoints enforce `role === 'admin'`.

### 3.2 Product Catalog, Search & File Upload (`FR-1`, `FR-2`, `FR-3`)
- **FR-1.1**: Public Shop displays catalog items with image, brand, category, star rating, stock count, and LKR price (`GET /api/products`).
- **FR-2.1**: Product Detail view displays full description, specs, variant selector, and stock-bounded quantity stepper.
- **FR-3.1**: Admin-only Catalog CRUD allows creating, editing, and deleting products (`POST`, `PUT`, `DELETE /api/products`) with direct image file upload (`POST /api/uploads/product-image`).

### 3.3 Shopping Cart & Authenticated Checkout (`FR-4`, `FR-5`)
- **FR-4.1**: Add, update quantity, remove item, or clear shopping bag (`GET`, `POST`, `PUT`, `DELETE /api/cart`).
- **FR-5.1**: Checkout requires an authenticated session (`Authorization: Bearer <token>`), validates shipping fields, atomically deducts product stock, and creates an order snapshot (`POST /api/orders`).

### 3.4 PayHere Sandbox Payment Gateway (`FR-6`)
- **FR-6.1**: Server generates the official PayHere MD5 checkout signature using `PAYHERE_MERCHANT_ID` and `PAYHERE_MERCHANT_SECRET`:
  ```text
  hash = UPPERCASE(MD5(merchant_id + order_id + amount_2dp + currency + UPPERCASE(MD5(merchant_secret))))
  ```
- **FR-6.2**: Server IPN webhook (`POST /api/payhere/notify`) verifies `md5sig` via timing-safe comparison and updates payment/order status.

---

## 4. REST API Endpoints

| Access | Method | Endpoint | Purpose |
| :--- | :--- | :--- | :--- |
| Public | `GET` | `/api/auth/status` | Check first-run Admin setup status |
| Public | `POST` | `/api/auth/register` | Register Customer or Admin account |
| Public | `POST` | `/api/auth/login` | Log in and receive Bearer token |
| Public | `GET` | `/api/products` | Browse/filter/search Shop products |
| Public | `GET/POST/PUT/DELETE` | `/api/cart*` | Manage session shopping bag |
| Auth (`user`/`admin`) | `POST` | `/api/orders` | Purchase / create order (Login required) |
| Auth (`user`/`admin`) | `POST` | `/api/payhere/checkout-session` | Generate signed PayHere Sandbox payload |
| Admin Only | `POST` | `/api/uploads/product-image` | Upload product image binary (PNG/JPG/WEBP) |
| Admin Only | `POST/PUT/DELETE` | `/api/products*` | Create, update, or delete products |
| Admin Only | `GET/PATCH/DELETE` | `/api/orders*` | View all orders, update status, delete |
| Admin Only | `GET` | `/api/export/*` | Download Project ZIP, SRS, and MySQL script |
