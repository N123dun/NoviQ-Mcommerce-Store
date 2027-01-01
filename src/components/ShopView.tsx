import { ArrowDownRight, Plus, Search, Star } from 'lucide-react';
import { motion } from 'motion/react';
import { formatLkr } from '../api/client.ts';
import type { Product, ProductCategory } from '../types.ts';
import { ProductImage } from './ProductImage.tsx';

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Audio',
  'Desk & Tech',
  'Wearables',
  'Carry',
  'Lifestyle',
];

interface ShopViewProps {
  products: Product[];
  loading: boolean;
  error: string | null;
  selectedCategory: 'All' | ProductCategory;
  searchQuery: string;
  onCategoryChange: (cat: 'All' | ProductCategory) => void;
  onSearchChange: (q: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  addingProductId: string | null;
}

export function ShopView({
  products,
  loading,
  error,
  selectedCategory,
  searchQuery,
  onCategoryChange,
  onSearchChange,
  onSelectProduct,
  onQuickAdd,
  addingProductId,
}: ShopViewProps) {
  const scrollToCatalog = () => {
    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-10 sm:space-y-14">
      {/* Storefront Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 bg-white rounded-2xl border border-[#111214]/[0.08] p-6 sm:p-8 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#64686E]">
              Colombo Studio Dispatch · 2026 Collection
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight text-[#111214] leading-[1.12] [text-wrap:balance]">
              Precision carry and desktop essentials.
            </h1>
            <p className="text-[15px] text-[#64686E] leading-relaxed max-w-md">
              Engineered everyday hardware, acoustic gear, and modular commuter carry designed for tactile reliability with islandwide dispatch.
            </p>
          </div>

          <div className="pt-8 flex flex-wrap items-center gap-4">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={scrollToCatalog}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#111214] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#1D4ED8] transition-colors cursor-pointer"
            >
              <span>Browse Collection</span>
              <ArrowDownRight className="w-4 h-4" />
            </motion.button>
            <span className="text-xs text-[#64686E] font-medium">
              Free delivery over LKR 25,000
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 rounded-2xl overflow-hidden border border-[#111214]/[0.08] bg-[#EFEFED] aspect-[16/9] lg:aspect-auto lg:min-h-[340px]"
        >
          <ProductImage
            src="/src/assets/images/hero_noviq_desk_1796917097985.jpg"
            alt="Noviq minimalist desk setup featuring wireless ANC headphones, anodized keyboard, and commuter pack"
            title="Noviq Studio Collection"
            className="w-full h-full object-cover transition-transform duration-700 hover:scale-[1.02]"
          />
        </motion.div>
      </section>

      {/* Catalog Filter & Search */}
      <section id="catalog-section" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#111214]/[0.08] pb-5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 md:pb-0">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onCategoryChange(category)}
                  className={`relative min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-white'
                      : 'bg-white text-[#64686E] border border-[#111214]/[0.08] hover:text-[#111214]'
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="shopCategoryPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#111214]"
                    />
                  ) : null}
                  <span className="relative z-10">{category}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#64686E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search gear, audio, bags..."
              aria-label="Search products"
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-white border border-[#111214]/[0.1] text-sm text-[#111214] placeholder:text-[#64686E] transition-colors focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
        </div>

        {/* Error / Loading / Empty / Product Grid */}
        {error ? (
          <div className="bg-white border border-red-200 rounded-2xl p-6 text-sm text-red-700">
            Unable to load catalog: {error}
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-[#111214]/[0.08] overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#EAEAE6]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-[#EAEAE6] rounded" />
                  <div className="h-5 w-48 bg-[#EAEAE6] rounded" />
                  <div className="h-4 w-28 bg-[#EAEAE6] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl border border-[#111214]/[0.08] p-10 text-center space-y-3"
          >
            <p className="font-display text-base font-semibold text-[#111214]">
              No matching products found
            </p>
            <p className="text-sm text-[#64686E]">
              Try clearing your search filter or switching back to All categories.
            </p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                onCategoryChange('All');
                onSearchChange('');
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#111214] text-white text-sm font-medium cursor-pointer"
            >
              Reset Filters
            </motion.button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product, index) => {
              const outOfStock = product.stock <= 0;
              const isAdding = addingProductId === product.id;

              return (
                <motion.article
                  key={product.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.28,
                    delay: Math.min(index * 0.04, 0.24),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{ y: -3 }}
                  className="group bg-white rounded-2xl border border-[#111214]/[0.08] overflow-hidden flex flex-col transition-shadow duration-200 hover:shadow-[0_14px_30px_-14px_rgba(17,18,20,0.14)]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="relative aspect-[4/3] w-full bg-[#EFEFED] overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                  >
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.title}
                      title={product.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    {product.badge ? (
                      <span className="absolute top-3 left-3 px-2.5 py-0.5 bg-white/92 backdrop-blur-sm text-[11px] font-medium text-[#111214] rounded-md">
                        {product.badge}
                      </span>
                    ) : null}
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#64686E]">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3 h-3 fill-[#111214] text-[#111214]" />
                          <span className="font-mono-nums">{product.rating.toFixed(1)}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={outOfStock ? 'text-red-700 font-medium' : ''}>
                          {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-left block w-full cursor-pointer"
                      >
                        <h2 className="font-display text-base font-semibold text-[#111214] group-hover:text-[#1D4ED8] transition-colors line-clamp-1">
                          {product.title}
                        </h2>
                      </button>

                      <p className="text-sm text-[#64686E] line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#111214]/[0.06] flex items-center justify-between gap-3">
                      <span className="font-mono-nums text-[15px] font-semibold text-[#111214]">
                        {formatLkr(product.priceLkr)}
                      </span>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        disabled={outOfStock || isAdding}
                        onClick={() => onQuickAdd(product)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F7F7F5] text-[#111214] border border-[#111214]/[0.1] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#111214] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isAdding ? 'Adding...' : 'Add to Bag'}</span>
                      </motion.button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
