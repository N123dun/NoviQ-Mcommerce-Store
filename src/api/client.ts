import type {
  AuthStatusInfo,
  AuthUser,
  CartSummary,
  CustomerDetails,
  Order,
  OrderStatus,
  PayHereCheckoutSession,
  PayHereStatusInfo,
  PaymentGatewayMethod,
  Product,
  ProductCategory,
  UserRole,
} from '../types.ts';

const SESSION_KEY = 'noviq_mobile_session_id';

// Auth token kept strictly in JS memory (never localStorage or sessionStorage)
let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function getClientSessionId(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const generated = `web-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(SESSION_KEY, generated);
    return generated;
  } catch {
    return 'default-mobile-session';
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('x-session-id', getClientSessionId());
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function formatLkr(amount: number): string {
  return `LKR ${amount.toLocaleString('en-LK')}`;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export const api = {
  // Auth & Registration
  getAuthStatus(): Promise<AuthStatusInfo> {
    return request('/api/auth/status');
  },

  register(payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    adminCode?: string;
  }): Promise<{ token: string; user: AuthUser }> {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: {
    email: string;
    password: string;
    role?: UserRole;
  }): Promise<{ token: string; user: AuthUser }> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me(): Promise<{ user: AuthUser }> {
    return request('/api/auth/me');
  },

  // Image File Upload (Admin only, no external URLs)
  async uploadProductImage(file: File): Promise<{ imageUrl: string }> {
    const dataBase64 = await fileToBase64(file);
    return request('/api/uploads/product-image', {
      method: 'POST',
      body: JSON.stringify({
        filename: file.name,
        dataBase64,
      }),
    });
  },

  // Protected File Download (Admin only)
  async downloadProtectedFile(url: string, filename: string): Promise<void> {
    const headers = new Headers();
    if (inMemoryAuthToken) {
      headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
    }
    const response = await fetch(url, { headers });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.error || 'Download failed');
    }
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = blobUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(blobUrl);
  },

  // Products CRUD
  listProducts(category?: string, query?: string): Promise<{ products: Product[] }> {
    const params = new URLSearchParams();
    if (category && category !== 'All') params.set('category', category);
    if (query) params.set('q', query);
    const qs = params.toString();
    return request(`/api/products${qs ? `?${qs}` : ''}`);
  },

  createProduct(payload: {
    title: string;
    brand: string;
    category: ProductCategory;
    priceLkr: number;
    stock: number;
    description: string;
    badge?: string;
    imageUrl?: string;
    variants?: string[];
  }): Promise<{ product: Product }> {
    return request('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProduct(
    id: string,
    payload: Partial<{
      title: string;
      brand: string;
      category: ProductCategory;
      priceLkr: number;
      stock: number;
      description: string;
      badge: string;
      imageUrl: string;
    }>,
  ): Promise<{ product: Product }> {
    return request(`/api/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteProduct(id: string): Promise<{ deleted: boolean; id: string }> {
    return request(`/api/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // Cart CRUD
  getCart(): Promise<CartSummary> {
    return request('/api/cart');
  },

  addToCart(productId: string, variant: string, quantity = 1): Promise<CartSummary> {
    return request('/api/cart', {
      method: 'POST',
      body: JSON.stringify({ productId, variant, quantity }),
    });
  },

  updateCartItem(itemId: string, quantity: number): Promise<CartSummary> {
    return request(`/api/cart/${encodeURIComponent(itemId)}`, {
      method: 'PUT',
      body: JSON.stringify({ quantity }),
    });
  },

  removeCartItem(itemId: string): Promise<CartSummary> {
    return request(`/api/cart/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    });
  },

  clearCart(): Promise<CartSummary> {
    return request('/api/cart', {
      method: 'DELETE',
    });
  },

  // Orders CRUD
  listOrders(): Promise<{ orders: Order[] }> {
    return request('/api/orders');
  },

  getOrder(id: string): Promise<{ order: Order }> {
    return request(`/api/orders/${encodeURIComponent(id)}`);
  },

  createOrder(payload: {
    customer: CustomerDetails;
    paymentMethod: PaymentGatewayMethod;
  }): Promise<{ order: Order }> {
    return request('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateOrderStatus(id: string, orderStatus: OrderStatus): Promise<{ order: Order }> {
    return request(`/api/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ orderStatus }),
    });
  },

  deleteOrder(id: string): Promise<{ deleted: boolean; id: string }> {
    return request(`/api/orders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // PayHere Gateway
  getPayHereStatus(): Promise<PayHereStatusInfo> {
    return request('/api/payhere/status');
  },

  createPayHereSession(orderId: string): Promise<PayHereCheckoutSession> {
    return request('/api/payhere/checkout-session', {
      method: 'POST',
      body: JSON.stringify({ orderId }),
    });
  },

  simulatePayHereOutcome(
    orderId: string,
    outcome: 'PAID' | 'PENDING' | 'FAILED',
  ): Promise<{ order: Order }> {
    return request('/api/payhere/sandbox-simulate', {
      method: 'POST',
      body: JSON.stringify({ orderId, outcome }),
    });
  },

  getHealth(): Promise<{
    ok: boolean;
    service: string;
    database: { driver: 'mysql' | 'json'; message: string };
    timestamp: string;
  }> {
    return request('/api/health');
  },
};
