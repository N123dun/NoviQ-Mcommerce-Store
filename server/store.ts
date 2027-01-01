import crypto from 'crypto';
import fs from 'fs';
import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';
import path from 'path';
import type {
  CartItem,
  CartSummary,
  CustomerDetails,
  EnrichedCartItem,
  Order,
  OrderItemSnapshot,
  OrderStatus,
  PaymentGatewayMethod,
  PaymentStatus,
  Product,
  ProductCategory,
  StoredUserRecord,
} from '../src/types.ts';

export const FREE_DELIVERY_THRESHOLD_LKR = 25000;
export const STANDARD_DELIVERY_FEE_LKR = 650;

interface DatabaseSchema {
  users: StoredUserRecord[];
  products: Product[];
  carts: Record<string, CartItem[]>;
  orders: Order[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

const SEED_PRODUCTS: Product[] = [
  {
    id: 'prod-anc-01',
    title: 'Noviq Studio ANC Headphones',
    brand: 'Noviq Audio',
    category: 'Audio',
    priceLkr: 38500,
    stock: 18,
    rating: 4.9,
    reviewCount: 124,
    imageUrl: '/src/assets/images/product_anc_headphones_1796917095357.jpg',
    badge: 'Flagship',
    description:
      'Adaptive hybrid active noise cancellation with 40mm beryllium-coated drivers, brushed aluminum yokes, and 45-hour USB-C battery life.',
    specs: ['45h ANC Playback', 'Bluetooth 5.4 Multipoint', 'USB-C Lossless Audio', '265g Lightweight Frame'],
    variants: ['Graphite Matte', 'Warm Silver'],
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'prod-kb-02',
    title: 'Tactile 75% Aluminum Keyboard',
    brand: 'Noviq Desk',
    category: 'Desk & Tech',
    priceLkr: 29900,
    stock: 14,
    rating: 4.8,
    reviewCount: 89,
    imageUrl: '/src/assets/images/product_mech_keyboard_1796917098339.jpg',
    badge: 'In Stock',
    description:
      'CNC-machined 6063 anodized aluminum gasket-mount mechanical keyboard with hot-swappable tactile switches and dye-sub PBT keycaps.',
    specs: ['75% Compact Layout', 'Tri-Mode Wireless / USB-C', 'Hot-Swappable PCB', '4000mAh Battery'],
    variants: ['Anodized Silver', 'Obsidian Dark'],
    createdAt: '2026-11-02T08:00:00.000Z',
    updatedAt: '2026-11-02T08:00:00.000Z',
  },
  {
    id: 'prod-wt-03',
    title: 'Chrono Ti-2 Minimal Smartwatch',
    brand: 'Noviq Wear',
    category: 'Wearables',
    priceLkr: 44000,
    stock: 9,
    rating: 4.7,
    reviewCount: 64,
    imageUrl: '/src/assets/images/product_smart_watch_1796917098751.jpg',
    badge: 'Limited Run',
    description:
      'Grade-5 bead-blasted titanium case with sapphire glass AMOLED display, dual-band GPS, and 10-day battery endurance.',
    specs: ['42mm Titanium Case', 'Sapphire Crystal', '5ATM Water Resistance', '10-Day Battery'],
    variants: ['Titanium / Charcoal Nylon', 'Titanium / Slate Fluoro'],
    createdAt: '2026-11-03T08:00:00.000Z',
    updatedAt: '2026-11-03T08:00:00.000Z',
  },
  {
    id: 'prod-bp-04',
    title: 'Transit 22L Weatherproof Pack',
    brand: 'Noviq Carry',
    category: 'Carry',
    priceLkr: 21500,
    stock: 22,
    rating: 4.9,
    reviewCount: 156,
    imageUrl: '/src/assets/images/product_everyday_backpack_1796917098553.jpg',
    badge: 'Best Seller',
    description:
      'Structured 840D ballistic carbonate-coated commuter pack with suspended 16-inch laptop vault and AquaGuard YKK zippers.',
    specs: ['22L Capacity', '16-inch Padded Laptop Sleeve', 'Waterproof Ripstop Shell', 'Magnetic Sternum Strap'],
    variants: ['Matte Charcoal', 'Deep Navy'],
    createdAt: '2026-11-04T08:00:00.000Z',
    updatedAt: '2026-11-04T08:00:00.000Z',
  },
  {
    id: 'prod-tm-05',
    title: 'Ceramic-Lined Travel Tumbler',
    brand: 'Noviq Living',
    category: 'Lifestyle',
    priceLkr: 7800,
    stock: 40,
    rating: 4.8,
    reviewCount: 212,
    imageUrl: '/src/assets/images/product_ceramic_tumbler_1796917099154.jpg',
    description:
      'Double-wall vacuum insulated stainless tumbler with true ceramic interior coating to keep coffee pure and metallic-free for 8 hours.',
    specs: ['355ml / 12oz', 'True Ceramic Interior', 'Leak-Lock Steel Lid', 'Cup-Holder Fit'],
    variants: ['Obsidian Black', 'Stone Chalk'],
    createdAt: '2026-11-05T08:00:00.000Z',
    updatedAt: '2026-11-05T08:00:00.000Z',
  },
  {
    id: 'prod-dk-06',
    title: 'Studio Desk Complete Bundle',
    brand: 'Noviq Studio',
    category: 'Desk & Tech',
    priceLkr: 84900,
    stock: 6,
    rating: 5.0,
    reviewCount: 31,
    imageUrl: '/src/assets/images/hero_noviq_desk_1796917097985.jpg',
    badge: 'Bundle Save',
    description:
      'Curated workstation trio combining the Studio ANC Headphones, Tactile 75% Keyboard, and Transit 22L Pack with complimentary express shipping.',
    specs: ['3-Piece Flagship Set', '2-Year Local Warranty', 'Coiled Aviator USB-C Cable Included', 'Free Islandwide Express'],
    variants: ['Signature Graphite Set'],
    createdAt: '2026-11-06T08:00:00.000Z',
    updatedAt: '2026-11-06T08:00:00.000Z',
  },
];

const SEED_ORDERS: Order[] = [
  {
    id: 'NVQ-1042',
    userId: 'seed-user-1',
    sessionId: 'seed-demo',
    items: [
      {
        productId: 'prod-anc-01',
        title: 'Noviq Studio ANC Headphones',
        variant: 'Graphite Matte',
        unitPriceLkr: 38500,
        quantity: 1,
        lineTotalLkr: 38500,
        imageUrl: '/src/assets/images/product_anc_headphones_1796917095357.jpg',
      },
    ],
    subtotalLkr: 38500,
    deliveryFeeLkr: 0,
    totalLkr: 38500,
    currency: 'LKR',
    customer: {
      firstName: 'Kasun',
      lastName: 'Perera',
      email: 'kasun.perera@example.lk',
      phone: '0771234567',
      address: '42 Ward Place, Colombo 07',
      city: 'Colombo',
    },
    paymentMethod: 'PAYHERE',
    paymentStatus: 'PAID',
    orderStatus: 'Confirmed',
    payherePaymentId: 'PH-SBX-884120',
    payhereStatusMessage: 'Successfully received via PayHere Sandbox',
    createdAt: '2026-12-08T10:15:00.000Z',
    updatedAt: '2026-12-08T10:16:00.000Z',
  },
];

// ---------------- JSON FALLBACK HELPERS ----------------

function ensureStoreFile(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: DatabaseSchema = {
      users: [],
      products: SEED_PRODUCTS,
      carts: {},
      orders: SEED_ORDERS,
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      products: Array.isArray(parsed.products) ? parsed.products : SEED_PRODUCTS,
      carts: parsed.carts && typeof parsed.carts === 'object' ? parsed.carts : {},
      orders: Array.isArray(parsed.orders)
        ? parsed.orders.map((o) => ({ ...o, userId: o.userId || 'seed-user-1' }))
        : SEED_ORDERS,
    };
  } catch {
    const fallback: DatabaseSchema = {
      users: [],
      products: SEED_PRODUCTS,
      carts: {},
      orders: SEED_ORDERS,
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), 'utf-8');
    return fallback;
  }
}

