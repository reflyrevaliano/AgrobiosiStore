import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PRODUCTS } from '@/constants/products';
import type { Product, ProductCategory } from '@/types/product';

const INVENTORY_STORAGE_KEY = '@agrobiostore/inventory_v1';

export interface AddProductInput {
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  unit?: string;
  description?: string;
}

export interface UpdateProductPatch {
  name?: string;
  category?: ProductCategory;
  price?: number;
  stock?: number;
  unit?: string;
  description?: string;
}

interface InventoryContextValue {
  products: Product[];
  isReady: boolean;
  adjustStock: (productId: string, delta: number) => void;
  addProduct: (input: AddProductInput) => Product;
  updateProduct: (productId: string, patch: UpdateProductPatch) => void;
  deleteProduct: (productId: string) => void;
  resetInventory: () => void;
  getProductById: (productId: string) => Product | undefined;
}

const CATEGORY_ICONS: Record<ProductCategory, string> = {
  Benih: '🌱',
  Pupuk: '🧪',
  Alat: '🧰',
  Biosistem: '🌿',
};

const InventoryContext = createContext<InventoryContextValue | undefined>(undefined);

// Antrean penulisan mencegah penimpaan data lama saat Admin menekan tombol stok dengan cepat.
let writeQueue: Promise<void> = Promise.resolve();

function persistProducts(nextProducts: Product[]) {
  writeQueue = writeQueue
    .then(() => AsyncStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(nextProducts)))
    .catch((error: unknown) => {
      console.warn('Gagal menyimpan perubahan stok:', error);
    });
}

function isValidProduct(value: unknown): value is Product {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.category === 'string' &&
    typeof candidate.price === 'number' &&
    Number.isFinite(candidate.price) &&
    typeof candidate.stock === 'number' &&
    Number.isFinite(candidate.stock) &&
    typeof candidate.unit === 'string' &&
    typeof candidate.icon === 'string' &&
    typeof candidate.description === 'string'
  );
}

/**
 * Menggabungkan data tersimpan dengan item katalog bawaan baru (berdasarkan id)
 * agar penambahan produk bawaan di pembaruan kode tetap muncul tanpa menghapus
 * produk buatan Admin maupun perubahan stok sebelumnya.
 */
function mergeWithDefaultProducts(saved: Product[]): Product[] {
  const existingIds = new Set(saved.map((item) => item.id));
  const missingDefaults = PRODUCTS.filter((item) => !existingIds.has(item.id));
  return missingDefaults.length > 0 ? [...saved, ...missingDefaults] : saved;
}

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [isReady, setIsReady] = useState(false);
  const currentRef = useRef<Product[]>(PRODUCTS);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await writeQueue;
        const raw = await AsyncStorage.getItem(INVENTORY_STORAGE_KEY);
        if (!active) return;
        if (raw) {
          const parsed: unknown = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const cleaned = parsed.filter(isValidProduct);
            if (cleaned.length > 0) {
              const merged = mergeWithDefaultProducts(cleaned);
              currentRef.current = merged;
              setProducts(merged);
              if (merged.length !== cleaned.length) {
                persistProducts(merged);
              }
            }
          }
        }
      } catch (error) {
        console.warn('Gagal memuat inventaris lokal:', error);
      } finally {
        if (active) setIsReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const commit = useCallback((updater: (current: Product[]) => Product[]) => {
    const next = updater(currentRef.current);
    currentRef.current = next;
    setProducts(next);
    persistProducts(next);
  }, []);

  const adjustStock = useCallback((productId: string, delta: number) => {
    commit((current) =>
      current.map((item) =>
        item.id === productId
          ? { ...item, stock: Math.max(0, item.stock + delta) }
          : item
      )
    );
  }, [commit]);

  const addProduct = useCallback((input: AddProductInput): Product => {
    const cleanDescription = input.description?.trim()
      || `Produk ${input.category.toLowerCase()} unggulan dari AgrobioStore untuk mendukung produktivitas lahan pertanian.`;

    const newItem: Product = {
      id: `adm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: input.name.trim(),
      category: input.category,
      price: Math.max(0, Math.round(input.price)),
      stock: Math.max(0, Math.round(input.stock)),
      unit: input.unit?.trim() || 'paket',
      icon: CATEGORY_ICONS[input.category],
      description: cleanDescription,
    };
    commit((current) => [newItem, ...current]);
    return newItem;
  }, [commit]);

  const updateProduct = useCallback((productId: string, patch: UpdateProductPatch) => {
    commit((current) =>
      current.map((item) => {
        if (item.id !== productId) return item;
        const nextCategory = patch.category ?? item.category;
        return {
          ...item,
          name: patch.name !== undefined ? patch.name.trim() : item.name,
          category: nextCategory,
          price: patch.price !== undefined ? Math.max(0, Math.round(patch.price)) : item.price,
          stock: patch.stock !== undefined ? Math.max(0, Math.round(patch.stock)) : item.stock,
          unit: patch.unit !== undefined ? (patch.unit.trim() || item.unit) : item.unit,
          description: patch.description !== undefined ? patch.description.trim() : item.description,
          icon: patch.category !== undefined ? CATEGORY_ICONS[nextCategory] : item.icon,
        };
      })
    );
  }, [commit]);

  const deleteProduct = useCallback((productId: string) => {
    commit((current) => current.filter((item) => item.id !== productId));
  }, [commit]);

  const resetInventory = useCallback(() => {
    commit(() => PRODUCTS);
  }, [commit]);

  const getProductById = useCallback(
    (productId: string) => products.find((item) => item.id === productId),
    [products]
  );

  const value = useMemo<InventoryContextValue>(
    () => ({
      products,
      isReady,
      adjustStock,
      addProduct,
      updateProduct,
      deleteProduct,
      resetInventory,
      getProductById,
    }),
    [products, isReady, adjustStock, addProduct, updateProduct, deleteProduct, resetInventory, getProductById]
  );

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
}

export function useInventory() {
  const context = useContext(InventoryContext);
  if (!context) throw new Error('useInventory harus digunakan di dalam InventoryProvider');
  return context;
}
