import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import JSZip from 'jszip';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  dbAddToCart,
  dbClearCart,
  dbCreateOrderFromCart,
  dbCreateProduct,
  dbCreateUser,
  dbDeleteOrder,
  dbDeleteProduct,
  dbFindUserByEmail,
  dbFindUserById,
  dbGetAuthStatus,
  dbGetCart,
  dbGetOrderById,
  dbGetProductById,
  dbListOrders,
  dbListProducts,
  dbRecordPaymentTransaction,
  dbRemoveCartItem,
  dbUpdateCartItem,
  dbUpdateOrder,
  dbUpdateProduct,
  getDatabaseStatus,
  initDatabase,
} from './server/store.ts';
import type {
  AuthUser,
  CustomerDetails,
  OrderStatus,
  PaymentGatewayMethod,
  PaymentStatus,
  Product,
  ProductCategory,
  StoredUserRecord,
  UserRole,
} from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

const VALID_CATEGORIES: ProductCategory[] = [
  'Audio',
  'Desk & Tech',
  'Wearables',
  'Carry',
  'Lifestyle',
];

interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
}

function md5Upper(value: string): string {
  return crypto.createHash('md5').update(value, 'utf8').digest('hex').toUpperCase();
}

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return safeTimingEqual(derived, keyHex);
}

function signAuthToken(user: AuthUser): string {
  const payload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

async function verifyAuthToken(token: string): Promise<AuthUser | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!safeTimingEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub: string;
      email: string;
      name: string;
      role: UserRole;
      exp: number;
    };
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) return null;
    const record = await dbFindUserById(parsed.sub);
    if (!record) return null;
    return toPublicUser(record);
  } catch {
    return null;
  }
}

function toPublicUser(u: StoredUserRecord): AuthUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    createdAt: u.createdAt,
  };
}

async function extractBearerUser(req: Request): Promise<AuthUser | null> {
  const header = req.header('authorization') || '';
  if (!header.toLowerCase().startsWith('bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  return verifyAuthToken(token);
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = await extractBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please log in.' });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    next(err);
  }
}

async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = await extractBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Admin login required for system activities.' });
      return;
    }
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Admin access required.' });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    next(err);
  }
}