function writeStoreFile(data: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function buildCartSummaryFromItems(
  products: Product[],
  rawItems: CartItem[],
  sessionId: string,
): CartSummary {
  const enriched: EnrichedCartItem[] = [];

  for (const item of rawItems) {
    const product = products.find((p) => p.id === item.productId);
    if (!product) continue;
    enriched.push({
      ...item,
      product,
      lineTotalLkr: product.priceLkr * item.quantity,
    });
  }

  const subtotalLkr = enriched.reduce((sum, item) => sum + item.lineTotalLkr, 0);
  const itemCount = enriched.reduce((sum, item) => sum + item.quantity, 0);
  const deliveryFeeLkr =
    subtotalLkr === 0 || subtotalLkr >= FREE_DELIVERY_THRESHOLD_LKR
      ? 0
      : STANDARD_DELIVERY_FEE_LKR;

  return {
    sessionId,
    items: enriched,
    itemCount,
    subtotalLkr,
    deliveryFeeLkr,
    freeDeliveryThresholdLkr: FREE_DELIVERY_THRESHOLD_LKR,
    totalLkr: subtotalLkr + deliveryFeeLkr,
  };
}

// ---------------- MYSQL ENGINE STATE ----------------

let mysqlPool: Pool | null = null;
let activeDbDriver: 'mysql' | 'json' = 'json';
let activeDbMessage = 'Using local JSON store (data/store.json)';

function toIsoString(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val) return new Date(val).toISOString();
  return new Date().toISOString();
}

