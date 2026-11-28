import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, AlertCircle, Info, X, AlertTriangle } from 'lucide-react';

export interface ToastItemData {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title?: string;
  message: string;
}

export interface ToastContextType {
  showToast: (messageOrObj: any, type?: 'success' | 'error' | 'warning' | 'info', title?: string) => string;
  removeToast: (id: string) => void;
  notify: (messageOrObj: any, type?: 'success' | 'error' | 'warning' | 'info', title?: string) => string;
}

export const ToastContext = createContext<ToastContextType | null>(null);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

const toastVariants = {
  initial: { opacity: 0, y: 25, scale: 0.95 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, scale: 0.9, y: 10, transition: { duration: 0.2 } },
};

const icons = {
  success: Check,
  error: AlertCircle,
  info: Info,
  warning: AlertTriangle,
};

const colors = {
  success: {
    bg: 'bg-white',
    border: 'border-green-100',
    iconBg: 'bg-green-100',
    iconColor: 'text-green-600',
    titleColor: 'text-gray-800',
    textColor: 'text-green-700',
    hex: {
      bg: '#ffffff',
      border: '#dcfce7',
      iconBg: '#dcfce7',
      iconColor: '#16a34a',
      titleColor: '#1f2937',
      textColor: '#15803d',
    },
  },
  error: {
    bg: 'bg-white',
    border: 'border-red-100',
    iconBg: 'bg-red-100',
    iconColor: 'text-red-600',
    titleColor: 'text-gray-800',
    textColor: 'text-red-700',
    hex: {
      bg: '#ffffff',
      border: '#fee2e2',
      iconBg: '#fee2e2',
      iconColor: '#dc2626',
      titleColor: '#1f2937',
      textColor: '#b91c1c',
    },
  },
  info: {
    bg: 'bg-white',
    border: 'border-blue-100',
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-600',
    titleColor: 'text-gray-800',
    textColor: 'text-blue-700',
    hex: {
      bg: '#ffffff',
      border: '#dbeafe',
      iconBg: '#dbeafe',
      iconColor: '#2563eb',
      titleColor: '#1f2937',
      textColor: '#1d4ed8',
    },
  },
  warning: {
    bg: 'bg-white',
    border: 'border-orange-100',
    iconBg: 'bg-orange-100',
    iconColor: 'text-orange-600',
    titleColor: 'text-gray-800',
    textColor: 'text-orange-700',
    hex: {
      bg: '#ffffff',
      border: '#ffedd5',
      iconBg: '#ffedd5',
      iconColor: '#ea580c',
      titleColor: '#1f2937',
      textColor: '#c2410c',
    },
  },
};

