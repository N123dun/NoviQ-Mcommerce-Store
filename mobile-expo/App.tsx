import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Image,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const DEFAULT_API = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
const API_BASE = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API).replace(/\/+$/, '');
const SESSION_ID = 'expo-mobile-session';

type UserRole = 'user' | 'admin';

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

interface Product {
  id: string;
  title: string;
  brand: string;
  category: string;
  priceLkr: number;
  stock: number;
  rating: number;
  imageUrl: string;
  description: string;
  variants: string[];
}

interface CartItem {
  id: string;
  productId: string;
  variant: string;
  quantity: number;
  lineTotalLkr: number;
  product: Product;
}

interface CartSummary {
  items: CartItem[];
  itemCount: number;
  subtotalLkr: number;
  deliveryFeeLkr: number;
  totalLkr: number;
}

interface Order {
  id: string;
  totalLkr: number;
  paymentMethod: 'PAYHERE' | 'COD';
  paymentStatus: string;
  orderStatus: string;
}

const CATEGORIES = ['All', 'Audio', 'Desk & Tech', 'Wearables', 'Carry', 'Lifestyle'];

function formatLkr(amount: number) {
  return `LKR ${amount.toLocaleString('en-LK')}`;
}

function resolveImage(imageUrl: string) {
  if (!imageUrl) return null;
  if (imageUrl.startsWith('http')) return imageUrl;
  return `${API_BASE}${imageUrl}`;
}