export async function initDatabase(): Promise<{ driver: 'mysql' | 'json'; message: string }> {
  const requestedDriver = (process.env.DB_DRIVER || '').trim().toLowerCase();
  const host = (process.env.DB_HOST || process.env.MYSQL_HOST || '').trim();
  const shouldTryMysql = requestedDriver === 'mysql' || (requestedDriver !== 'json' && Boolean(host));

  if (!shouldTryMysql) {
    ensureStoreFile();
    activeDbDriver = 'json';
    activeDbMessage = 'Local JSON store active (set DB_DRIVER=mysql in .env for MySQL)';
    return { driver: activeDbDriver, message: activeDbMessage };
  }

  try {
    const dbHost = host || '127.0.0.1';
    const dbPort = Number(process.env.DB_PORT || process.env.MYSQL_PORT || 3306);
    const dbUser = (process.env.DB_USER || process.env.MYSQL_USER || 'root').trim();
    const dbPassword = process.env.DB_PASSWORD ?? process.env.MYSQL_PASSWORD ?? '';
    const dbName = (process.env.DB_NAME || process.env.MYSQL_DATABASE || 'noviq_mcommerce').trim();

    // Ensure database exists first
    const bootstrapConn = await mysql.createConnection({
      host: dbHost,
      port: dbPort,
      user: dbUser,
      password: dbPassword,
      multipleStatements: true,
    });
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await bootstrapConn.end();

    const pool = mysql.createPool({
      host: dbHost,
      port: dbPort,
      user: dbUser,
      password: dbPassword,
      database: dbName,
      waitForConnections: true,
      connectionLimit: 10,
    });

    // Apply schema script if tables don't exist yet
    const sqlPath = path.resolve(process.cwd(), 'database', 'noviq_mcommerce_mysql.sql');
    const [tables] = await pool.query<RowDataPacket[]>('SHOW TABLES');
    if (tables.length === 0 && fs.existsSync(sqlPath)) {
      const schemaSql = fs
        .readFileSync(sqlPath, 'utf-8')
        .replace(/CREATE DATABASE[\s\S]*?;/i, '')
        .replace(/USE\s+`?noviq_mcommerce`?\s*;/i, '');
      const seedConn = await mysql.createConnection({
        host: dbHost,
        port: dbPort,
        user: dbUser,
        password: dbPassword,
        database: dbName,
        multipleStatements: true,
      });
      await seedConn.query(schemaSql);
      await seedConn.end();
    } else {
      // Ensure order_items.image_url exists on upgraded DBs
      const [cols] = await pool.query<RowDataPacket[]>(
        "SHOW COLUMNS FROM `order_items` LIKE 'image_url'",
      );
      if (cols.length === 0) {
        await pool.query('ALTER TABLE `order_items` ADD COLUMN `image_url` VARCHAR(500) NULL');
      }
    }

    mysqlPool = pool;
    activeDbDriver = 'mysql';
    activeDbMessage = `MySQL connected (${dbHost}:${dbPort}/${dbName})`;
    console.log(`Database ready: ${activeDbMessage}`);
    return { driver: activeDbDriver, message: activeDbMessage };
  } catch (err) {
    console.warn('MySQL connection failed, falling back to JSON store:', err);
    ensureStoreFile();
    activeDbDriver = 'json';
    activeDbMessage = 'JSON fallback active (MySQL unreachable on configured host/port)';
    return { driver: activeDbDriver, message: activeDbMessage };
  }
}

export function getDatabaseStatus() {
  return {
    driver: activeDbDriver,
    message: activeDbMessage,
  };
}

// ---------------- AUTH / USERS REPOSITORY ----------------

export async function dbGetAuthStatus(): Promise<{ hasAdmin: boolean }> {
  if (mysqlPool) {
    const [rows] = await mysqlPool.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'",
    );
    return { hasAdmin: Number(rows[0]?.cnt || 0) > 0 };
  }
  const db = ensureStoreFile();
  return { hasAdmin: db.users.some((u) => u.role === 'admin') };
}

