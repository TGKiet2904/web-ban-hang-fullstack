import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);
const productIdOf = item => typeof item.product === 'string' ? item.product : item.product?._id;
function readGuestCart() {
  try {
    const stored = JSON.parse(localStorage.getItem('guestCart') || '[]');
    return Array.isArray(stored) ? stored.filter(item => item && typeof item === 'object' && item.product) : [];
  } catch {
    return [];
  }
}
export function CartProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState(readGuestCart);
  useEffect(() => {
    if (user) api.get('/cart').then(response => setItems(Array.isArray(response?.data?.items) ? response.data.items.filter(item => item && item.product) : [])).catch(() => setItems([]));
  }, [user]);
  async function add(product, quantity = 1) {
    const next = [...items];
    const index = next.findIndex(i => productIdOf(i) === product._id);
    if (index >= 0) next[index].quantity += quantity;
    else next.push({ product: product._id, quantity });
    const payload = next.map(i => ({ product: productIdOf(i), quantity: i.quantity }));
    if (user) {
      const { data } = await api.put('/cart', { items: payload });
      setItems(data.items || []);
    } else {
      const guestItems = next.map(i => ({ product: typeof i.product === 'string' ? (i.product === product._id ? product : i.product) : i.product, quantity: i.quantity }));
      setItems(guestItems);
      localStorage.setItem('guestCart', JSON.stringify(guestItems));
    }
  }
  async function update(productId, quantity) {
    if (!quantity) return remove(productId);
    if (!user) {
      const next = items.map(i => (productIdOf(i) === productId ? { ...i, quantity } : i));
      setItems(next);
      localStorage.setItem('guestCart', JSON.stringify(next));
      return;
    }
    const payload = items.map(i => ({ product: productIdOf(i), quantity: productIdOf(i) === productId ? quantity : i.quantity }));
    const { data } = await api.put('/cart', { items: payload });
    setItems(data.items || []);
  }
  async function remove(productId) {
    if (!user) {
      const next = items.filter(i => productIdOf(i) !== productId);
      setItems(next);
      localStorage.setItem('guestCart', JSON.stringify(next));
      return;
    }
    const { data } = await api.delete(`/cart/${productId}`);
    setItems(data.items || []);
  }
  return <CartContext.Provider value={{ items, add, update, remove, setItems }}>{children}</CartContext.Provider>;
}
export const useCart = () => useContext(CartContext);
