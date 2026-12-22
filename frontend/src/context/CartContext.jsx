import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);
export function CartProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState(() => JSON.parse(localStorage.getItem('guestCart') || '[]'));
  useEffect(() => {
    if (user) api.get('/cart').then(r => setItems(r.data.items || [])).catch(() => setItems([]));
  }, [user]);
  async function add(product, quantity = 1) {
    const next = [...items];
    const index = next.findIndex(i => (i.product._id || i.product) === product._id);
    if (index >= 0) next[index].quantity += quantity;
    else next.push({ product: product._id, quantity });
    const payload = next.map(i => ({ product: i.product._id || i.product, quantity: i.quantity }));
    if (user) {
      const { data } = await api.put('/cart', { items: payload });
      setItems(data.items || []);
    } else {
      const guestItems = next.map(i => ({
        product: i.product._id ? i.product : product,
        quantity: i.quantity
      }));
      setItems(guestItems);
      localStorage.setItem('guestCart', JSON.stringify(guestItems));
    }
  }
  async function update(productId, quantity) {
    if (!quantity) return remove(productId);
    if (!user) {
      const next = items.map(i => ((i.product._id || i.product) === productId ? { ...i, quantity } : i));
      setItems(next);
      localStorage.setItem('guestCart', JSON.stringify(next));
      return;
    }
    const payload = items.map(i => ({ product: i.product._id || i.product, quantity: (i.product._id || i.product) === productId ? quantity : i.quantity }));
    const { data } = await api.put('/cart', { items: payload });
    setItems(data.items || []);
  }
  async function remove(productId) {
    if (!user) {
      const next = items.filter(i => (i.product._id || i.product) !== productId);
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
