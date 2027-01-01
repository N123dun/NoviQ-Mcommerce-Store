import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { api, setAuthToken } from './api/client.ts';
import { AuthModal } from './components/AuthModal.tsx';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer.tsx';
import { CatalogManagerView } from './components/CatalogManagerView.tsx';
import { MobileBottomBar } from './components/MobileBottomBar.tsx';
import { MobileSetupView } from './components/MobileSetupView.tsx';
import { OrdersView } from './components/OrdersView.tsx';
import { ProductDetailSheet } from './components/ProductDetailSheet.tsx';
import { ShopView } from './components/ShopView.tsx';
import { TopBar, type AppView } from './components/TopBar.tsx';
import type {
  AuthUser,
  CartSummary,
  Order,
  PayHereStatusInfo,
  Product,
  ProductCategory,
  UserRole,
} from './types.ts';

const EMPTY_CART: CartSummary = {
  sessionId: 'default-mobile-session',
  items: [],
  itemCount: 0,
  subtotalLkr: 0,
  deliveryFeeLkr: 0,
  freeDeliveryThresholdLkr: 25000,
  totalLkr: 0,
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialRole, setAuthInitialRole] = useState<UserRole>('user');
  const [authReason, setAuthReason] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>('shop');
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [cart, setCart] = useState<CartSummary>(EMPTY_CART);
  const [cartOpen, setCartOpen] = useState(false);
  const [addingProductId, setAddingProductId] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [highlightOrderId, setHighlightOrderId] = useState<string | null>(null);
  const [payhereStatus, setPayhereStatus] = useState<PayHereStatusInfo | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isAdmin = currentUser?.role === 'admin';

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const loadProducts = useCallback(async (category: 'All' | ProductCategory, query: string) => {
    setLoadingProducts(true);
    setProductsError(null);
    try {
      const { products: list } = await api.listProducts(category, query);
      setProducts(list);
    } catch (err) {
      setProductsError(err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const loadAdminOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const ordersData = await api.listOrders();
      setOrders(ordersData.orders);
    } catch {
      setOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  const loadInitialMeta = useCallback(async () => {
    try {
      const [cartData, phStatus] = await Promise.all([
        api.getCart(),
        api.getPayHereStatus(),
      ]);
      setCart(cartData);
      setPayhereStatus(phStatus);
    } catch {
      // Handled gracefully by individual views
    }
  }, []);

  useEffect(() => {
    loadInitialMeta();
    const params = new URLSearchParams(window.location.search);
    const orderIdParam = params.get('orderId');
    const payhereParam = params.get('payhere');
    if (orderIdParam) setHighlightOrderId(orderIdParam);
    if (payhereParam === 'return') {
      showToast('Returned from PayHere Sandbox checkout.');
    } else if (payhereParam === 'cancel') {
      showToast('PayHere Sandbox payment was cancelled.');
    }
  }, [loadInitialMeta, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts(selectedCategory, searchQuery);
    }, 140);
    return () => clearTimeout(timer);
  }, [selectedCategory, searchQuery, loadProducts]);

  // Enforce strict RBAC on client view state
  useEffect(() => {
    if (!isAdmin && activeView !== 'shop') {
      setActiveView('shop');
    }
  }, [isAdmin, activeView]);

  const handleNavigate = (view: AppView) => {
    if (view !== 'shop' && !isAdmin) {
      setAuthInitialRole('admin');
      setAuthReason('Admin login is required to access system management.');
      setAuthModalOpen(true);
      return;
    }
    setActiveView(view);
  };

  const handleOpenAuth = (role: UserRole = 'user', reason: string | null = null) => {
    setAuthInitialRole(role);
    setAuthReason(reason);
    setAuthModalOpen(true);
  };

  const handleAuthenticated = (token: string, user: AuthUser) => {
    setAuthToken(token);
    setCurrentUser(user);
    showToast(`Signed in as ${user.name} (${user.role})`);
    if (user.role === 'admin') {
      loadAdminOrders();
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    setOrders([]);
    setActiveView('shop');
    showToast('Signed out');
  };

  const handleQuickAdd = async (product: Product) => {
    setAddingProductId(product.id);
    try {
      const updated = await api.addToCart(product.id, product.variants[0] || 'Standard', 1);
      setCart(updated);
      showToast(`Added ${product.title} to bag`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add item');
    } finally {
      setAddingProductId(null);
    }
  };

  const handleAddFromPdp = async (product: Product, variant: string, quantity: number) => {
    const updated = await api.addToCart(product.id, variant, quantity);
    setCart(updated);
    showToast(`Added ${quantity} × ${product.title}`);
  };

  const handleUpdateQty = async (itemId: string, qty: number) => {
    const updated = await api.updateCartItem(itemId, qty);
    setCart(updated);
  };

  const handleRemoveCartItem = async (itemId: string) => {
    const updated = await api.removeCartItem(itemId);
    setCart(updated);
  };

  const handleClearCart = async () => {
    const updated = await api.clearCart();
    setCart(updated);
  };

  const currentViewKey = activeView === 'shop' || !isAdmin ? 'shop' : activeView;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#111214]">
        <TopBar
          activeView={activeView}
          onNavigate={handleNavigate}
          cartCount={cart.itemCount}
          onOpenCart={() => setCartOpen(true)}
          currentUser={currentUser}
          onOpenAuth={() => handleOpenAuth('user', null)}
          onLogout={handleLogout}
        />

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-24 md:pb-14">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentViewKey}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              {currentViewKey === 'shop' ? (
                <ShopView
                  products={products}
                  loading={loadingProducts}
                  error={productsError}
                  selectedCategory={selectedCategory}
                  searchQuery={searchQuery}
                  onCategoryChange={setSelectedCategory}
                  onSearchChange={setSearchQuery}
                  onSelectProduct={setSelectedProduct}
                  onQuickAdd={handleQuickAdd}
                  addingProductId={addingProductId}
                />
              ) : currentViewKey === 'orders' ? (
                <OrdersView
                  orders={orders}
                  loading={loadingOrders}
                  payhereStatus={payhereStatus}
                  highlightOrderId={highlightOrderId}
                  onOrderUpdated={(updated) =>
                    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
                  }
                  onOrderDeleted={(id) => setOrders((prev) => prev.filter((o) => o.id !== id))}
                />
              ) : currentViewKey === 'catalog' ? (
                <CatalogManagerView
                  products={products}
                  onProductCreated={(created) => setProducts((prev) => [created, ...prev])}
                  onProductUpdated={(updated) =>
                    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                  }
                  onProductDeleted={(id) => {
                    setProducts((prev) => prev.filter((p) => p.id !== id));
                    api.getCart().then(setCart).catch(() => {});
                  }}
                />
              ) : (
                <MobileSetupView payhereStatus={payhereStatus} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="border-t border-[#111214]/[0.08] bg-white/60 pb-20 md:pb-0">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64686E]">
            <span>Noviq M-Commerce · Express REST API + MySQL + PayHere Sandbox</span>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => setActiveView('mobile-guide')}
                className="hover:text-[#111214] underline underline-offset-4 cursor-pointer"
              >
                Download Project ZIP, SRS &amp; MySQL Script
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  handleOpenAuth(
                    'admin',
                    'Log in or register as Admin to access Orders, Catalog CRUD, and ZIP Downloads.',
                  )
                }
                className="hover:text-[#111214] underline underline-offset-4 cursor-pointer"
              >
                Admin Portal Sign In
              </button>
            )}
          </div>
        </footer>

        <MobileBottomBar
          activeView={activeView}
          onNavigate={handleNavigate}
          cartCount={cart.itemCount}
          onOpenCart={() => setCartOpen(true)}
          currentUser={currentUser}
          onOpenAuth={() => handleOpenAuth('user', null)}
          onLogout={handleLogout}
        />

        <ProductDetailSheet
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddFromPdp}
        />

        <CartCheckoutDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          cart={cart}
          currentUser={currentUser}
          payhereStatus={payhereStatus}
          onRequireLoginForPurchase={() => {
            handleOpenAuth('user', 'Please log in or register as a Customer to complete your purchase.');
          }}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveCartItem}
          onClearCart={handleClearCart}
          onOrderCreated={(newOrder) => {
            if (isAdmin) {
              setOrders((prev) => [newOrder, ...prev]);
            }
            setCart(EMPTY_CART);
            loadProducts(selectedCategory, searchQuery);
          }}
          onOrderUpdated={(updated) =>
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
          }
          onViewOrders={() => handleNavigate('orders')}
        />

        <AuthModal
          open={authModalOpen}
          initialRole={authInitialRole}
          reasonMessage={authReason}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={handleAuthenticated}
        />

        <AnimatePresence>
          {toastMessage ? (
            <motion.div
              key={toastMessage}
              role="status"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#111214] text-white text-xs font-medium shadow-lg whitespace-nowrap"
            >
              {toastMessage}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
