# Noviq M-Commerce Platform

Complete cross-platform Mobile Commerce application built with **React Native (Expo)**, **React + TailwindCSS + Motion**, **Node.js + Express.js REST API**, **MySQL 8.0+ Database**, **PayHere Sandbox Payment Gateway**, and **IEEE 830 SRS Documentation**.

## Project Structure
- `server.ts` & `server/store.ts` — Express.js REST API (`/api/products`, `/api/cart`, `/api/orders`, `/api/auth`, `/api/payhere`) with automatic **MySQL 8.0+ (`mysql2`)** support and zero-config JSON fallback (`data/store.json`)
- `database/noviq_mcommerce_mysql.sql` — MySQL 8.0+ relational schema + seed data (`noviq_mcommerce`)
- `src/` — Responsive TailwindCSS mobile-first web storefront & Admin CRUD portal with Motion animations
- `mobile-expo/` — React Native (Expo SDK 52) mobile application for Android Studio Emulator & Expo Go
- `docs/SRS_Noviq_MCommerce.md` — IEEE 830 Software Requirements Specification

## 1. Import MySQL Database (Localhost)
Run `database/noviq_mcommerce_mysql.sql` in MySQL Workbench, phpMyAdmin, XAMPP, or MySQL CLI:
```bash
mysql -u root -p < database/noviq_mcommerce_mysql.sql
```

## 2. Run Backend & Web Storefront (Localhost)
1. Copy `payhere.env.example` to `.env`:
   - **Windows PowerShell**: `Copy-Item payhere.env.example .env`
   - **macOS / Linux**: `cp payhere.env.example .env`
2. Open `.env` and set your **MySQL** credentials (`DB_DRIVER=mysql`, `DB_HOST=127.0.0.1`, `DB_USER=root`, `DB_PASSWORD=...`, `DB_NAME=noviq_mcommerce`) and your **PayHere Sandbox** credentials:
   ```env
   PORT=3000
   APP_URL=http://localhost:3000
   DB_DRIVER=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=noviq_mcommerce
   PAYHERE_MERCHANT_ID=your_payhere_sandbox_merchant_id
   PAYHERE_MERCHANT_SECRET=your_payhere_sandbox_merchant_secret
   PAYHERE_MODE=sandbox
   SESSION_SECRET=noviq_local_dev_session_secret_change_me
   ```
   > **Note**: If MySQL is not running yet, the server automatically falls back to `data/store.json` so you can still test right away.
   > **PayHere Domain Rule**: In **PayHere Sandbox → Integrations → Domains & Credentials**, add `localhost` as a Website Domain and copy its domain-specific Merchant Secret.
3. Install and start on `http://localhost:3000` (inside the folder containing `package.json`):
   ```bash
   npm install
   npm run dev
   ```

## 3. Run React Native Mobile App (Android Studio / Expo Go)
1. Open a second terminal inside `mobile-expo/`:
   ```bash
   cd mobile-expo
   npm install
   ```
2. Copy `mobile-expo/.env.example` to `mobile-expo/.env`:
   - For Android Studio Emulator: `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000`
   - For Physical Phone (Expo Go on same Wi-Fi): `EXPO_PUBLIC_API_URL=http://<YOUR_PC_IP>:3000`
3. Start Expo:
   ```bash
   npx expo start
   ```
4. Press `a` to launch in Android Studio Emulator, or scan the QR code with **Expo Go**.
