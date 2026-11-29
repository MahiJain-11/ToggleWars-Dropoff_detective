import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { computeCartSummary } from '../utils/formatters.js';

const CART_STORAGE_KEY = 'ecom_ab_cart_v1';
const CartContext = createContext(null);

function loadInitialCart() {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadInitialCart);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const addItem = (product, quantity = 1, { openDrawer = true } = {}) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.id === product.id ? { ...i, quantity: Math.min(20, i.quantity + quantity) } : i
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          slug: product.slug,
          name: product.name,
          price_cents: product.price_cents,
          currency: product.currency || 'INR',
          image_url: product.image_url,
          category: product.category,
          quantity: Math.min(20, Math.max(1, quantity))
        }
      ];
    });
    if (openDrawer) {
      setIsDrawerOpen(true);
    }
  };

  const updateQuantity = (productId, nextQty) => {
    if (nextQty <= 0) {
      removeItem(productId);
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.id === productId ? { ...item, quantity: Math.min(20, nextQty) } : item
      )
    );
  };

  const removeItem = (productId) => {
    setItems((prev) => prev.filter((item) => item.id !== productId));
  };

  const clearCart = () => {
    setItems([]);
  };

  const summary = useMemo(() => computeCartSummary(items), [items]);

  const value = useMemo(
    () => ({
      items,
      summary,
      isDrawerOpen,
      openDrawer: () => setIsDrawerOpen(true),
      closeDrawer: () => setIsDrawerOpen(false),
      addItem,
      updateQuantity,
      removeItem,
      clearCart
    }),
    [items, summary, isDrawerOpen]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
