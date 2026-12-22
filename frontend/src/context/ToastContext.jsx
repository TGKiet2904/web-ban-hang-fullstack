import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';

const ToastContext = createContext(null);
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback(id => setToasts(current => current.filter(toast => toast.id !== id)), []);
  const notify = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts(current => [...current, { id, message, type }]);
    window.setTimeout(() => dismiss(id), 3200);
  }, [dismiss]);
  return <ToastContext.Provider value={notify}>
    {children}
    <div className="toast-stack" aria-live="polite">
      {toasts.map(toast => <div className={`toast ${toast.type}`} key={toast.id} role="status">
        {toast.type === 'error' ? <XCircle size={18}/> : <CheckCircle2 size={18}/>}
        <span>{toast.message}</span>
        <button aria-label="Đóng thông báo" onClick={() => dismiss(toast.id)}><X size={16}/></button>
      </div>)}
    </div>
  </ToastContext.Provider>;
}
export const useToast = () => useContext(ToastContext);