function getPayHereConfig() {
  const merchantId = (process.env.PAYHERE_MERCHANT_ID || '').trim().replace(/^["']|["']$/g, '');
  const merchantSecret = (process.env.PAYHERE_MERCHANT_SECRET || '')
    .trim()
    .replace(/^["']|["']$/g, '');
  const mode: 'sandbox' | 'live' =
    (process.env.PAYHERE_MODE || 'sandbox').toLowerCase() === 'live' ? 'live' : 'sandbox';
  const checkoutEndpoint =
    mode === 'live'
      ? 'https://www.payhere.lk/pay/checkout'
      : 'https://sandbox.payhere.lk/pay/checkout';

  return {
    merchantId,
    merchantSecret,
    configured: Boolean(merchantId && merchantSecret),
    mode,
    checkoutEndpoint,
  };
}

function getBaseUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : req.protocol;
  const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function sanitizeText(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function sanitizeProductImagePath(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (/^\/uploads\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^\/src\/assets\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

function detectImageExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function getSessionId(req: Request): string {
  const fromHeader = req.header('x-session-id');
  const fromQuery = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
  const candidate = (fromHeader || fromQuery || 'default-mobile-session').trim();
  return candidate.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'default-mobile-session';
}

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  return (
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
    /^https?:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/i.test(origin) ||
    /^https:\/\/[a-z0-9.-]+\.run\.app$/i.test(origin) ||
    /^exp:\/\//i.test(origin)
  );
}

const asyncRoute =
  (fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>) =>
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

async function startServer() {
  await initDatabase();

  const app = express();
  app.set('trust proxy', 1);

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && isAllowedOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-session-id');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'noviq-mcommerce-rest-api',
      database: getDatabaseStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  // ---------------- AUTHENTICATION & REGISTRATION ----------------
  app.get(
    '/api/auth/status',
    asyncRoute(async (_req, res) => {
      const { hasAdmin } = await dbGetAuthStatus();
      const inviteCodeRequired = Boolean((process.env.ADMIN_INVITE_CODE || '').trim());
      res.json({
        hasAdmin,
        inviteCodeRequired,
      });
    }),
  );

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  app.post(
    '/api/auth/register',
    asyncRoute(async (req, res) => {
      const name = sanitizeText(req.body?.name, 80);
      const email = sanitizeText(req.body?.email, 120).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const requestedRole: UserRole = req.body?.role === 'admin' ? 'admin' : 'user';
      const adminCode = typeof req.body?.adminCode === 'string' ? req.body.adminCode.trim() : '';

      if (!name || name.length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
        return;
      }

      const existing = await dbFindUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      if (requestedRole === 'admin') {
        const { hasAdmin } = await dbGetAuthStatus();
        const configuredInvite = (process.env.ADMIN_INVITE_CODE || '').trim();
        const callerIsAdmin = (await extractBearerUser(req))?.role === 'admin';

        if (configuredInvite) {
          if (!safeTimingEqual(adminCode, configuredInvite) && !callerIsAdmin) {
            res.status(403).json({
              error: 'Valid Admin Invite Code is required to register an Admin account.',
            });
            return;
          }
        } else if (hasAdmin && !callerIsAdmin) {
          res.status(403).json({
            error:
              'Primary Admin account is already claimed. Sign in as Admin or configure ADMIN_INVITE_CODE in .env.',
          });
          return;
        }
      }

      const record: StoredUserRecord = {
        id: `usr-${crypto.randomBytes(4).toString('hex')}`,
        name,
        email,
        role: requestedRole,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      await dbCreateUser(record);
      const createdUser = toPublicUser(record);
      const token = signAuthToken(createdUser);
      res.status(201).json({ token, user: createdUser });
    }),
  );

  app.post(
    '/api/auth/login',
    asyncRoute(async (req, res) => {
      const email = sanitizeText(req.body?.email, 120).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const expectedRole =
        req.body?.role === 'admin' || req.body?.role === 'user' ? req.body.role : null;

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const record = await dbFindUserByEmail(email);
      if (!record || !verifyPassword(password, record.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      if (expectedRole && record.role !== expectedRole) {
        res.status(403).json({
          error:
            expectedRole === 'admin'
              ? 'This account is a Customer account, not an Admin account.'
              : 'Please use the Admin Login tab for Admin accounts.',
        });
        return;
      }

      const user = toPublicUser(record);
      const token = signAuthToken(user);
      res.json({ token, user });
    }),
  );

  // ---------------- PRODUCT IMAGE FILE UPLOAD (ADMIN ONLY, NO URL) ----------------
  app.post('/api/uploads/product-image', requireAdmin, (req, res) => {
    const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64.trim() : '';
    if (!dataBase64) {
      res.status(400).json({ error: 'Image file data is required.' });
      return;
    }

    const stripped = dataBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    let buffer: Buffer;
    try {
      buffer = Buffer.from(stripped, 'base64');
    } catch {
      res.status(400).json({ error: 'Invalid image encoding.' });
      return;
    }

    if (buffer.length === 0 || buffer.length > 2.5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be smaller than 2.5 MB.' });
      return;
    }

    const ext = detectImageExtension(buffer);
    if (!ext) {
      res.status(400).json({ error: 'Unsupported file. Please upload a PNG, JPG, or WEBP image.' });
      return;
    }

    const filename = `prod-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ imageUrl: `/uploads/${filename}` });
  });

  // ---------------- PRODUCTS CRUD ----------------
  app.get(
    '/api/products',
    asyncRoute(async (req, res) => {
      const category = sanitizeText(req.query.category, 40);
      const query = sanitizeText(req.query.q, 80).toLowerCase();
      const results = await dbListProducts(category, query);
      res.json({ products: results });
    }),
  );

  app.get(
    '/api/products/:id',
    asyncRoute(async (req, res) => {
      const product = await dbGetProductById(req.params.id);
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      res.json({ product });
    }),
  );

  app.post(
    '/api/products',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const title = sanitizeText(req.body?.title, 120);
      const brand = sanitizeText(req.body?.brand, 60) || 'Noviq Studio';
      const category = sanitizeText(req.body?.category, 40) as ProductCategory;
      const priceLkr = Number(req.body?.priceLkr);
      const stock = Number(req.body?.stock ?? 10);
      const description = sanitizeText(req.body?.description, 600);
      const badge = sanitizeText(req.body?.badge, 24) || undefined;
      const imageUrl = sanitizeProductImagePath(req.body?.imageUrl);
      const variantsRaw = Array.isArray(req.body?.variants)
        ? req.body.variants
        : ['Standard Edition'];
      const variants = variantsRaw
        .map((v: unknown) => sanitizeText(v, 50))
        .filter(Boolean)
        .slice(0, 6);
      const specsRaw = Array.isArray(req.body?.specs) ? req.body.specs : [];
      const specs = specsRaw
        .map((s: unknown) => sanitizeText(s, 80))
        .filter(Boolean)
        .slice(0, 6);

      if (!title || title.length < 2) {
        res.status(400).json({ error: 'Product title must be at least 2 characters.' });
        return;
      }
      if (!VALID_CATEGORIES.includes(category)) {
        res.status(400).json({ error: 'Invalid product category.' });
        return;
      }
      if (!Number.isFinite(priceLkr) || priceLkr <= 0 || priceLkr > 10000000) {
        res.status(400).json({ error: 'Price (LKR) must be a positive number.' });
        return;
      }
      if (!Number.isInteger(stock) || stock < 0 || stock > 10000) {
        res.status(400).json({ error: 'Stock must be a whole number >= 0.' });
        return;
      }

      const now = new Date().toISOString();
      const created: Product = {
        id: `prod-${crypto.randomBytes(3).toString('hex')}`,
        title,
        brand,
        category,
        priceLkr: Math.round(priceLkr),
        stock,
        rating: 4.8,
        reviewCount: 1,
        imageUrl,
        badge,
        description:
          description || 'Minimalist precision-engineered hardware crafted for daily mobile workflows.',
        specs: specs.length > 0 ? specs : ['1-Year Local Warranty', 'Express Delivery Eligible'],
        variants: variants.length > 0 ? variants : ['Standard Edition'],
        createdAt: now,
        updatedAt: now,
      };

      await dbCreateProduct(created);
      res.status(201).json({ product: created });
    }),
  );

  app.put(
    '/api/products/:id',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const productId = req.params.id;
      const existing = await dbGetProductById(productId);
      if (!existing) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      const title =
        req.body?.title !== undefined ? sanitizeText(req.body.title, 120) : existing.title;
      const brand =
        req.body?.brand !== undefined ? sanitizeText(req.body.brand, 60) : existing.brand;
      const category =
        req.body?.category !== undefined
          ? (sanitizeText(req.body.category, 40) as ProductCategory)
          : existing.category;
      const priceLkr =
        req.body?.priceLkr !== undefined ? Number(req.body.priceLkr) : existing.priceLkr;
      const stock = req.body?.stock !== undefined ? Number(req.body.stock) : existing.stock;
      const description =
        req.body?.description !== undefined
          ? sanitizeText(req.body.description, 600)
          : existing.description;
      const badge =
        req.body?.badge !== undefined ? sanitizeText(req.body.badge, 24) || undefined : existing.badge;
      const imageUrl =
        req.body?.imageUrl !== undefined
          ? sanitizeProductImagePath(req.body.imageUrl) || existing.imageUrl
          : existing.imageUrl;

      if (!title || title.length < 2) {
        res.status(400).json({ error: 'Product title must be at least 2 characters.' });
        return;
      }
      if (!VALID_CATEGORIES.includes(category)) {
        res.status(400).json({ error: 'Invalid product category.' });
        return;
      }
      if (!Number.isFinite(priceLkr) || priceLkr <= 0 || priceLkr > 10000000) {
        res.status(400).json({ error: 'Price (LKR) must be a positive number.' });
        return;
      }
      if (!Number.isInteger(stock) || stock < 0 || stock > 10000) {
        res.status(400).json({ error: 'Stock must be a whole number >= 0.' });
        return;
      }

      const updated = await dbUpdateProduct(productId, (cur) => ({
        ...cur,
        title,
        brand: brand || cur.brand,
        category,
        priceLkr: Math.round(priceLkr),
        stock,
        description: description || cur.description,
        badge,
        imageUrl,
        updatedAt: new Date().toISOString(),
      }));

      res.json({ product: updated });
    }),
  );

  app.delete(
    '/api/products/:id',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const deleted = await dbDeleteProduct(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      res.json({ deleted: true, id: req.params.id });
    }),
  );

  // ---------------- CART CRUD ----------------
  app.get(
    '/api/cart',
    asyncRoute(async (req, res) => {
      const summary = await dbGetCart(getSessionId(req));
      res.json(summary);
    }),
  );

  app.post(
    '/api/cart',
    asyncRoute(async (req, res) => {
      const sessionId = getSessionId(req);
      const productId = sanitizeText(req.body?.productId, 64);
      const variant = sanitizeText(req.body?.variant, 64);
      const quantity = Number(req.body?.quantity ?? 1);

      if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        res.status(400).json({ error: 'Valid productId and integer quantity (1-50) are required.' });
        return;
      }

      const result = await dbAddToCart(sessionId, productId, variant, quantity);
      if (result.error || !result.summary) {
        res.status(400).json({ error: result.error || 'Unable to update cart.' });
        return;
      }
      res.status(201).json(result.summary);
    }),
  );

  app.put(
    '/api/cart/:itemId',
    asyncRoute(async (req, res) => {
      const sessionId = getSessionId(req);
      const quantity = Number(req.body?.quantity);

      if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50) {
        res.status(400).json({ error: 'Quantity must be an integer between 0 and 50.' });
        return;
      }

      const result = await dbUpdateCartItem(sessionId, req.params.itemId, quantity);
      if (result.error || !result.summary) {
        res.status(400).json({ error: result.error || 'Unable to update cart item.' });
        return;
      }
      res.json(result.summary);
    }),
  );

  app.delete(
    '/api/cart/:itemId',
    asyncRoute(async (req, res) => {
      const summary = await dbRemoveCartItem(getSessionId(req), req.params.itemId);
      res.json(summary);
    }),
  );

  app.delete(
    '/api/cart',
    asyncRoute(async (req, res) => {
      const summary = await dbClearCart(getSessionId(req));
      res.json(summary);
    }),
  );

  // ---------------- ORDERS CRUD ----------------
  app.get(
    '/api/orders',
    requireAdmin,
    asyncRoute(async (_req, res) => {
      const orders = await dbListOrders();
      res.json({ orders });
    }),
  );

  app.get(
    '/api/orders/:id',
    requireAuth,
    asyncRoute(async (req, res) => {
      const order = await dbGetOrderById(req.params.id);
      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }
      if (req.authUser!.role !== 'admin' && order.userId !== req.authUser!.id) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      res.json({ order });
    }),
  );

  app.post(
    '/api/orders',
    requireAuth,
    asyncRoute(async (req, res) => {
      const sessionId = getSessionId(req);
      const paymentMethod: PaymentGatewayMethod =
        req.body?.paymentMethod === 'COD' ? 'COD' : 'PAYHERE';

      const rawCustomer = req.body?.customer || {};
      const customer: CustomerDetails = {
        firstName: sanitizeText(rawCustomer.firstName, 60),
        lastName: sanitizeText(rawCustomer.lastName, 60),
        email: sanitizeText(rawCustomer.email, 120),
        phone: sanitizeText(rawCustomer.phone, 30),
        address: sanitizeText(rawCustomer.address, 200),
        city: sanitizeText(rawCustomer.city, 60),
      };

      if (
        !customer.firstName ||
        !customer.lastName ||
        !customer.email ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email) ||
        !customer.phone ||
        !customer.address ||
        !customer.city
      ) {
        res.status(400).json({
          error: 'Please complete all customer delivery fields with a valid email address.',
        });
        return;
      }

      if (req.body?.cardNumber || req.body?.cvv || req.body?.cardExpiry) {
        res.status(400).json({
          error: 'Card details must never be sent to the application server; use PayHere Checkout.',
        });
        return;
      }

      const result = await dbCreateOrderFromCart({
        userId: req.authUser!.id,
        sessionId,
        customer,
        paymentMethod,
      });

      if (result.error || !result.order) {
        res.status(400).json({ error: result.error || 'Failed to create order.' });
        return;
      }
      res.status(201).json({ order: result.order });
    }),
  );

  app.patch(
    '/api/orders/:id',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const orderId = req.params.id;
      const nextStatus = sanitizeText(req.body?.orderStatus, 32) as OrderStatus;
      const allowedStatuses: OrderStatus[] = [
        'Awaiting Payment',
        'Confirmed',
        'Processing',
        'Shipped',
        'Delivered',
        'Cancelled',
      ];

      if (!allowedStatuses.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }

      const updated = await dbUpdateOrder(orderId, (order) => ({
        ...order,
        orderStatus: nextStatus,
        paymentStatus:
          nextStatus === 'Cancelled' && order.paymentStatus === 'PENDING'
            ? 'CANCELLED'
            : order.paymentStatus,
        updatedAt: new Date().toISOString(),
      }));

      if (!updated) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }
      res.json({ order: updated });
    }),
  );

  app.delete(
    '/api/orders/:id',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const deleted = await dbDeleteOrder(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }
      res.json({ deleted: true, id: req.params.id });
    }),
  );

  // ---------------- PAYHERE SANDBOX PAYMENT GATEWAY ----------------
  app.get('/api/payhere/status', (_req, res) => {
    const cfg = getPayHereConfig();
    const preview =
      cfg.merchantId.length > 4
        ? `${cfg.merchantId.slice(0, 3)}***${cfg.merchantId.slice(-2)}`
        : cfg.merchantId
          ? '***'
          : null;

    res.json({
      configured: cfg.configured,
      mode: cfg.mode,
      merchantIdPreview: preview,
      checkoutEndpoint: cfg.checkoutEndpoint,
    });
  });

  app.post(
    '/api/payhere/checkout-session',
    requireAuth,
    asyncRoute(async (req, res) => {
      const cfg = getPayHereConfig();
      if (!cfg.configured) {
        res.status(400).json({
          error:
            'PayHere Merchant ID and Secret are not configured in server environment variables (.env).',
          code: 'PAYHERE_NOT_CONFIGURED',
        });
        return;
      }

      const orderId = sanitizeText(req.body?.orderId, 64);
      if (!orderId) {
        res.status(400).json({ error: 'orderId is required.' });
        return;
      }

      const order = await dbGetOrderById(orderId);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (req.authUser!.role !== 'admin' && order.userId !== req.authUser!.id) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      if (order.paymentStatus === 'PAID') {
        res.status(400).json({ error: 'Order is already paid.' });
        return;
      }

      const amountFormatted = order.totalLkr.toFixed(2);
      const hashedSecret = md5Upper(cfg.merchantSecret);
      const hash = md5Upper(
        `${cfg.merchantId}${order.id}${amountFormatted}${order.currency}${hashedSecret}`,
      );

      const baseUrl = getBaseUrl(req);
      const itemSummary = order.items
        .map((i) => `${i.title} x${i.quantity}`)
        .join(', ')
        .slice(0, 120);

      res.json({
        actionUrl: cfg.checkoutEndpoint,
        mode: cfg.mode,
        fields: {
          merchant_id: cfg.merchantId,
          return_url: `${baseUrl}/payhere/return?order_id=${encodeURIComponent(order.id)}`,
          cancel_url: `${baseUrl}/payhere/cancel?order_id=${encodeURIComponent(order.id)}`,
          notify_url: `${baseUrl}/api/payhere/notify`,
          order_id: order.id,
          items: itemSummary || `Noviq Order ${order.id}`,
          currency: order.currency,
          amount: amountFormatted,
          first_name: order.customer.firstName,
          last_name: order.customer.lastName,
          email: order.customer.email,
          phone: order.customer.phone,
          address: order.customer.address,
          city: order.customer.city,
          country: 'Sri Lanka',
          hash,
        },
      });
    }),
  );

  app.post(
    '/api/payhere/notify',
    asyncRoute(async (req, res) => {
      const cfg = getPayHereConfig();
      if (!cfg.configured) {
        res.status(503).send('PayHere not configured');
        return;
      }

      const merchantId = sanitizeText(req.body?.merchant_id, 64);
      const orderId = sanitizeText(req.body?.order_id, 64);
      const payhereAmount = sanitizeText(req.body?.payhere_amount, 32);
      const payhereCurrency = sanitizeText(req.body?.payhere_currency, 10);
      const statusCode = sanitizeText(req.body?.status_code, 8);
      const md5sig = sanitizeText(req.body?.md5sig, 64).toUpperCase();
      const paymentId = sanitizeText(req.body?.payment_id, 64);
      const statusMessage = sanitizeText(req.body?.status_message, 140);

      if (!merchantId || !orderId || !payhereAmount || !payhereCurrency || !statusCode || !md5sig) {
        res.status(400).send('Invalid IPN payload');
        return;
      }

      const localMd5Sig = md5Upper(
        `${merchantId}${orderId}${payhereAmount}${payhereCurrency}${statusCode}${md5Upper(
          cfg.merchantSecret,
        )}`,
      );

      if (!safeTimingEqual(localMd5Sig, md5sig) || merchantId !== cfg.merchantId) {
        res.status(403).send('Signature verification failed');
        return;
      }

      const existing = await dbGetOrderById(orderId);
      if (!existing) {
        res.status(404).send('Order not found');
        return;
      }

      const expectedAmount = existing.totalLkr.toFixed(2);
      if (payhereAmount !== expectedAmount || payhereCurrency !== existing.currency) {
        await dbUpdateOrder(orderId, (o) => ({
          ...o,
          paymentStatus: 'FAILED',
          payhereStatusMessage: 'Amount or currency mismatch during IPN verification',
          updatedAt: new Date().toISOString(),
        }));
        res.status(200).send('OK');
        return;
      }

      let paymentStatus: PaymentStatus = 'PENDING';
      let orderStatus: OrderStatus = existing.orderStatus;

      if (statusCode === '2') {
        paymentStatus = 'PAID';
        orderStatus = 'Confirmed';
      } else if (statusCode === '0') {
        paymentStatus = 'PENDING';
        orderStatus = 'Awaiting Payment';
      } else if (statusCode === '-1') {
        paymentStatus = 'CANCELLED';
        orderStatus = 'Cancelled';
      } else if (statusCode === '-2') {
        paymentStatus = 'FAILED';
        orderStatus = 'Awaiting Payment';
      } else if (statusCode === '-3') {
        paymentStatus = 'CHARGEDBACK';
        orderStatus = 'Cancelled';
      }

      await dbUpdateOrder(orderId, (o) => ({
        ...o,
        paymentStatus,
        orderStatus,
        payherePaymentId: paymentId || o.payherePaymentId,
        payhereStatusMessage: statusMessage || `PayHere status code ${statusCode}`,
        sandboxSimulated: false,
        updatedAt: new Date().toISOString(),
      }));

      await dbRecordPaymentTransaction({
        orderId,
        gateway: cfg.mode === 'live' ? 'PAYHERE_LIVE' : 'PAYHERE_SANDBOX',
        payherePaymentId: paymentId,
        amountLkr: Number(payhereAmount),
        currency: payhereCurrency,
        statusCode,
        md5sigVerified: true,
        statusMessage: statusMessage || `PayHere status code ${statusCode}`,
      });

      res.status(200).send('OK');
    }),
  );

  app.post(
    '/api/payhere/sandbox-simulate',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const cfg = getPayHereConfig();
      if (cfg.mode !== 'sandbox') {
        res.status(403).json({ error: 'Sandbox simulation is disabled in live mode.' });
        return;
      }

      const orderId = sanitizeText(req.body?.orderId, 64);
      const outcome = sanitizeText(req.body?.outcome, 16) as 'PAID' | 'PENDING' | 'FAILED';

      if (!orderId || !['PAID', 'PENDING', 'FAILED'].includes(outcome)) {
        res
          .status(400)
          .json({ error: 'Valid orderId and outcome (PAID | PENDING | FAILED) required.' });
        return;
      }

      const simRef =
        outcome === 'PAID' ? `PH-SBX-${crypto.randomBytes(3).toString('hex').toUpperCase()}` : undefined;
      const simMsg =
        outcome === 'PAID'
          ? 'Authorized in PayHere Sandbox Test Mode'
          : outcome === 'PENDING'
            ? 'Pending verification in PayHere Sandbox'
            : 'Declined in PayHere Sandbox Test Mode';

      const updated = await dbUpdateOrder(orderId, (order) => ({
        ...order,
        paymentStatus: outcome,
        orderStatus: outcome === 'PAID' ? 'Confirmed' : 'Awaiting Payment',
        payherePaymentId: simRef || order.payherePaymentId,
        payhereStatusMessage: simMsg,
        sandboxSimulated: true,
        updatedAt: new Date().toISOString(),
      }));

      if (!updated) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      await dbRecordPaymentTransaction({
        orderId,
        gateway: 'PAYHERE_SANDBOX',
        payherePaymentId: updated.payherePaymentId,
        amountLkr: updated.totalLkr,
        currency: updated.currency,
        statusCode: outcome === 'PAID' ? '2' : outcome === 'PENDING' ? '0' : '-2',
        md5sigVerified: false,
        statusMessage: simMsg,
      });

      res.json({ order: updated });
    }),
  );

  app.get('/payhere/return', (req, res) => {
    const orderId = sanitizeText(req.query.order_id, 64);
    res.redirect(`/?orderId=${encodeURIComponent(orderId)}&payhere=return`);
  });

  app.get('/payhere/cancel', (req, res) => {
    const orderId = sanitizeText(req.query.order_id, 64);
    res.redirect(`/?orderId=${encodeURIComponent(orderId)}&payhere=cancel`);
  });

  // ---------------- ADMIN-ONLY DOWNLOADABLE DOCS, MYSQL SCRIPT & PROJECT ZIP ----------------
  app.get('/api/export/srs', requireAdmin, (_req, res) => {
    const srsPath = path.resolve(process.cwd(), 'docs', 'SRS_Noviq_MCommerce.md');
    if (!fs.existsSync(srsPath)) {
      res.status(404).json({ error: 'SRS document not found.' });
      return;
    }
    res.download(srsPath, 'SRS_Noviq_MCommerce.md');
  });

  app.get('/api/export/mysql', requireAdmin, (_req, res) => {
    const sqlPath = path.resolve(process.cwd(), 'database', 'noviq_mcommerce_mysql.sql');
    if (!fs.existsSync(sqlPath)) {
      res.status(404).json({ error: 'MySQL script not found.' });
      return;
    }
    res.download(sqlPath, 'noviq_mcommerce_mysql.sql');
  });

  app.get('/api/export/project-zip', requireAdmin, async (_req, res) => {
    try {
      const rootDir = path.resolve(process.cwd());
      const zip = new JSZip();

      const excludedNames = new Set([
        'node_modules',
        'dist',
        'build',
        '.git',
        '.expo',
        'data',
        '.DS_Store',
      ]);

      const addDirectoryRecursive = (dirPath: string, zipFolder: JSZip) => {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        for (const entry of entries) {
          if (excludedNames.has(entry.name)) continue;
          if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;

          const fullPath = path.resolve(dirPath, entry.name);
          if (!fullPath.startsWith(rootDir + path.sep)) continue;

          if (entry.isDirectory()) {
            const subFolder = zipFolder.folder(entry.name);
            if (subFolder) addDirectoryRecursive(fullPath, subFolder);
          } else if (entry.isFile()) {
            const content = fs.readFileSync(fullPath);
            zipFolder.file(entry.name, content);
          }
        }
      };

      addDirectoryRecursive(rootDir, zip);

      const zipBuffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="noviq-mcommerce-complete.zip"',
      );
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch (err) {
      console.error('ZIP export failed:', err);
      res.status(500).json({ error: 'Failed to generate project ZIP archive.' });
    }
  });

  // Global error safety net
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('API Error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  // Frontend middleware (Vite in dev, static dist in production)
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Noviq M-Commerce server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
