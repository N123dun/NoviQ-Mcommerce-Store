-- ============================================================================
-- Noviq M-Commerce Application — MySQL 8.0+ Database Schema & Seed Script
-- Includes: Users (RBAC), Products, Variants, Specs, Cart Items, Orders,
--           Order Items, and PayHere Sandbox Transaction Logs
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `noviq_mcommerce`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `noviq_mcommerce`;

-- ----------------------------------------------------------------------------
-- 1. Users Table (Customers & Admins — scrypt salted password hashes)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `email` VARCHAR(120) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  INDEX `idx_users_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Products Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `products` (
  `id` VARCHAR(64) NOT NULL,
  `title` VARCHAR(120) NOT NULL,
  `brand` VARCHAR(60) NOT NULL DEFAULT 'Noviq Studio',
  `category` ENUM('Audio', 'Desk & Tech', 'Wearables', 'Carry', 'Lifestyle') NOT NULL,
  `price_lkr` DECIMAL(12, 2) NOT NULL,
  `stock` INT UNSIGNED NOT NULL DEFAULT 0,
  `rating` DECIMAL(2, 1) NOT NULL DEFAULT 4.8,
  `review_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `image_url` VARCHAR(500) NULL,
  `badge` VARCHAR(24) NULL,
  `description` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_products_category` (`category`),
  CONSTRAINT `chk_products_price` CHECK (`price_lkr` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Product Variants Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `product_variants` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` VARCHAR(64) NOT NULL,
  `variant_name` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_product_variant` (`product_id`, `variant_name`),
  CONSTRAINT `fk_variants_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Product Technical Specs Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `product_specs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` VARCHAR(64) NOT NULL,
  `spec_label` VARCHAR(120) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `idx_specs_product` (`product_id`),
  CONSTRAINT `fk_specs_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Shopping Cart Items Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `cart_items` (
  `id` VARCHAR(64) NOT NULL,
  `session_id` VARCHAR(64) NOT NULL,
  `product_id` VARCHAR(64) NOT NULL,
  `variant` VARCHAR(64) NOT NULL DEFAULT 'Standard',
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `added_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_cart_session` (`session_id`),
  UNIQUE KEY `uq_cart_session_product_variant` (`session_id`, `product_id`, `variant`),
  CONSTRAINT `fk_cart_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_cart_qty` CHECK (`quantity` BETWEEN 1 AND 50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Orders Table (Authenticated purchase tied to users.id)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `orders` (
  `id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(64) NULL,
  `session_id` VARCHAR(64) NOT NULL,
  `subtotal_lkr` DECIMAL(12, 2) NOT NULL,
  `delivery_fee_lkr` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `total_lkr` DECIMAL(12, 2) NOT NULL,
  `currency` CHAR(3) NOT NULL DEFAULT 'LKR',
  `customer_first_name` VARCHAR(60) NOT NULL,
  `customer_last_name` VARCHAR(60) NOT NULL,
  `customer_email` VARCHAR(120) NOT NULL,
  `customer_phone` VARCHAR(30) NOT NULL,
  `customer_address` VARCHAR(200) NOT NULL,
  `customer_city` VARCHAR(60) NOT NULL,
  `payment_method` ENUM('PAYHERE', 'COD') NOT NULL DEFAULT 'PAYHERE',
  `payment_status` ENUM('UNPAID', 'PENDING', 'PAID', 'FAILED', 'CANCELLED', 'CHARGEDBACK', 'COD_DUE') NOT NULL DEFAULT 'PENDING',
  `order_status` ENUM('Awaiting Payment', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled') NOT NULL DEFAULT 'Awaiting Payment',
  `payhere_payment_id` VARCHAR(64) NULL,
  `payhere_status_message` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_orders_user` (`user_id`),
  INDEX `idx_orders_status` (`order_status`, `payment_status`),
  INDEX `idx_orders_created` (`created_at`),
  CONSTRAINT `fk_orders_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Order Items Snapshot Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `order_items` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` VARCHAR(64) NOT NULL,
  `product_id` VARCHAR(64) NULL,
  `title` VARCHAR(120) NOT NULL,
  `variant` VARCHAR(64) NOT NULL,
  `unit_price_lkr` DECIMAL(12, 2) NOT NULL,
  `quantity` INT UNSIGNED NOT NULL,
  `line_total_lkr` DECIMAL(12, 2) NOT NULL,
  `image_url` VARCHAR(500) NULL,
  PRIMARY KEY (`id`),
  INDEX `idx_order_items_order` (`order_id`),
  CONSTRAINT `fk_order_items_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_order_items_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Payment Transactions Log Table (PCI-Safe: No Card Numbers / CVV Stored)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `payment_transactions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` VARCHAR(64) NOT NULL,
  `gateway` ENUM('PAYHERE_SANDBOX', 'PAYHERE_LIVE', 'COD') NOT NULL,
  `payhere_payment_id` VARCHAR(64) NULL,
  `amount_lkr` DECIMAL(12, 2) NOT NULL,
  `currency` CHAR(3) NOT NULL DEFAULT 'LKR',
  `status_code` VARCHAR(16) NULL,
  `md5sig_verified` TINYINT(1) NOT NULL DEFAULT 0,
  `status_message` VARCHAR(255) NULL,
  `recorded_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_transactions_order` (`order_id`),
  CONSTRAINT `fk_transactions_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Seed Data
-- ============================================================================
INSERT INTO `products`
  (`id`, `title`, `brand`, `category`, `price_lkr`, `stock`, `rating`, `review_count`, `image_url`, `badge`, `description`)
VALUES
  ('prod-anc-01', 'Noviq Studio ANC Headphones', 'Noviq Audio', 'Audio', 38500.00, 18, 4.9, 124, '/src/assets/images/product_anc_headphones_1796917095357.jpg', 'Flagship', 'Adaptive hybrid active noise cancellation with 40mm beryllium-coated drivers, brushed aluminum yokes, and 45-hour USB-C battery life.'),
  ('prod-kb-02', 'Tactile 75% Aluminum Keyboard', 'Noviq Desk', 'Desk & Tech', 29900.00, 14, 4.8, 89, '/src/assets/images/product_mech_keyboard_1796917098339.jpg', 'In Stock', 'CNC-machined 6063 anodized aluminum gasket-mount mechanical keyboard with hot-swappable tactile switches and dye-sub PBT keycaps.'),
  ('prod-wt-03', 'Chrono Ti-2 Minimal Smartwatch', 'Noviq Wear', 'Wearables', 44000.00, 9, 4.7, 64, '/src/assets/images/product_smart_watch_1796917098751.jpg', 'Limited Run', 'Grade-5 bead-blasted titanium case with sapphire glass AMOLED display, dual-band GPS, and 10-day battery endurance.'),
  ('prod-bp-04', 'Transit 22L Weatherproof Pack', 'Noviq Carry', 'Carry', 21500.00, 22, 4.9, 156, '/src/assets/images/product_everyday_backpack_1796917098553.jpg', 'Best Seller', 'Structured 840D ballistic carbonate-coated commuter pack with suspended 16-inch laptop vault and AquaGuard YKK zippers.'),
  ('prod-tm-05', 'Ceramic-Lined Travel Tumbler', 'Noviq Living', 'Lifestyle', 7800.00, 40, 4.8, 212, '/src/assets/images/product_ceramic_tumbler_1796917099154.jpg', NULL, 'Double-wall vacuum insulated stainless tumbler with true ceramic interior coating to keep coffee pure and metallic-free for 8 hours.'),
  ('prod-dk-06', 'Studio Desk Complete Bundle', 'Noviq Studio', 'Desk & Tech', 84900.00, 6, 5.0, 31, '/src/assets/images/hero_noviq_desk_1796917097985.jpg', 'Bundle Save', 'Curated workstation trio combining the Studio ANC Headphones, Tactile 75% Keyboard, and Transit 22L Pack with complimentary express shipping.')
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

INSERT IGNORE INTO `product_variants` (`product_id`, `variant_name`) VALUES
  ('prod-anc-01', 'Graphite Matte'), ('prod-anc-01', 'Warm Silver'),
  ('prod-kb-02', 'Anodized Silver'), ('prod-kb-02', 'Obsidian Dark'),
  ('prod-wt-03', 'Titanium / Charcoal Nylon'), ('prod-wt-03', 'Titanium / Slate Fluoro'),
  ('prod-bp-04', 'Matte Charcoal'), ('prod-bp-04', 'Deep Navy'),
  ('prod-tm-05', 'Obsidian Black'), ('prod-tm-05', 'Stone Chalk'),
  ('prod-dk-06', 'Signature Graphite Set');

INSERT INTO `product_specs` (`product_id`, `spec_label`) VALUES
  ('prod-anc-01', '45h ANC Playback'),
  ('prod-anc-01', 'Bluetooth 5.4 Multipoint'),
  ('prod-kb-02', '75% Compact Layout'),
  ('prod-kb-02', 'Hot-Swappable PCB'),
  ('prod-wt-03', '42mm Titanium Case'),
  ('prod-wt-03', '5ATM Water Resistance'),
  ('prod-bp-04', '22L Capacity'),
  ('prod-bp-04', '16-inch Padded Laptop Sleeve'),
  ('prod-tm-05', '355ml / 12oz'),
  ('prod-tm-05', 'True Ceramic Interior'),
  ('prod-dk-06', '3-Piece Flagship Set'),
  ('prod-dk-06', '2-Year Local Warranty');

INSERT IGNORE INTO `orders`
  (`id`, `user_id`, `session_id`, `subtotal_lkr`, `delivery_fee_lkr`, `total_lkr`, `currency`, `customer_first_name`, `customer_last_name`, `customer_email`, `customer_phone`, `customer_address`, `customer_city`, `payment_method`, `payment_status`, `order_status`, `payhere_payment_id`, `payhere_status_message`)
VALUES
  ('NVQ-1042', NULL, 'seed-demo', 38500.00, 0.00, 38500.00, 'LKR', 'Kasun', 'Perera', 'kasun.perera@example.lk', '0771234567', '42 Ward Place, Colombo 07', 'Colombo', 'PAYHERE', 'PAID', 'Confirmed', 'PH-SBX-884120', 'Successfully received via PayHere Sandbox');

INSERT INTO `order_items`
  (`order_id`, `product_id`, `title`, `variant`, `unit_price_lkr`, `quantity`, `line_total_lkr`, `image_url`)
VALUES
  ('NVQ-1042', 'prod-anc-01', 'Noviq Studio ANC Headphones', 'Graphite Matte', 38500.00, 1, 38500.00, '/src/assets/images/product_anc_headphones_1796917095357.jpg');

INSERT INTO `payment_transactions`
  (`order_id`, `gateway`, `payhere_payment_id`, `amount_lkr`, `currency`, `status_code`, `md5sig_verified`, `status_message`)
VALUES
  ('NVQ-1042', 'PAYHERE_SANDBOX', 'PH-SBX-884120', 38500.00, 'LKR', '2', 1, 'Successfully received via PayHere Sandbox');
