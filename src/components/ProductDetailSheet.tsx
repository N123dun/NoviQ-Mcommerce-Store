import { Check, Minus, Plus, Star, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { formatLkr } from '../api/client.ts';
import type { Product } from '../types.ts';
import { ProductImage } from './ProductImage.tsx';

interface ProductDetailSheetProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, variant: string, quantity: number) => Promise<void>;
}

export function ProductDetailSheet({
  product,
  onClose,
  onAddToCart,
}: ProductDetailSheetProps) {
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.variants[0] || 'Standard');
      setQuantity(1);
    }
  }, [product]);

  const maxQty = product ? Math.max(1, product.stock) : 1;
  const outOfStock = product ? product.stock <= 0 : false;

  const handleAdd = async () => {
    if (!product || outOfStock || submitting) return;
    setSubmitting(true);
    try {
      await onAddToCart(product, selectedVariant || product.variants[0] || 'Standard', quantity);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {product ? (
        <motion.div
          key="pdp-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdp-title"
          onClick={onClose}
        >
          <motion.div
            key="pdp-sheet"
            initial={{ opacity: 0, y: 36, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="w-full sm:max-w-3xl bg-white rounded-t-3xl sm:rounded-2xl border border-[#111214]/[0.08] max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden w-10 h-1.5 bg-[#111214]/20 rounded-full mx-auto mt-3" />

            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-5 sm:px-6 py-4 border-b border-[#111214]/[0.08] flex items-center justify-between">
              <span className="text-xs font-medium text-[#64686E]">
                {product.brand} · {product.category}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product details"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#64686E] hover:text-[#111214] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-6 rounded-2xl overflow-hidden bg-[#EFEFED] aspect-[4/3] border border-[#111214]/[0.06]">
                <ProductImage
                  src={product.imageUrl}
                  alt={product.title}
                  title={product.title}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="md:col-span-6 space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#64686E]">
                    <span className="inline-flex items-center gap-1 text-[#111214] font-medium">
                      <Star className="w-3.5 h-3.5 fill-[#111214]" />
                      <span className="font-mono-nums">{product.rating.toFixed(1)}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{product.reviewCount} verified reviews</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        outOfStock ? 'text-red-700 font-medium' : 'text-emerald-700 font-medium'
                      }
                    >
                      {outOfStock ? 'Out of stock' : `${product.stock} available`}
                    </span>
                  </div>

                  <h2 id="pdp-title" className="font-display text-2xl font-bold text-[#111214]">
                    {product.title}
                  </h2>

                  <p className="font-mono-nums text-xl font-semibold text-[#111214]">
                    {formatLkr(product.priceLkr)}
                  </p>
                </div>

                <p className="text-sm text-[#64686E] leading-relaxed">{product.description}</p>

                {/* Variants */}
                {product.variants.length > 0 ? (
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-[#111214]">
                      Finish / Edition
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {product.variants.map((variant) => {
                        const active = selectedVariant === variant;
                        return (
                          <motion.button
                            key={variant}
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            onClick={() => setSelectedVariant(variant)}
                            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#111214] text-white border-[#111214]'
                                : 'bg-white text-[#111214] border-[#111214]/15 hover:border-[#111214]'
                            }`}
                          >
                            {variant}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {/* Specs */}
                {product.specs.length > 0 ? (
                  <ul className="space-y-1.5 pt-2 border-t border-[#111214]/[0.06]">
                    {product.specs.map((spec) => (
                      <li key={spec} className="flex items-center gap-2 text-xs text-[#64686E]">
                        <Check className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {/* Contiguous Quantity + Add CTA */}
                <div className="pt-3 flex items-center gap-3">
                  <div className="inline-flex items-center rounded-xl border border-[#111214]/15 bg-[#F7F7F5]">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#111214] disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-mono-nums text-sm font-semibold w-8 text-center">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={quantity >= maxQty || outOfStock}
                      onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#111214] disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={outOfStock || submitting}
                    onClick={handleAdd}
                    className="flex-1 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {outOfStock
                      ? 'Out of Stock'
                      : submitting
                        ? 'Adding...'
                        : `Add to Bag · ${formatLkr(product.priceLkr * quantity)}`}
                  </motion.button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
