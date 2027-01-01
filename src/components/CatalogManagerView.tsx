import { ImagePlus, Pencil, Plus, Trash2, UploadCloud, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { api, formatLkr } from '../api/client.ts';
import type { Product, ProductCategory } from '../types.ts';
import { ProductImage } from './ProductImage.tsx';

const CATEGORIES: ProductCategory[] = [
  'Audio',
  'Desk & Tech',
  'Wearables',
  'Carry',
  'Lifestyle',
];

interface CatalogManagerViewProps {
  products: Product[];
  onProductCreated: (product: Product) => void;
  onProductUpdated: (product: Product) => void;
  onProductDeleted: (id: string) => void;
}

export function CatalogManagerView({
  products,
  onProductCreated,
  onProductUpdated,
  onProductDeleted,
}: CatalogManagerViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('Noviq Studio');
  const [category, setCategory] = useState<ProductCategory>('Desk & Tech');
  const [priceLkr, setPriceLkr] = useState('18500');
  const [stock, setStock] = useState('12');
  const [description, setDescription] = useState('');
  const [uploadedImagePath, setUploadedImagePath] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setBrand('Noviq Studio');
    setCategory('Desk & Tech');
    setPriceLkr('18500');
    setStock('12');
    setDescription('');
    setUploadedImagePath('');
    setUploadedFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const startEdit = (product: Product) => {
    setEditingId(product.id);
    setTitle(product.title);
    setBrand(product.brand);
    setCategory(product.category);
    setPriceLkr(String(product.priceLkr));
    setStock(String(product.stock));
    setDescription(product.description);
    setUploadedImagePath(product.imageUrl);
    setUploadedFileName(product.imageUrl ? 'Current product image' : '');
    setErrorMsg(null);
    setSuccessMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Please choose a PNG, JPG, or WEBP image file.');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setErrorMsg('Image file must be smaller than 2.5 MB.');
      return;
    }

    setUploadingImage(true);
    try {
      const { imageUrl } = await api.uploadProductImage(file);
      setUploadedImagePath(imageUrl);
      setUploadedFileName(file.name);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (editingId) {
        const { product } = await api.updateProduct(editingId, {
          title,
          brand,
          category,
          priceLkr: Number(priceLkr),
          stock: Number(stock),
          description,
          imageUrl: uploadedImagePath || undefined,
        });
        onProductUpdated(product);
        setSuccessMsg(`Updated "${product.title}" in backend inventory.`);
        resetForm();
      } else {
        const { product } = await api.createProduct({
          title,
          brand,
          category,
          priceLkr: Number(priceLkr),
          stock: Number(stock),
          description,
          imageUrl: uploadedImagePath || undefined,
          variants: ['Standard Edition', 'Matte Black'],
        });
        onProductCreated(product);
        setSuccessMsg(`Created "${product.title}" via POST /api/products.`);
        resetForm();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (product: Product) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await api.deleteProduct(product.id);
      onProductDeleted(product.id);
      if (editingId === product.id) resetForm();
      setSuccessMsg(`Deleted "${product.title}" via DELETE /api/products/${product.id}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete product.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#111214]/[0.08] pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111214]">
          Admin Catalog Inventory CRUD
        </h1>
        <p className="text-sm text-[#64686E] mt-1">
          Create, upload product images, update, and delete store items directly through the Express REST API.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form */}
        <motion.form
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-[#111214]/[0.08] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#111214]">
              {editingId ? 'Update Existing Product' : 'Create New Product'}
            </h2>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-[#64686E] hover:text-[#111214] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            ) : null}
          </div>

          {errorMsg ? (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          ) : null}
          {successMsg ? (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {successMsg}
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-medium text-[#111214] mb-1">Product Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Noviq 65W GaN Travel Charger"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111214] mb-1">Brand</label>
              <input
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111214] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#111214]/15 text-sm bg-white focus:outline-none focus:border-[#1D4ED8]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111214] mb-1">Price (LKR)</label>
              <input
                required
                type="number"
                min={1}
                value={priceLkr}
                onChange={(e) => setPriceLkr(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 font-mono-nums text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111214] mb-1">Stock Qty</label>
              <input
                required
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 font-mono-nums text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111214] mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Material details, battery specs, or dimensions..."
              className="w-full p-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          {/* Product Image File Upload (No URL Input) */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#111214]">
              Product Image Upload (PNG, JPG, WEBP · Max 2.5 MB)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="sr-only"
              id="product-image-upload"
            />
            <div className="flex items-center gap-3 p-3 rounded-xl border border-dashed border-[#111214]/20 bg-[#F7F7F5]">
              <div className="w-16 h-12 rounded-lg overflow-hidden bg-white border border-[#111214]/[0.08] shrink-0 flex items-center justify-center">
                {uploadedImagePath ? (
                  <ProductImage
                    src={uploadedImagePath}
                    alt="Uploaded preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImagePlus className="w-5 h-5 text-[#64686E]" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-[#111214] truncate">
                  {uploadingImage
                    ? 'Uploading image...'
                    : uploadedFileName || 'No image selected yet'}
                </p>
                <p className="text-[11px] text-[#64686E]">
                  Stored directly on the Express server
                </p>
              </div>

              <label
                htmlFor="product-image-upload"
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-[#111214]/15 text-xs font-medium text-[#111214] inline-flex items-center gap-1.5 hover:border-[#1D4ED8] cursor-pointer shrink-0"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>{uploadedImagePath ? 'Change' : 'Choose File'}</span>
              </label>
            </div>
          </div>

          <motion.button
            type="submit"
            whileTap={{ scale: 0.98 }}
            disabled={submitting || uploadingImage}
            className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {submitting
                ? 'Saving...'
                : editingId
                  ? 'Save Product Changes'
                  : 'Create Product'}
            </span>
          </motion.button>
        </motion.form>

        {/* Product List */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#111214]/[0.08] divide-y divide-[#111214]/[0.06]">
          <AnimatePresence initial={false}>
            {products.map((product) => (
              <motion.div
                key={product.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.2 }}
                className="p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-16 h-12 rounded-xl overflow-hidden bg-[#EFEFED] shrink-0 border border-[#111214]/[0.06]">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.title}
                      title={product.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111214] truncate">{product.title}</p>
                    <p className="text-xs text-[#64686E]">
                      {product.category} ·{' '}
                      <span className="font-mono-nums">{formatLkr(product.priceLkr)}</span> ·{' '}
                      <span className="font-mono-nums">{product.stock}</span> in stock
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(product)}
                    aria-label={`Edit ${product.title}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#64686E] hover:text-[#1D4ED8] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(product)}
                    aria-label={`Delete ${product.title}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#64686E] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