export async function dbFindUserById(id: string): Promise<StoredUserRecord | null> {
  if (mysqlPool) {
    const [rows] = await mysqlPool.query<RowDataPacket[]>(
      'SELECT id, name, email, password_hash, role, created_at FROM users WHERE id = ? LIMIT 1',
      [id],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      name: String(r.name),
      email: String(r.email),
      passwordHash: String(r.password_hash),
      role: r.role === 'admin' ? 'admin' : 'user',
      createdAt: toIsoString(r.created_at),
    };
  }
  const db = ensureStoreFile();
  return db.users.find((u) => u.id === id) ?? null;
}

export async function dbFindUserByEmail(email: string): Promise<StoredUserRecord | null> {
  const normalized = email.toLowerCase();
  if (mysqlPool) {
    const [rows] = await mysqlPool.query<RowDataPacket[]>(
      'SELECT id, name, email, password_hash, role, created_at FROM users WHERE LOWER(email) = ? LIMIT 1',
      [normalized],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      name: String(r.name),
      email: String(r.email),
      passwordHash: String(r.password_hash),
      role: r.role === 'admin' ? 'admin' : 'user',
      createdAt: toIsoString(r.created_at),
    };
  }
  const db = ensureStoreFile();
  return db.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export async function dbCreateUser(user: StoredUserRecord): Promise<StoredUserRecord> {
  if (mysqlPool) {
    await mysqlPool.query(
      'INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [user.id, user.name, user.email, user.passwordHash, user.role],
    );
    return user;
  }
  const db = ensureStoreFile();
  db.users.push(user);
  writeStoreFile(db);
  return user;
}

// ---------------- PRODUCTS REPOSITORY ----------------

export async function dbListProducts(category?: string, query?: string): Promise<Product[]> {
  let products: Product[];

  if (mysqlPool) {
    const [prodRows] = await mysqlPool.query<RowDataPacket[]>(
      'SELECT * FROM products ORDER BY created_at DESC',
    );
    const [varRows] = await mysqlPool.query<RowDataPacket[]>(
      'SELECT product_id, variant_name FROM product_variants',
    );
    const [specRows] = await mysqlPool.query<RowDataPacket[]>(
      'SELECT product_id, spec_label FROM product_specs',
    );

    const varMap = new Map<string, string[]>();
    for (const v of varRows) {
      const pid = String(v.product_id);
      if (!varMap.has(pid)) varMap.set(pid, []);
      varMap.get(pid)!.push(String(v.variant_name));
    }

    const specMap = new Map<string, string[]>();
    for (const s of specRows) {
      const pid = String(s.product_id);
      if (!specMap.has(pid)) specMap.set(pid, []);
      specMap.get(pid)!.push(String(s.spec_label));
    }

    products = prodRows.map((p) => ({
      id: String(p.id),
      title: String(p.title),
      brand: String(p.brand),
      category: p.category as ProductCategory,
      priceLkr: Number(p.price_lkr),
      stock: Number(p.stock),
      rating: Number(p.rating),
      reviewCount: Number(p.review_count),
      imageUrl: p.image_url ? String(p.image_url) : '',
      badge: p.badge ? String(p.badge) : undefined,
      description: String(p.description),
      variants: varMap.get(String(p.id)) ?? ['Standard Edition'],
      specs: specMap.get(String(p.id)) ?? [],
      createdAt: toIsoString(p.created_at),
      updatedAt: toIsoString(p.updated_at),
    }));
  } else {
    products = ensureStoreFile().products;
  }

  let results = products;
  if (category && category !== 'All') {
    results = results.filter((p) => p.category === category);
  }
  if (query) {
    const q = query.toLowerCase();
    results = results.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }
  return results;
}

export async function dbGetProductById(id: string): Promise<Product | null> {
  const all = await dbListProducts();
  return all.find((p) => p.id === id) ?? null;
}

export async function dbCreateProduct(product: Product): Promise<Product> {
  if (mysqlPool) {
    const conn = await mysqlPool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `INSERT INTO products (id, title, brand, category, price_lkr, stock, rating, review_count, image_url, badge, description)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          product.id,
          product.title,
          product.brand,
          product.category,
          product.priceLkr,
          product.stock,
          product.rating,
          product.reviewCount,
          product.imageUrl || null,
          product.badge || null,
          product.description,
        ],
      );
      for (const variant of product.variants) {
        await conn.query(
          'INSERT IGNORE INTO product_variants (product_id, variant_name) VALUES (?, ?)',
          [product.id, variant],
        );
      }
      for (const spec of product.specs) {
        await conn.query('INSERT INTO product_specs (product_id, spec_label) VALUES (?, ?)', [
          product.id,
          spec,
        ]);
      }
      await conn.commit();
      return product;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  const db = ensureStoreFile();
  db.products.unshift(product);
  writeStoreFile(db);
  return product;
}

export async function dbUpdateProduct(
  productId: string,
  updater: (existing: Product) => Product,
): Promise<Product | null> {
  const existing = await dbGetProductById(productId);
  if (!existing) return null;

  const updated = updater(existing);

  if (mysqlPool) {
    await mysqlPool.query(
      `UPDATE products
       SET title = ?, brand = ?, category = ?, price_lkr = ?, stock = ?, image_url = ?, badge = ?, description = ?
       WHERE id = ?`,
      [
        updated.title,
        updated.brand,
        updated.category,
        updated.priceLkr,
        updated.stock,
        updated.imageUrl || null,
        updated.badge || null,
        updated.description,
        productId,
      ],
    );
    return updated;
  }

  const db = ensureStoreFile();
  const idx = db.products.findIndex((p) => p.id === productId);
  if (idx === -1) return null;
  db.products[idx] = updated;
  writeStoreFile(db);
  return updated;
}

export async function dbDeleteProduct(productId: string): Promise<boolean> {
  if (mysqlPool) {
    const [result] = await mysqlPool.query<mysql.ResultSetHeader>(
      'DELETE FROM products WHERE id = ?',
      [productId],
    );
    return result.affectedRows > 0;
  }

  const db = ensureStoreFile();
  const before = db.products.length;
  db.products = db.products.filter((p) => p.id !== productId);
  const deleted = db.products.length < before;
  if (deleted) {
    for (const sid of Object.keys(db.carts)) {
      db.carts[sid] = db.carts[sid].filter((item) => item.productId !== productId);
    }
    writeStoreFile(db);
  }
  return deleted;
}

// ---------------- CART REPOSITORY ----------------

async function getRawCartItems(sessionId: string): Promise<CartItem[]> {
  if (mysqlPool) {
    const [rows] = await mysqlPool.query<RowDataPacket[]>(
      'SELECT id, product_id, variant, quantity, added_at FROM cart_items WHERE session_id = ? ORDER BY added_at ASC',
      [sessionId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      productId: String(r.product_id),
      variant: String(r.variant),
      quantity: Number(r.quantity),
      addedAt: toIsoString(r.added_at),
    }));
  }
  const db = ensureStoreFile();
  return db.carts[sessionId] ?? [];
}

export async function dbGetCart(sessionId: string): Promise<CartSummary> {
  const [products, items] = await Promise.all([dbListProducts(), getRawCartItems(sessionId)]);
  return buildCartSummaryFromItems(products, items, sessionId);
}

export async function dbAddToCart(
  sessionId: string,
  productId: string,
  variant: string,
  quantity: number,
): Promise<{ summary?: CartSummary; error?: string }> {
  const product = await dbGetProductById(productId);
  if (!product) return { error: 'Product not found.' };
  if (product.stock < 1) return { error: 'This product is currently out of stock.' };

  const chosenVariant = variant || product.variants[0] || 'Standard';

  if (mysqlPool) {
    const [rows] = await mysqlPool.query<RowDataPacket[]>(
      'SELECT id, quantity FROM cart_items WHERE session_id = ? AND product_id = ? AND variant = ? LIMIT 1',
      [sessionId, productId, chosenVariant],
    );
    const existing = rows[0];
    const newQty = (existing ? Number(existing.quantity) : 0) + quantity;
    if (newQty > product.stock) {
      return { error: `Only ${product.stock} unit(s) available in stock.` };
    }
    if (existing) {
      await mysqlPool.query('UPDATE cart_items SET quantity = ? WHERE id = ?', [
        newQty,
        existing.id,
      ]);
    } else {
      await mysqlPool.query(
        'INSERT INTO cart_items (id, session_id, product_id, variant, quantity) VALUES (?, ?, ?, ?, ?)',
        [`ci-${crypto.randomBytes(4).toString('hex')}`, sessionId, productId, chosenVariant, quantity],
      );
    }
    return { summary: await dbGetCart(sessionId) };
  }

  const db = ensureStoreFile();
  const cart = db.carts[sessionId] ?? [];
  const existing = cart.find((c) => c.productId === productId && c.variant === chosenVariant);
  const newQty = (existing?.quantity ?? 0) + quantity;
  if (newQty > product.stock) {
    return { error: `Only ${product.stock} unit(s) available in stock.` };
  }
  if (existing) {
    existing.quantity = newQty;
  } else {
    cart.push({
      id: `ci-${crypto.randomBytes(4).toString('hex')}`,
      productId,
      variant: chosenVariant,
      quantity,
      addedAt: new Date().toISOString(),
    });
  }
  db.carts[sessionId] = cart;
  writeStoreFile(db);
  return { summary: buildCartSummaryFromItems(db.products, cart, sessionId) };
}

export async function dbUpdateCartItem(
  sessionId: string,
  itemId: string,
  quantity: number,
): Promise<{ summary?: CartSummary; error?: string }> {
  if (mysqlPool) {
    const [rows] = await mysqlPool.query<RowDataPacket[]>(
      'SELECT id, product_id FROM cart_items WHERE id = ? AND session_id = ? LIMIT 1',
      [itemId, sessionId],
    );
    const item = rows[0];
    if (!item) return { error: 'Cart item not found.' };

    if (quantity === 0) {
      await mysqlPool.query('DELETE FROM cart_items WHERE id = ? AND session_id = ?', [
        itemId,
        sessionId,
      ]);
    } else {
      const product = await dbGetProductById(String(item.product_id));
      if (product && quantity > product.stock) {
        return { error: `Only ${product.stock} unit(s) available in stock.` };
      }
      await mysqlPool.query('UPDATE cart_items SET quantity = ? WHERE id = ? AND session_id = ?', [
        quantity,
        itemId,
        sessionId,
      ]);
    }
    return { summary: await dbGetCart(sessionId) };
  }

  const db = ensureStoreFile();
  const cart = db.carts[sessionId] ?? [];
  const itemIdx = cart.findIndex((c) => c.id === itemId);
  if (itemIdx === -1) return { error: 'Cart item not found.' };

  if (quantity === 0) {
    cart.splice(itemIdx, 1);
  } else {
    const product = db.products.find((p) => p.id === cart[itemIdx].productId);
    if (product && quantity > product.stock) {
      return { error: `Only ${product.stock} unit(s) available in stock.` };
    }
    cart[itemIdx].quantity = quantity;
  }
  db.carts[sessionId] = cart;
  writeStoreFile(db);
  return { summary: buildCartSummaryFromItems(db.products, cart, sessionId) };
}

export async function dbRemoveCartItem(sessionId: string, itemId: string): Promise<CartSummary> {
  if (mysqlPool) {
    await mysqlPool.query('DELETE FROM cart_items WHERE id = ? AND session_id = ?', [
      itemId,
      sessionId,
    ]);
    return dbGetCart(sessionId);
  }
  const db = ensureStoreFile();
  db.carts[sessionId] = (db.carts[sessionId] ?? []).filter((c) => c.id !== itemId);
  writeStoreFile(db);
  return buildCartSummaryFromItems(db.products, db.carts[sessionId], sessionId);
}

export async function dbClearCart(sessionId: string): Promise<CartSummary> {
  if (mysqlPool) {
    await mysqlPool.query('DELETE FROM cart_items WHERE session_id = ?', [sessionId]);
    return dbGetCart(sessionId);
  }
  const db = ensureStoreFile();
  db.carts[sessionId] = [];
  writeStoreFile(db);
  return buildCartSummaryFromItems(db.products, [], sessionId);
}

// ---------------- ORDERS & PAYMENT REPOSITORY ----------------

export async function dbListOrders(): Promise<Order[]> {
  if (mysqlPool) {
    const [orderRows] = await mysqlPool.query<RowDataPacket[]>(
      'SELECT * FROM orders ORDER BY created_at DESC',
    );
    const [itemRows] = await mysqlPool.query<RowDataPacket[]>(
      'SELECT * FROM order_items ORDER BY id ASC',
    );

    const itemMap = new Map<string, OrderItemSnapshot[]>();
    for (const r of itemRows) {
      const oid = String(r.order_id);
      if (!itemMap.has(oid)) itemMap.set(oid, []);
      itemMap.get(oid)!.push({
        productId: r.product_id ? String(r.product_id) : '',
        title: String(r.title),
        variant: String(r.variant),
        unitPriceLkr: Number(r.unit_price_lkr),
        quantity: Number(r.quantity),
        lineTotalLkr: Number(r.line_total_lkr),
        imageUrl: r.image_url ? String(r.image_url) : '',
      });
    }

    return orderRows.map((o) => ({
      id: String(o.id),
      userId: o.user_id ? String(o.user_id) : 'seed-user-1',
      sessionId: String(o.session_id),
      items: itemMap.get(String(o.id)) ?? [],
      subtotalLkr: Number(o.subtotal_lkr),
      deliveryFeeLkr: Number(o.delivery_fee_lkr),
      totalLkr: Number(o.total_lkr),
      currency: 'LKR',
      customer: {
        firstName: String(o.customer_first_name),
        lastName: String(o.customer_last_name),
        email: String(o.customer_email),
        phone: String(o.customer_phone),
        address: String(o.customer_address),
        city: String(o.customer_city),
      },
      paymentMethod: o.payment_method === 'COD' ? 'COD' : 'PAYHERE',
      paymentStatus: o.payment_status as PaymentStatus,
      orderStatus: o.order_status as OrderStatus,
      payherePaymentId: o.payhere_payment_id ? String(o.payhere_payment_id) : undefined,
      payhereStatusMessage: o.payhere_status_message ? String(o.payhere_status_message) : undefined,
      createdAt: toIsoString(o.created_at),
      updatedAt: toIsoString(o.updated_at),
    }));
  }

  const db = ensureStoreFile();
  return [...db.orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function dbGetOrderById(orderId: string): Promise<Order | null> {
  const orders = await dbListOrders();
  return orders.find((o) => o.id === orderId) ?? null;
}

export async function dbCreateOrderFromCart(params: {
  userId: string;
  sessionId: string;
  customer: CustomerDetails;
  paymentMethod: PaymentGatewayMethod;
}): Promise<{ order?: Order; error?: string }> {
  const { userId, sessionId, customer, paymentMethod } = params;

  if (mysqlPool) {
    const cartSummary = await dbGetCart(sessionId);
    if (cartSummary.items.length === 0) {
      return { error: 'Your shopping bag is empty.' };
    }

    const conn = await mysqlPool.getConnection();
    try {
      await conn.beginTransaction();

      const snapshots: OrderItemSnapshot[] = [];
      for (const item of cartSummary.items) {
        const [pRows] = await conn.query<RowDataPacket[]>(
          'SELECT id, title, price_lkr, stock, image_url FROM products WHERE id = ? FOR UPDATE',
          [item.productId],
        );
        const prod = pRows[0];
        if (!prod || Number(prod.stock) < item.quantity) {
          await conn.rollback();
          return { error: `Insufficient stock for ${item.product.title}.` };
        }
        const unitPrice = Number(prod.price_lkr);
        snapshots.push({
          productId: String(prod.id),
          title: String(prod.title),
          variant: item.variant,
          unitPriceLkr: unitPrice,
          quantity: item.quantity,
          lineTotalLkr: unitPrice * item.quantity,
          imageUrl: prod.image_url ? String(prod.image_url) : '',
        });
      }

      for (const snap of snapshots) {
        await conn.query('UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?', [
          snap.quantity,
          snap.productId,
        ]);
      }

      const now = new Date().toISOString();
      const orderNumber = Math.floor(1050 + Math.random() * 8900);
      const orderId = `NVQ-${orderNumber}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const paymentStatus: PaymentStatus = paymentMethod === 'COD' ? 'COD_DUE' : 'PENDING';
      const orderStatus: OrderStatus = paymentMethod === 'COD' ? 'Confirmed' : 'Awaiting Payment';
      const statusMsg =
        paymentMethod === 'COD'
          ? 'Cash on Delivery confirmed'
          : 'Awaiting PayHere Sandbox authorization';

      await conn.query(
        `INSERT INTO orders
         (id, user_id, session_id, subtotal_lkr, delivery_fee_lkr, total_lkr, currency,
          customer_first_name, customer_last_name, customer_email, customer_phone, customer_address, customer_city,
          payment_method, payment_status, order_status, payhere_status_message)
         VALUES (?, ?, ?, ?, ?, ?, 'LKR', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          userId,
          sessionId,
          cartSummary.subtotalLkr,
          cartSummary.deliveryFeeLkr,
          cartSummary.totalLkr,
          customer.firstName,
          customer.lastName,
          customer.email,
          customer.phone,
          customer.address,
          customer.city,
          paymentMethod,
          paymentStatus,
          orderStatus,
          statusMsg,
        ],
      );

      for (const snap of snapshots) {
        await conn.query(
          `INSERT INTO order_items (order_id, product_id, title, variant, unit_price_lkr, quantity, line_total_lkr, image_url)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            snap.productId,
            snap.title,
            snap.variant,
            snap.unitPriceLkr,
            snap.quantity,
            snap.lineTotalLkr,
            snap.imageUrl || null,
          ],
        );
      }

      await conn.query('DELETE FROM cart_items WHERE session_id = ?', [sessionId]);
      await conn.commit();

      const created: Order = {
        id: orderId,
        userId,
        sessionId,
        items: snapshots,
        subtotalLkr: cartSummary.subtotalLkr,
        deliveryFeeLkr: cartSummary.deliveryFeeLkr,
        totalLkr: cartSummary.totalLkr,
        currency: 'LKR',
        customer,
        paymentMethod,
        paymentStatus,
        orderStatus,
        payhereStatusMessage: statusMsg,
        createdAt: now,
        updatedAt: now,
      };
      return { order: created };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  const db = ensureStoreFile();
  const cartSummary = buildCartSummaryFromItems(db.products, db.carts[sessionId] ?? [], sessionId);
  if (cartSummary.items.length === 0) {
    return { error: 'Your shopping bag is empty.' };
  }

  const snapshots: OrderItemSnapshot[] = [];
  for (const item of cartSummary.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (!product || product.stock < item.quantity) {
      return { error: `Insufficient stock for ${item.product.title}.` };
    }
    snapshots.push({
      productId: product.id,
      title: product.title,
      variant: item.variant,
      unitPriceLkr: product.priceLkr,
      quantity: item.quantity,
      lineTotalLkr: product.priceLkr * item.quantity,
      imageUrl: product.imageUrl,
    });
  }

  for (const snap of snapshots) {
    const product = db.products.find((p) => p.id === snap.productId);
    if (product) {
      product.stock = Math.max(0, product.stock - snap.quantity);
      product.updatedAt = new Date().toISOString();
    }
  }

  const now = new Date().toISOString();
  const orderNumber = Math.floor(1050 + Math.random() * 8900);
  const orderId = `NVQ-${orderNumber}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const createdOrder: Order = {
    id: orderId,
    userId,
    sessionId,
    items: snapshots,
    subtotalLkr: cartSummary.subtotalLkr,
    deliveryFeeLkr: cartSummary.deliveryFeeLkr,
    totalLkr: cartSummary.totalLkr,
    currency: 'LKR',
    customer,
    paymentMethod,
    paymentStatus: paymentMethod === 'COD' ? 'COD_DUE' : 'PENDING',
    orderStatus: paymentMethod === 'COD' ? 'Confirmed' : 'Awaiting Payment',
    payhereStatusMessage:
      paymentMethod === 'COD'
        ? 'Cash on Delivery confirmed'
        : 'Awaiting PayHere Sandbox authorization',
    createdAt: now,
    updatedAt: now,
  };

  db.orders.unshift(createdOrder);
  db.carts[sessionId] = [];
  writeStoreFile(db);
  return { order: createdOrder };
}

export async function dbUpdateOrder(
  orderId: string,
  updater: (existing: Order) => Order,
): Promise<Order | null> {
  const existing = await dbGetOrderById(orderId);
  if (!existing) return null;

  const updated = updater(existing);

  if (mysqlPool) {
    await mysqlPool.query(
      `UPDATE orders
       SET payment_status = ?, order_status = ?, payhere_payment_id = ?, payhere_status_message = ?
       WHERE id = ?`,
      [
        updated.paymentStatus,
        updated.orderStatus,
        updated.payherePaymentId || null,
        updated.payhereStatusMessage || null,
        orderId,
      ],
    );
    return updated;
  }

  const db = ensureStoreFile();
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return null;
  db.orders[idx] = updated;
  writeStoreFile(db);
  return updated;
}

export async function dbDeleteOrder(orderId: string): Promise<boolean> {
  if (mysqlPool) {
    const [result] = await mysqlPool.query<mysql.ResultSetHeader>(
      'DELETE FROM orders WHERE id = ?',
      [orderId],
    );
    return result.affectedRows > 0;
  }
  const db = ensureStoreFile();
  const before = db.orders.length;
  db.orders = db.orders.filter((o) => o.id !== orderId);
  const deleted = db.orders.length < before;
  if (deleted) writeStoreFile(db);
  return deleted;
}

export async function dbRecordPaymentTransaction(params: {
  orderId: string;
  gateway: 'PAYHERE_SANDBOX' | 'PAYHERE_LIVE' | 'COD';
  payherePaymentId?: string;
  amountLkr: number;
  currency: string;
  statusCode: string;
  md5sigVerified: boolean;
  statusMessage: string;
}): Promise<void> {
  if (!mysqlPool) return;
  await mysqlPool.query(
    `INSERT INTO payment_transactions
     (order_id, gateway, payhere_payment_id, amount_lkr, currency, status_code, md5sig_verified, status_message)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      params.orderId,
      params.gateway,
      params.payherePaymentId || null,
      params.amountLkr,
      params.currency,
      params.statusCode,
      params.md5sigVerified ? 1 : 0,
      params.statusMessage.slice(0, 255),
    ],
  );
}