const ToastItem: React.FC<ToastItemData & { onClose: (id: string) => void }> = ({
  id,
  type,
  title,
  message,
  onClose,
}) => {
  const Icon = icons[type] || Info;
  const style = colors[type] || colors.info;

  return (
    <motion.div
      layout
      variants={toastVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={`${style.bg} ${style.border} border shadow-lg rounded-3xl p-4 flex items-center gap-4 min-w-[320px] max-w-md pointer-events-auto`}
      style={{
        backgroundColor: style.hex.bg,
        borderColor: style.hex.border,
        borderWidth: '1px',
        borderStyle: 'solid',
        borderRadius: '24px',
        padding: '16px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        minWidth: '320px',
        maxWidth: '440px',
        boxShadow: '0 20px 45px -10px rgba(15, 23, 42, 0.22), 0 6px 16px rgba(0, 0, 0, 0.08)',
        pointerEvents: 'auto',
      }}
    >
      <div
        className={`${style.iconBg} p-2 rounded-full shrink-0 flex items-center justify-center`}
        style={{
          backgroundColor: style.hex.iconBg,
          borderRadius: '9999px',
          padding: '8px',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '40px',
          height: '40px',
        }}
      >
        <Icon size={24} className={style.iconColor} style={{ color: style.hex.iconColor }} />
      </div>
      <div className="flex-1 min-w-0" style={{ flex: 1, minWidth: 0 }}>
        {title && (
          <h4
            className={`font-semibold ${style.titleColor} text-sm`}
            style={{
              fontWeight: 600,
              color: style.hex.titleColor,
              fontSize: '14px',
              margin: '0 0 2px 0',
              lineHeight: 1.25,
            }}
          >
            {title}
          </h4>
        )}
        {message && (
          <p
            className={`text-sm font-medium ${style.textColor}`}
            style={{
              fontWeight: 500,
              color: style.hex.textColor,
              fontSize: '13.5px',
              margin: 0,
              lineHeight: 1.35,
            }}
          >
            {message}
          </p>
        )}
      </div>
      <button
        onClick={() => onClose(id)}
        className="text-gray-400 hover:text-gray-600 transition-colors p-1"
        style={{
          color: '#9ca3af',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          padding: '4px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        type="button"
        aria-label="Close notification"
      >
        <X size={18} />
      </button>
    </motion.div>
  );
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItemData[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (messageOrObj: any, explicitType?: 'success' | 'error' | 'warning' | 'info', explicitTitle?: string) => {
      let message = '';
      let type: 'success' | 'error' | 'warning' | 'info' = 'info';
      let title = explicitTitle;

      if (typeof messageOrObj === 'string') {
        message = messageOrObj;
        if (explicitType) {
          type = explicitType;
        } else {
          const lower = message.toLowerCase();
          if (
            lower.includes('error') ||
            lower.includes('failed') ||
            lower.includes('missing') ||
            lower.includes('invalid') ||
            lower.includes('required') ||
            lower.includes('cannot')
          ) {
            type = 'error';
          } else if (lower.includes('warning') || lower.includes('alert') || lower.includes('please')) {
            type = 'warning';
          } else {
            type = 'success';
          }
        }
      } else if (messageOrObj && typeof messageOrObj === 'object') {
        message = messageOrObj.message || '';
        type = messageOrObj.type || explicitType || 'info';
        title = messageOrObj.title || explicitTitle;
      }

      if (!message) return '';

      const id = Date.now().toString() + Math.random().toString();

      // Auto-generate title if not provided, based on type (Exact same as MedKit)
      let displayTitle = title;
      if (!displayTitle) {
        switch (type) {
          case 'success':
            displayTitle = 'Success';
            break;
          case 'error':
            displayTitle = 'Error';
            break;
          case 'warning':
            displayTitle = 'Warning';
            break;
          case 'info':
            displayTitle = 'Information';
            break;
          default:
            displayTitle = 'Notification';
        }
      }

      setToasts((prev) => [...prev, { id, message, type, title: displayTitle }]);

      // Auto remove after 4.5 seconds
      window.setTimeout(() => {
        removeToast(id);
      }, 4500);

      return id;
    },
    [removeToast],
  );

  // Global window listeners & bindings for 100% universal compatibility
  useEffect(() => {
    const handleGlobalToast = (e: any) => {
      const detail = e.detail;
      if (!detail) return;
      if (typeof detail === 'string') {
        showToast(detail);
      } else if (detail.message) {
        showToast(detail.message, detail.type, detail.title);
      }
    };

    window.addEventListener('garage-toast', handleGlobalToast);
    window.addEventListener('crm-toast', handleGlobalToast);
    window.addEventListener('app-toast', handleGlobalToast);
    window.addEventListener('toast', handleGlobalToast);

    (window as any).showToast = showToast;
    (window as any).setNotice = showToast;
    (window as any).notify = showToast;
    (window as any).toast = showToast;

    return () => {
      window.removeEventListener('garage-toast', handleGlobalToast);
      window.removeEventListener('crm-toast', handleGlobalToast);
      window.removeEventListener('app-toast', handleGlobalToast);
      window.removeEventListener('toast', handleGlobalToast);
    };
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ showToast, removeToast, notify: showToast }}>
      {children}
      {createPortal(
        <div
          id="crm-toast-container"
          className="fixed z-[2147483647] flex flex-col gap-3 pointer-events-none"
          style={{
            position: 'fixed',
            bottom: '48px',
            left: '24px',
            right: 'auto',
            top: 'auto',
            zIndex: 2147483647,
            pointerEvents: 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            alignItems: 'flex-start',
            maxWidth: 'min(440px, calc(100vw - 48px))',
          }}
        >
          <AnimatePresence mode="popLayout">
            {toasts.map((toast) => (
              <ToastItem key={toast.id} {...toast} onClose={removeToast} />
            ))}
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
};
