import { createContext, useContext, useEffect, useState } from 'react';

const FavoriteContext = createContext(null);
function readFavorites() {
  try {
    const stored = JSON.parse(localStorage.getItem('novaFavorites') || '[]');
    return Array.isArray(stored) ? stored.filter(item => item && typeof item === 'object') : [];
  }
  catch { return []; }
}
export function FavoriteProvider({ children }) {
  const [favorites, setFavorites] = useState(readFavorites);
  useEffect(() => localStorage.setItem('novaFavorites', JSON.stringify(favorites)), [favorites]);
  function toggle(product) {
    const added = !favorites.some(item => item._id === product._id);
    setFavorites(current => added
      ? [...current, product]
      : current.filter(item => item._id !== product._id));
    return added;
  }
  return <FavoriteContext.Provider value={{ favorites, toggle }}>{children}</FavoriteContext.Provider>;
}
export const useFavorites = () => useContext(FavoriteContext);
