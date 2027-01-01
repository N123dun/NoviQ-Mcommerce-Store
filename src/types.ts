export type ProductCategory = 'Audio' | 'Desk & Tech' | 'Wearables' | 'Carry' | 'Lifestyle';

export type UserRole = 'user' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface StoredUserRecord extends AuthUser {
  passwordHash: string;
}

export interface AuthStatusInfo {
  hasAdmin: boolean;
  inviteCodeRequired: boolean;
}

export interface Product {
  id: string;
  title: string;
  brand: string;
  category: ProductCategory;
  priceLkr: number;
  stock: number;
  rating: number;
  reviewCount: number;
  imageUrl: string;
  badge?: string;
  description: string;
  specs: string[];
  variants: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  id: string;
  productId: string;
  variant: string;
  quantity: number;
  addedAt: string;
}

export interface EnrichedCartItem extends CartItem {
  product: Product;
  lineTotalLkr: number;
}

export interface CartSummary {
  sessionId: string;
  items: EnrichedCartItem[];
  itemCount: number;
  subtotalLkr: number;
  deliveryFeeLkr: number;
  freeDeliveryThresholdLkr: number;
  totalLkr: number;
}

export type PaymentGatewayMethod = 'PAYHERE' | 'COD';

export type PaymentStatus =
  | 'UNPAID'
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'CHARGEDBACK'
  | 'COD_DUE';

export type OrderStatus =
  | 'Awaiting Payment'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export interface OrderItemSnapshot {
  productId: string;
  title: string;
  variant: string;
  unitPriceLkr: number;
  quantity: number;
  lineTotalLkr: number;
  imageUrl: string;
}

export interface CustomerDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
}

export interface Order {
  id: string;
  userId: string;
  sessionId: string;
  items: OrderItemSnapshot[];
  subtotalLkr: number;
  deliveryFeeLkr: number;
  totalLkr: number;
  currency: 'LKR';
  customer: CustomerDetails;
  paymentMethod: PaymentGatewayMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  payherePaymentId?: string;
  payhereStatusMessage?: string;
  sandboxSimulated?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PayHereStatusInfo {
  configured: boolean;
  mode: 'sandbox' | 'live';
  merchantIdPreview: string | null;
  checkoutEndpoint: string;
}

export interface DatabaseStatusInfo {
  driver: 'mysql' | 'json';
  message: string;
}

export interface PayHereCheckoutSession {
  actionUrl: string;
  mode: 'sandbox' | 'live';
  fields: {
    merchant_id: string;
    return_url: string;
    cancel_url: string;
    notify_url: string;
    order_id: string;
    items: string;
    currency: 'LKR';
    amount: string;
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    country: string;
    hash: string;
  };
}
