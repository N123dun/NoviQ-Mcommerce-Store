import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { api, formatLkr } from '../api/client.ts';
import type {
  AuthUser,
  CartSummary,
  CustomerDetails,
  Order,
  PayHereCheckoutSession,
  PayHereStatusInfo,
  PaymentGatewayMethod,
} from '../types.ts';
import { ProductImage } from './ProductImage.tsx';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartSummary;
  currentUser: AuthUser | null;
  payhereStatus: PayHereStatusInfo | null;
  onRequireLoginForPurchase: () => void;
  onUpdateQty: (itemId: string, qty: number) => Promise<void>;
  onRemoveItem: (itemId: string) => Promise<void>;
  onClearCart: () => Promise<void>;
  onOrderCreated: (order: Order) => void;
  onOrderUpdated: (order: Order) => void;
  onViewOrders: () => void;
}

type DrawerStep = 'bag' | 'checkout' | 'payment';

export function CartCheckoutDrawer({
  open,
  onClose,
  cart,
  currentUser,
  payhereStatus,
  onRequireLoginForPurchase,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
  onOrderUpdated,
  onViewOrders,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('bag');
  const [paymentMethod, setPaymentMethod] = useState<PaymentGatewayMethod>('PAYHERE');
  const [customer, setCustomer] = useState<CustomerDetails>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: '',
    city: 'Colombo',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [payhereSession, setPayhereSession] = useState<PayHereCheckoutSession | null>(null);

  useEffect(() => {
    if (currentUser) {
      const parts = currentUser.name.trim().split(/\s+/);
      setCustomer((prev) => ({
        ...prev,
        firstName: prev.firstName || parts[0] || '',
        lastName: prev.lastName || parts.slice(1).join(' ') || parts[0] || '',
        email: prev.email || currentUser.email,
      }));
    }
  }, [currentUser]);

  const resetAndClose = () => {
    setErrorMsg(null);
    setStep('bag');
    setActiveOrder(null);
    setPayhereSession(null);
    onClose();
  };

  const handleProceedToCheckout = () => {
    if (!currentUser) {
      onRequireLoginForPurchase();
      return;
    }
    setStep('checkout');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireLoginForPurchase();
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);

    try {
      const { order } = await api.createOrder({
        customer,
        paymentMethod,
      });
      setActiveOrder(order);
      onOrderCreated(order);

      if (paymentMethod === 'PAYHERE' && payhereStatus?.configured) {
        const session = await api.createPayHereSession(order.id);
        setPayhereSession(session);
      } else {
        setPayhereSession(null);
      }
      setStep('payment');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateSandbox = async (outcome: 'PAID' | 'PENDING' | 'FAILED') => {
    if (!activeOrder) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const { order } = await api.simulatePayHereOutcome(activeOrder.id, outcome);
      setActiveOrder(order);
      onOrderUpdated(order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sandbox update failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefreshOrderStatus = async () => {
    if (!activeOrder) return;
    setSubmitting(true);
    try {
      const { order } = await api.getOrder(activeOrder.id);
      setActiveOrder(order);
      onOrderUpdated(order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to refresh order status.');
    } finally {
      setSubmitting(false);
    }
  };

  const remainingForFreeDelivery = Math.max(
    0,
    cart.freeDeliveryThresholdLkr - cart.subtotalLkr,
  );
  const freeDeliveryProgress = Math.min(
    1,
    cart.freeDeliveryThresholdLkr > 0 ? cart.subtotalLkr / cart.freeDeliveryThresholdLkr : 1,
  );

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="cart-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag and Checkout"
          onClick={resetAndClose}
        >
          <motion.div
            key="cart-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg bg-white h-full flex flex-col border-l border-[#111214]/[0.08]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#111214]/[0.08] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {step === 'checkout' ? (
                  <button
                    type="button"
                    onClick={() => setStep('bag')}
                    aria-label="Back to bag"
                    className="min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center rounded-xl hover:bg-[#F7F7F5] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                ) : null}
                <h2 className="font-display text-lg font-bold text-[#111214]">
                  {step === 'bag'
                    ? `Shopping Bag (${cart.itemCount})`
                    : step === 'checkout'
                      ? 'Delivery & Payment'
                      : 'Order & Payment Status'}
                </h2>
              </div>

              <button
                type="button"
                onClick={resetAndClose}
                aria-label="Close drawer"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#64686E] hover:text-[#111214] hover:bg-[#F7F7F5] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {errorMsg ? (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              ) : null}

              <AnimatePresence mode="wait">
                {step === 'bag' ? (
                  <motion.div
                    key="step-bag"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-5"
                  >
                    {cart.items.length === 0 ? (
                      <div className="py-16 text-center space-y-3">
                        <p className="font-display text-base font-semibold text-[#111214]">
                          Your shopping bag is empty
                        </p>
                        <p className="text-sm text-[#64686E]">
                          Add items from the catalog to start checkout.
                        </p>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={resetAndClose}
                          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#111214] text-white text-sm font-medium cursor-pointer"
                        >
                          Continue Shopping
                        </motion.button>
                      </div>
                    ) : (
                      <>
                        <div className="p-3.5 rounded-xl bg-[#F7F7F5] border border-[#111214]/[0.06] space-y-2.5">
                          <div className="flex items-center gap-3 text-xs text-[#111214]">
                            <Truck className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                            <span>
                              {remainingForFreeDelivery === 0
                                ? 'Your order qualifies for free islandwide delivery.'
                                : `Add ${formatLkr(remainingForFreeDelivery)} more for free islandwide delivery.`}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#111214]/[0.08] overflow-hidden">
                            <motion.div
                              initial={false}
                              animate={{ scaleX: freeDeliveryProgress }}
                              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                              style={{ transformOrigin: 'left' }}
                              className="h-full w-full bg-[#1D4ED8] rounded-full"
                            />
                          </div>
                        </div>

                        {!currentUser ? (
                          <div className="p-3.5 rounded-xl bg-[#1D4ED8]/[0.05] border border-[#1D4ED8]/20 flex items-center gap-3 text-xs text-[#111214]">
                            <Lock className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                            <span>
                              Customer login or registration is required to complete a purchase.
                            </span>
                          </div>
                        ) : null}

                        <div className="divide-y divide-[#111214]/[0.08]">
                          <AnimatePresence initial={false}>
                            {cart.items.map((item) => (
                              <motion.div
                                key={item.id}
                                layout
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, x: 24 }}
                                transition={{ duration: 0.2 }}
                                className="py-4 flex gap-4"
                              >
                                <div className="w-20 h-16 rounded-xl overflow-hidden bg-[#EFEFED] shrink-0 border border-[#111214]/[0.06]">
                                  <ProductImage
                                    src={item.product.imageUrl}
                                    alt={item.product.title}
                                    title={item.product.title}
                                    className="w-full h-full object-cover"
                                  />
                                </div>

                                <div className="flex-1 min-w-0 space-y-2">
                                  <div className="flex items-start justify-between gap-2">
                                    <div>
                                      <h3 className="text-sm font-semibold text-[#111214] line-clamp-1">
                                        {item.product.title}
                                      </h3>
                                      <p className="text-xs text-[#64686E]">{item.variant}</p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => onRemoveItem(item.id)}
                                      aria-label={`Remove ${item.product.title}`}
                                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#64686E] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>

                                  <div className="flex items-center justify-between">
                                    <div className="inline-flex items-center rounded-lg border border-[#111214]/15 bg-[#F7F7F5]">
                                      <button
                                        type="button"
                                        aria-label="Decrease item quantity"
                                        onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                                        className="min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="font-mono-nums text-xs font-semibold w-7 text-center">
                                        {item.quantity}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase item quantity"
                                        disabled={item.quantity >= item.product.stock}
                                        onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                                        className="min-h-[36px] min-w-[36px] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>

                                    <span className="font-mono-nums text-sm font-semibold text-[#111214]">
                                      {formatLkr(item.lineTotalLkr)}
                                    </span>
                                  </div>
                                </div>
                              </motion.div>
                            ))}
                          </AnimatePresence>
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={onClearCart}
                            className="text-xs font-medium text-[#64686E] hover:text-red-700 underline underline-offset-4 cursor-pointer"
                          >
                            Clear shopping bag
                          </button>
                        </div>
                      </>
                    )}
                  </motion.div>
                ) : step === 'checkout' ? (
                  <motion.form
                    key="step-checkout"
                    id="checkout-form"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handlePlaceOrder}
                    className="space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#111214] mb-1">
                          First Name
                        </label>
                        <input
                          required
                          value={customer.firstName}
                          onChange={(e) => setCustomer({ ...customer, firstName: e.target.value })}
                          placeholder="Kasun"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#111214] mb-1">
                          Last Name
                        </label>
                        <input
                          required
                          value={customer.lastName}
                          onChange={(e) => setCustomer({ ...customer, lastName: e.target.value })}
                          placeholder="Perera"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#111214] mb-1">
                          Email Address
                        </label>
                        <input
                          required
                          type="email"
                          value={customer.email}
                          onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                          placeholder="kasun@example.lk"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#111214] mb-1">
                          Mobile Phone
                        </label>
                        <input
                          required
                          type="tel"
                          value={customer.phone}
                          onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                          placeholder="0771234567"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#111214] mb-1">
                        Street Address
                      </label>
                      <input
                        required
                        value={customer.address}
                        onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                        placeholder="42 Ward Place, Colombo 07"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#111214] mb-1">City</label>
                      <input
                        required
                        value={customer.city}
                        onChange={(e) => setCustomer({ ...customer, city: e.target.value })}
                        placeholder="Colombo"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>

                    <div className="pt-2 space-y-2.5">
                      <label className="block text-xs font-medium text-[#111214]">
                        Payment Method
                      </label>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.99 }}
                        onClick={() => setPaymentMethod('PAYHERE')}
                        className={`w-full p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          paymentMethod === 'PAYHERE'
                            ? 'border-[#1D4ED8] bg-[#1D4ED8]/[0.04]'
                            : 'border-[#111214]/15 bg-white hover:border-[#111214]/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#111214]">
                            <CreditCard className="w-4 h-4 text-[#1D4ED8]" />
                            PayHere Online Checkout (Sandbox)
                          </span>
                          <span className="text-xs font-medium text-[#1D4ED8]">
                            {payhereStatus?.configured ? 'Ready' : 'Sandbox'}
                          </span>
                        </div>
                        <p className="text-xs text-[#64686E] mt-1">
                          Visa, Mastercard, Genie, FriMi, or LankaQR via PayHere hosted checkout. Card numbers are never stored in this app.
                        </p>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.99 }}
                        onClick={() => setPaymentMethod('COD')}
                        className={`w-full p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          paymentMethod === 'COD'
                            ? 'border-[#1D4ED8] bg-[#1D4ED8]/[0.04]'
                            : 'border-[#111214]/15 bg-white hover:border-[#111214]/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#111214]">
                            <Truck className="w-4 h-4 text-[#111214]" />
                            Cash on Delivery (COD)
                          </span>
                          <span className="text-xs text-[#64686E]">Pay on arrival</span>
                        </div>
                        <p className="text-xs text-[#64686E] mt-1">
                          Pay in LKR upon courier arrival. Free delivery over LKR 25,000.
                        </p>
                      </motion.button>
                    </div>
                  </motion.form>
                ) : activeOrder ? (
                  <motion.div
                    key="step-payment"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className="space-y-5"
                  >
                    <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-[#111214]/[0.08] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-nums text-xs font-semibold text-[#64686E]">
                          Order {activeOrder.id}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            activeOrder.paymentStatus === 'PAID'
                              ? 'text-emerald-700'
                              : activeOrder.paymentStatus === 'FAILED'
                                ? 'text-red-700'
                                : 'text-[#1D4ED8]'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {activeOrder.paymentStatus} · {activeOrder.orderStatus}
                        </span>
                      </div>

                      <p className="font-mono-nums text-xl font-bold text-[#111214]">
                        {formatLkr(activeOrder.totalLkr)}
                      </p>

                      <p className="text-xs text-[#64686E]">
                        {activeOrder.payhereStatusMessage || 'Order recorded successfully.'}
                      </p>
                    </div>

                    {activeOrder.paymentMethod === 'PAYHERE' &&
                    activeOrder.paymentStatus !== 'PAID' ? (
                      <div className="space-y-4">
                        {payhereSession ? (
                          <div className="p-4 rounded-2xl border border-[#1D4ED8]/30 bg-[#1D4ED8]/[0.03] space-y-3">
                            <div className="flex items-center gap-2 text-sm font-semibold text-[#111214]">
                              <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
                              <span>PayHere Sandbox Session Signed</span>
                            </div>
                            <p className="text-xs text-[#64686E] leading-relaxed">
                              Your server-side MD5 hash has been generated for{' '}
                              <span className="font-mono-nums font-semibold text-[#111214]">
                                {payhereSession.fields.currency} {payhereSession.fields.amount}
                              </span>
                              . Click below to complete payment on PayHere Sandbox.
                            </p>

                            <form
                              action={payhereSession.actionUrl}
                              method="POST"
                              target="_blank"
                              className="space-y-2"
                            >
                              {Object.entries(payhereSession.fields).map(([key, val]) => (
                                <input key={key} type="hidden" name={key} value={val} />
                              ))}
                              <motion.button
                                type="submit"
                                whileTap={{ scale: 0.98 }}
                                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#1E40AF] cursor-pointer"
                              >
                                <span>Open PayHere Sandbox Checkout</span>
                                <ExternalLink className="w-4 h-4" />
                              </motion.button>
                            </form>

                            <button
                              type="button"
                              onClick={handleRefreshOrderStatus}
                              disabled={submitting}
                              className="w-full min-h-[40px] px-4 py-2 rounded-xl border border-[#111214]/15 text-xs font-medium text-[#111214] hover:bg-[#F7F7F5] cursor-pointer"
                            >
                              {submitting ? 'Checking...' : 'Verify Updated Transaction Status'}
                            </button>

                            <p className="text-[11px] text-[#64686E] leading-relaxed">
                              In PayHere Sandbox -&gt; Integrations, make sure{' '}
                              <code className="font-mono-nums text-[#111214]">
                                {typeof window !== 'undefined'
                                  ? window.location.hostname
                                  : 'localhost'}
                              </code>{' '}
                              is added as a Website domain and its matching Merchant Secret is used.
                            </p>
                          </div>
                        ) : (
                          <div className="p-4 rounded-2xl border border-[#111214]/[0.1] bg-white space-y-2">
                            <p className="text-sm font-semibold text-[#111214]">
                              PayHere Sandbox Awaiting Gateway Configuration
                            </p>
                            <p className="text-xs text-[#64686E] leading-relaxed">
                              Configure <code className="font-mono-nums">PAYHERE_MERCHANT_ID</code>{' '}
                              and <code className="font-mono-nums">PAYHERE_MERCHANT_SECRET</code> in{' '}
                              <code className="font-mono-nums">.env</code> to launch PayHere Sandbox.
                            </p>
                          </div>
                        )}

                        {currentUser?.role === 'admin' ? (
                          <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-[#111214]/[0.08] space-y-2.5">
                            <p className="text-xs font-semibold text-[#111214]">
                              Admin Sandbox Transaction Controls
                            </p>
                            <div className="grid grid-cols-3 gap-2">
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleSimulateSandbox('PAID')}
                                className="min-h-[40px] px-2.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 cursor-pointer"
                              >
                                Mark Paid
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleSimulateSandbox('PENDING')}
                                className="min-h-[40px] px-2.5 py-2 rounded-lg bg-white border border-[#111214]/15 text-[#111214] text-xs font-medium hover:bg-[#EFEFED] cursor-pointer"
                              >
                                Pending
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleSimulateSandbox('FAILED')}
                                className="min-h-[40px] px-2.5 py-2 rounded-lg bg-red-700 text-white text-xs font-medium hover:bg-red-800 cursor-pointer"
                              >
                                Simulate Fail
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {currentUser?.role === 'admin' ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          resetAndClose();
                          onViewOrders();
                        }}
                        className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#111214] text-white text-sm font-medium hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                      >
                        Open Admin Orders Manager
                      </motion.button>
                    ) : (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        onClick={resetAndClose}
                        className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#111214] text-white text-sm font-medium hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                      >
                        Continue Shopping
                      </motion.button>
                    )}
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            {/* Footer Totals / Primary CTA */}
            {step !== 'payment' && cart.items.length > 0 ? (
              <div className="p-5 border-t border-[#111214]/[0.08] bg-white space-y-4">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#64686E]">
                    <span>Subtotal</span>
                    <span className="font-mono-nums">{formatLkr(cart.subtotalLkr)}</span>
                  </div>
                  <div className="flex justify-between text-[#64686E]">
                    <span>Delivery</span>
                    <span className="font-mono-nums">
                      {cart.deliveryFeeLkr === 0 ? 'Free' : formatLkr(cart.deliveryFeeLkr)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-[#111214] pt-1.5 border-t border-[#111214]/[0.06]">
                    <span>Total</span>
                    <span className="font-mono-nums">{formatLkr(cart.totalLkr)}</span>
                  </div>
                </div>

                {step === 'bag' ? (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={handleProceedToCheckout}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {!currentUser ? <Lock className="w-4 h-4" /> : null}
                    <span>
                      {currentUser ? 'Proceed to Checkout' : 'Log In / Register to Purchase'}
                    </span>
                  </motion.button>
                ) : (
                  <motion.button
                    type="submit"
                    form="checkout-form"
                    whileTap={{ scale: 0.98 }}
                    disabled={submitting}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'Creating Order...'
                      : paymentMethod === 'PAYHERE'
                        ? `Place Order & Pay ${formatLkr(cart.totalLkr)}`
                        : `Confirm COD Order · ${formatLkr(cart.totalLkr)}`}
                  </motion.button>
                )}
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