function AnimatedProductCard({
  item,
  index,
  numColumns,
  onSelect,
  onQuickAdd,
}: {
  item: Product;
  index: number;
  numColumns: number;
  onSelect: () => void;
  onQuickAdd: () => void;
}) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(12)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 240,
        delay: Math.min(index * 45, 220),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 240,
        delay: Math.min(index * 45, 220),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim, index]);

  const imgUri = resolveImage(item.imageUrl);

  return (
    <Animated.View
      style={[
        styles.card,
        numColumns > 1 ? styles.cardGridItem : null,
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }, { scale: scaleAnim }] },
      ]}
    >
      <Pressable
        onPressIn={() =>
          Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true, speed: 35 }).start()
        }
        onPressOut={() =>
          Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, speed: 35 }).start()
        }
        onPress={onSelect}
      >
        {imgUri ? (
          <Image source={{ uri: imgUri }} style={styles.cardImg} resizeMode="cover" />
        ) : (
          <View style={[styles.cardImg, styles.centered]}>
            <Ionicons name="cube-outline" size={32} color="#64686E" />
          </View>
        )}
        <View style={styles.cardBody}>
          <Text style={styles.metaText}>
            {item.category} · {item.stock} in stock
          </Text>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <View style={styles.cardFooter}>
            <Text style={styles.priceText}>{formatLkr(item.priceLkr)}</Text>
            <Pressable onPress={onQuickAdd} style={styles.addBtn}>
              <Text style={styles.addBtnText}>+ Add</Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function MainApp() {
  const { width } = useWindowDimensions();
  const numColumns = width >= 680 ? 2 : 1;

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [authRole, setAuthRole] = useState<UserRole>('user');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [adminCode, setAdminCode] = useState('');

  const [tab, setTab] = useState<'shop' | 'bag' | 'orders' | 'manage'>('shop');
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartSummary>({
    items: [],
    itemCount: 0,
    subtotalLkr: 0,
    deliveryFeeLkr: 0,
    totalLkr: 0,
  });
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState('');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Colombo');
  const [paymentMethod, setPaymentMethod] = useState<'PAYHERE' | 'COD'>('PAYHERE');

  const [payhereHtml, setPayhereHtml] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newPrice, setNewPrice] = useState('12500');
  const [newStock, setNewStock] = useState('15');

  const isAdmin = currentUser?.role === 'admin';

  const apiFetch = useCallback(
    async <T,>(path: string, options: RequestInit = {}): Promise<T> => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-session-id': SESSION_ID,
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: { ...headers, ...(options.headers as Record<string, string> | undefined) },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      return data as T;
    },
    [authToken],
  );

  const refreshAll = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (category !== 'All') qs.set('category', category);
      if (search.trim()) qs.set('q', search.trim());

      const [prodRes, cartRes] = await Promise.all([
        apiFetch<{ products: Product[] }>(`/api/products${qs.toString() ? `?${qs}` : ''}`),
        apiFetch<CartSummary>('/api/cart'),
      ]);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setProducts(prodRes.products);
      setCart(cartRes);

      if (isAdmin) {
        const ordRes = await apiFetch<{ orders: Order[] }>('/api/orders');
        setOrders(ordRes.orders);
      } else {
        setOrders([]);
      }
    } catch {
      Alert.alert('Connection', `Cannot reach Express backend at ${API_BASE}.`);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, category, search, isAdmin]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (!isAdmin && (tab === 'orders' || tab === 'manage')) {
      setTab('shop');
    }
  }, [isAdmin, tab]);

  const handleAuthSubmit = async () => {
    try {
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body =
        authMode === 'register'
          ? { name: authName, email: authEmail, password: authPassword, role: authRole, adminCode }
          : { email: authEmail, password: authPassword, role: authRole };

      const res = await apiFetch<{ token: string; user: AuthUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      setEmail(res.user.email);
      setFirstName(res.user.name.split(' ')[0] || '');
      setLastName(res.user.name.split(' ').slice(1).join(' ') || res.user.name);
      setAuthPassword('');
      setAdminCode('');
      setAuthModalVisible(false);
      Alert.alert('Signed In', `Logged in as ${res.user.name} (${res.user.role})`);
    } catch (err: any) {
      Alert.alert('Authentication Error', err.message);
    }
  };

  const handleAddToBag = async (product: Product, variant: string, qty: number) => {
    try {
      const updated = await apiFetch<CartSummary>('/api/cart', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id, variant, quantity: qty }),
      });
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setCart(updated);
      setSelectedProduct(null);
      Alert.alert('Added to Bag', `${qty} × ${product.title}`);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const handleUpdateQty = async (itemId: string, quantity: number) => {
    try {
      const updated = await apiFetch<CartSummary>(`/api/cart/${encodeURIComponent(itemId)}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity }),
      });
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setCart(updated);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const handlePlaceOrder = async () => {
    if (!currentUser) {
      setAuthRole('user');
      setAuthModalVisible(true);
      return;
    }
    try {
      const { order } = await apiFetch<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          paymentMethod,
          customer: { firstName, lastName, email, phone, address, city },
        }),
      });
      await refreshAll();

      if (paymentMethod === 'COD') {
        Alert.alert('Order Confirmed', `Order ${order.id} placed via Cash on Delivery.`);
        setTab('shop');
        return;
      }

      const status = await apiFetch<{ configured: boolean }>('/api/payhere/status');
      if (status.configured) {
        const session = await apiFetch<{ actionUrl: string; fields: Record<string, string> }>(
          '/api/payhere/checkout-session',
          { method: 'POST', body: JSON.stringify({ orderId: order.id }) },
        );
        const inputs = Object.entries(session.fields)
          .map(
            ([k, v]) =>
              `<input type="hidden" name="${k}" value="${String(v).replace(/"/g, '&quot;')}" />`,
          )
          .join('');
        setPayhereHtml(
          `<html><body onload="document.forms[0].submit()"><form method="POST" action="${session.actionUrl}">${inputs}</form><p style="font-family:sans-serif;padding:24px;">Redirecting to PayHere Sandbox...</p></body></html>`,
        );
      } else {
        Alert.alert(
          'Order Created',
          `Order ${order.id} created. Configure PayHere Sandbox keys in .env to pay online.`,
        );
      }
    } catch (err: any) {
      Alert.alert('Checkout Error', err.message);
    }
  };

  const switchTab = (next: 'shop' | 'bag' | 'orders' | 'manage') => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setTab(next);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <Text style={styles.brand}>Noviq</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {currentUser ? (
            <Pressable
              onPress={() => {
                setAuthToken(null);
                setCurrentUser(null);
                switchTab('shop');
              }}
              style={styles.outlineBtn}
            >
              <Text style={styles.outlineBtnText}>Sign Out</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => setAuthModalVisible(true)} style={styles.outlineBtn}>
              <Text style={styles.outlineBtnText}>Log In</Text>
            </Pressable>
          )}
          <Pressable onPress={() => switchTab('bag')} style={styles.bagButton}>
            <Ionicons name="bag-outline" size={16} color="#fff" />
            <Text style={styles.bagButtonText}>({cart.itemCount})</Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#1D4ED8" />
        </View>
      ) : tab === 'shop' ? (
        <View style={styles.flex1}>
          <View style={styles.searchWrap}>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search audio, keyboards, bags..."
              style={styles.searchInput}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catRow}>
              {CATEGORIES.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setCategory(c)}
                  style={[styles.catChip, category === c && styles.catChipActive]}
                >
                  <Text style={[styles.catText, category === c && styles.catTextActive]}>{c}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <FlatList
            key={numColumns}
            numColumns={numColumns}
            data={products}
            keyExtractor={(item) => item.id}
            columnWrapperStyle={numColumns > 1 ? styles.gridRow : undefined}
            contentContainerStyle={styles.listPad}
            renderItem={({ item, index }) => (
              <AnimatedProductCard
                item={item}
                index={index}
                numColumns={numColumns}
                onSelect={() => {
                  setSelectedProduct(item);
                  setSelectedVariant(item.variants[0] || 'Standard');
                }}
                onQuickAdd={() => handleAddToBag(item, item.variants[0] || 'Standard', 1)}
              />
            )}
          />
        </View>
      ) : tab === 'bag' ? (
        <ScrollView contentContainerStyle={styles.listPad}>
          <Text style={styles.pageTitle}>Shopping Bag ({cart.itemCount})</Text>
          {!currentUser ? (
            <Pressable
              onPress={() => {
                setAuthRole('user');
                setAuthModalVisible(true);
              }}
              style={styles.primaryCta}
            >
              <Text style={styles.primaryCtaText}>Log In / Register to Purchase</Text>
            </Pressable>
          ) : (
            <>
              {cart.items.map((item) => (
                <View key={item.id} style={styles.cartRow}>
                  <View style={styles.flex1}>
                    <Text style={styles.cardTitle}>{item.product.title}</Text>
                    <Text style={styles.metaText}>{item.variant}</Text>
                    <Text style={styles.priceText}>{formatLkr(item.lineTotalLkr)}</Text>
                  </View>
                  <View style={styles.stepperRow}>
                    <Pressable
                      onPress={() => handleUpdateQty(item.id, item.quantity - 1)}
                      style={styles.stepperBtn}
                    >
                      <Text style={styles.stepperTxt}>-</Text>
                    </Pressable>
                    <Text style={styles.qtyVal}>{item.quantity}</Text>
                    <Pressable
                      onPress={() => handleUpdateQty(item.id, item.quantity + 1)}
                      style={styles.stepperBtn}
                    >
                      <Text style={styles.stepperTxt}>+</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
              {cart.items.length > 0 ? (
                <>
                  <TextInput
                    placeholder="First Name"
                    value={firstName}
                    onChangeText={setFirstName}
                    style={styles.input}
                  />
                  <TextInput
                    placeholder="Last Name"
                    value={lastName}
                    onChangeText={setLastName}
                    style={styles.input}
                  />
                  <TextInput
                    placeholder="Email"
                    value={email}
                    onChangeText={setEmail}
                    style={styles.input}
                  />
                  <TextInput
                    placeholder="Phone"
                    value={phone}
                    onChangeText={setPhone}
                    style={styles.input}
                  />
                  <TextInput
                    placeholder="Address"
                    value={address}
                    onChangeText={setAddress}
                    style={styles.input}
                  />
                  <TextInput
                    placeholder="City"
                    value={city}
                    onChangeText={setCity}
                    style={styles.input}
                  />
                  <View style={styles.methodRow}>
                    <Pressable
                      onPress={() => setPaymentMethod('PAYHERE')}
                      style={[styles.methodBtn, paymentMethod === 'PAYHERE' && styles.methodActive]}
                    >
                      <Text
                        style={
                          paymentMethod === 'PAYHERE' ? styles.methodActiveText : styles.methodText
                        }
                      >
                        PayHere Sandbox
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setPaymentMethod('COD')}
                      style={[styles.methodBtn, paymentMethod === 'COD' && styles.methodActive]}
                    >
                      <Text
                        style={paymentMethod === 'COD' ? styles.methodActiveText : styles.methodText}
                      >
                        Cash on Delivery
                      </Text>
                    </Pressable>
                  </View>
                  <Pressable onPress={handlePlaceOrder} style={styles.primaryCta}>
                    <Text style={styles.primaryCtaText}>
                      Place Order · {formatLkr(cart.totalLkr)}
                    </Text>
                  </Pressable>
                </>
              ) : null}
            </>
          )}
        </ScrollView>
      ) : tab === 'orders' && isAdmin ? (
        <ScrollView contentContainerStyle={styles.listPad}>
          <Text style={styles.pageTitle}>Admin Orders ({orders.length})</Text>
          {orders.map((order) => (
            <View key={order.id} style={styles.card}>
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>{order.id}</Text>
                <Text style={styles.metaText}>
                  {order.paymentMethod} · {order.paymentStatus} · {order.orderStatus}
                </Text>
                <Text style={styles.priceText}>{formatLkr(order.totalLkr)}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      ) : isAdmin ? (
        <ScrollView contentContainerStyle={styles.listPad}>
          <Text style={styles.pageTitle}>Admin Catalog CRUD</Text>
          <TextInput
            placeholder="Product Title"
            value={newTitle}
            onChangeText={setNewTitle}
            style={styles.input}
          />
          <TextInput
            placeholder="Price (LKR)"
            value={newPrice}
            onChangeText={setNewPrice}
            keyboardType="numeric"
            style={styles.input}
          />
          <TextInput
            placeholder="Stock"
            value={newStock}
            onChangeText={setNewStock}
            keyboardType="numeric"
            style={styles.input}
          />
          <Pressable
            onPress={async () => {
              await apiFetch('/api/products', {
                method: 'POST',
                body: JSON.stringify({
                  title: newTitle,
                  brand: 'Noviq Studio',
                  category: 'Desk & Tech',
                  priceLkr: Number(newPrice),
                  stock: Number(newStock),
                  description: 'Created from Admin Mobile Portal.',
                }),
              });
              setNewTitle('');
              refreshAll();
            }}
            style={styles.primaryCta}
          >
            <Text style={styles.primaryCtaText}>Create Product</Text>
          </Pressable>
        </ScrollView>
      ) : null}

      {/* Bottom Tab Bar (Users see Shop & Bag only; Admins see all 4) */}
      <View style={styles.bottomBar}>
        <Pressable onPress={() => switchTab('shop')} style={styles.tabBtn}>
          <Ionicons
            name="storefront-outline"
            size={20}
            color={tab === 'shop' ? '#1D4ED8' : '#64686E'}
          />
          <Text style={[styles.tabLabel, tab === 'shop' && { color: '#1D4ED8' }]}>Shop</Text>
        </Pressable>
        <Pressable onPress={() => switchTab('bag')} style={styles.tabBtn}>
          <Ionicons name="bag-outline" size={20} color={tab === 'bag' ? '#1D4ED8' : '#64686E'} />
          <Text style={[styles.tabLabel, tab === 'bag' && { color: '#1D4ED8' }]}>Bag</Text>
        </Pressable>
        {isAdmin ? (
          <>
            <Pressable onPress={() => switchTab('orders')} style={styles.tabBtn}>
              <Ionicons
                name="receipt-outline"
                size={20}
                color={tab === 'orders' ? '#1D4ED8' : '#64686E'}
              />
              <Text style={[styles.tabLabel, tab === 'orders' && { color: '#1D4ED8' }]}>Orders</Text>
            </Pressable>
            <Pressable onPress={() => switchTab('manage')} style={styles.tabBtn}>
              <Ionicons
                name="layers-outline"
                size={20}
                color={tab === 'manage' ? '#1D4ED8' : '#64686E'}
              />
              <Text style={[styles.tabLabel, tab === 'manage' && { color: '#1D4ED8' }]}>Manage</Text>
            </Pressable>
          </>
        ) : null}
      </View>

      {/* Auth Modal */}
      <Modal
        visible={authModalVisible}
        animationType="slide"
        onRequestClose={() => setAuthModalVisible(false)}
      >
        <SafeAreaView style={styles.container}>
          <ScrollView contentContainerStyle={styles.listPad}>
            <Pressable onPress={() => setAuthModalVisible(false)} style={{ marginBottom: 16 }}>
              <Text style={{ color: '#1D4ED8', fontWeight: '600' }}>← Close</Text>
            </Pressable>
            <Text style={styles.pageTitle}>Account Access</Text>
            <View style={styles.methodRow}>
              <Pressable
                onPress={() => setAuthRole('user')}
                style={[styles.methodBtn, authRole === 'user' && styles.methodActive]}
              >
                <Text style={authRole === 'user' ? styles.methodActiveText : styles.methodText}>
                  Customer
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setAuthRole('admin')}
                style={[styles.methodBtn, authRole === 'admin' && styles.methodActive]}
              >
                <Text style={authRole === 'admin' ? styles.methodActiveText : styles.methodText}>
                  Admin
                </Text>
              </Pressable>
            </View>
            <View style={styles.methodRow}>
              <Pressable
                onPress={() => setAuthMode('login')}
                style={[styles.methodBtn, authMode === 'login' && styles.methodActive]}
              >
                <Text style={authMode === 'login' ? styles.methodActiveText : styles.methodText}>
                  Log In
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setAuthMode('register')}
                style={[styles.methodBtn, authMode === 'register' && styles.methodActive]}
              >
                <Text style={authMode === 'register' ? styles.methodActiveText : styles.methodText}>
                  Register
                </Text>
              </Pressable>
            </View>
            {authMode === 'register' ? (
              <TextInput
                placeholder="Full Name"
                value={authName}
                onChangeText={setAuthName}
                style={styles.input}
              />
            ) : null}
            <TextInput
              placeholder="Email"
              value={authEmail}
              onChangeText={setAuthEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.input}
            />
            <TextInput
              placeholder="Password"
              value={authPassword}
              onChangeText={setAuthPassword}
              secureTextEntry
              style={styles.input}
            />
            {authRole === 'admin' && authMode === 'register' ? (
              <TextInput
                placeholder="Admin Invite Code (if configured)"
                value={adminCode}
                onChangeText={setAdminCode}
                secureTextEntry
                style={styles.input}
              />
            ) : null}
            <Pressable onPress={handleAuthSubmit} style={styles.primaryCta}>
              <Text style={styles.primaryCtaText}>
                {authMode === 'register' ? 'Create Account' : 'Log In'}
              </Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Product Detail Modal */}
      <Modal
        visible={Boolean(selectedProduct)}
        animationType="slide"
        onRequestClose={() => setSelectedProduct(null)}
      >
        <SafeAreaView style={styles.container}>
          {selectedProduct ? (
            <ScrollView contentContainerStyle={styles.listPad}>
              <Pressable onPress={() => setSelectedProduct(null)} style={{ marginBottom: 12 }}>
                <Text style={{ color: '#1D4ED8', fontWeight: '600' }}>← Back to Shop</Text>
              </Pressable>
              {resolveImage(selectedProduct.imageUrl) ? (
                <Image
                  source={{ uri: resolveImage(selectedProduct.imageUrl)! }}
                  style={styles.pdpImg}
                  resizeMode="cover"
                />
              ) : null}
              <Text style={styles.pageTitle}>{selectedProduct.title}</Text>
              <Text style={styles.priceText}>{formatLkr(selectedProduct.priceLkr)}</Text>
              <Text style={styles.descText}>{selectedProduct.description}</Text>

              {selectedProduct.variants.length > 0 ? (
                <View style={styles.methodRow}>
                  {selectedProduct.variants.map((v) => (
                    <Pressable
                      key={v}
                      onPress={() => setSelectedVariant(v)}
                      style={[styles.methodBtn, selectedVariant === v && styles.methodActive]}
                    >
                      <Text
                        style={
                          selectedVariant === v ? styles.methodActiveText : styles.methodText
                        }
                      >
                        {v}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <Pressable
                onPress={() => handleAddToBag(selectedProduct, selectedVariant, 1)}
                style={[styles.primaryCta, { marginTop: 20 }]}
              >
                <Text style={styles.primaryCtaText}>Add to Bag</Text>
              </Pressable>
            </ScrollView>
          ) : null}
        </SafeAreaView>
      </Modal>

      {/* PayHere WebView */}
      <Modal
        visible={Boolean(payhereHtml)}
        animationType="slide"
        onRequestClose={() => setPayhereHtml(null)}
      >
        <SafeAreaView style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.brand}>PayHere Sandbox</Text>
            <Pressable
              onPress={() => {
                setPayhereHtml(null);
                refreshAll();
              }}
            >
              <Text style={{ color: '#1D4ED8', fontWeight: '600' }}>Close</Text>
            </Pressable>
          </View>
          {payhereHtml ? (
            <WebView
              source={{ html: payhereHtml, baseUrl: API_BASE }}
              originWhitelist={['*']}
              onNavigationStateChange={(navState) => {
                if (
                  navState.url.includes('/payhere/return') ||
                  navState.url.includes('/payhere/cancel')
                ) {
                  setPayhereHtml(null);
                  refreshAll();
                  Alert.alert(
                    'PayHere Checkout',
                    navState.url.includes('/payhere/return')
                      ? 'Returned from PayHere Sandbox.'
                      : 'PayHere Sandbox payment was cancelled.',
                  );
                }
              }}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F5' },
  flex1: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E0',
    backgroundColor: '#F7F7F5',
  },
  brand: { fontSize: 20, fontWeight: '700', color: '#111214' },
  outlineBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D4D4CE',
    backgroundColor: '#fff',
  },
  outlineBtnText: { fontSize: 12, fontWeight: '600', color: '#111214' },
  bagButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#111214',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  bagButtonText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  searchWrap: { padding: 16, paddingBottom: 8 },
  searchInput: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E5E0',
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 10,
  },
  catRow: { flexDirection: 'row', marginVertical: 4 },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E5E0',
    marginRight: 8,
  },
  catChipActive: { backgroundColor: '#111214', borderColor: '#111214' },
  catText: { fontSize: 13, color: '#64686E', fontWeight: '500' },
  catTextActive: { color: '#fff' },
  listPad: { padding: 16, paddingBottom: 32 },
  gridRow: { gap: 14 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E5E0',
    marginBottom: 14,
    overflow: 'hidden',
  },
  cardGridItem: { flex: 1 },
  cardImg: { width: '100%', height: 200, backgroundColor: '#EFEFED' },
  pdpImg: {
    width: '100%',
    height: 240,
    borderRadius: 16,
    marginBottom: 16,
    backgroundColor: '#EFEFED',
  },
  cardBody: { padding: 14 },
  metaText: { fontSize: 12, color: '#64686E', marginBottom: 4 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#111214', marginBottom: 6 },
  descText: { fontSize: 14, color: '#64686E', lineHeight: 20, marginVertical: 10 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  priceText: { fontSize: 15, fontWeight: '700', color: '#111214' },
  addBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F7F7F5',
    borderWidth: 1,
    borderColor: '#D4D4CE',
  },
  addBtnText: { fontSize: 12, fontWeight: '600', color: '#111214' },
  pageTitle: { fontSize: 22, fontWeight: '700', color: '#111214', marginBottom: 12 },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E5E0',
    marginBottom: 10,
  },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepperBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F7F7F5',
    borderWidth: 1,
    borderColor: '#E5E5E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperTxt: { fontSize: 16, fontWeight: '700', color: '#111214' },
  qtyVal: { fontSize: 14, fontWeight: '600', minWidth: 18, textAlign: 'center' },
  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E5E0',
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 10,
  },
  methodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 8 },
  methodBtn: {
    flex: 1,
    minWidth: 130,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E5E0',
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  methodActive: { backgroundColor: '#1D4ED8', borderColor: '#1D4ED8' },
  methodText: { fontSize: 13, fontWeight: '600', color: '#111214' },
  methodActiveText: { fontSize: 13, fontWeight: '600', color: '#fff' },
  primaryCta: {
    backgroundColor: '#1D4ED8',
    borderRadius: 12,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  primaryCtaText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  bottomBar: {
    height: 58,
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#E5E5E0',
    backgroundColor: '#fff',
  },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabLabel: { fontSize: 11, color: '#64686E', fontWeight: '500' },
});
