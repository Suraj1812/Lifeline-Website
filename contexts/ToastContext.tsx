import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, XCircle, AlertTriangle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "warning" | "info";

interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
  // Optional button inside the toast (e.g. "Undo"); clicking it runs onClick and dismisses the toast.
  action?: { label: string; onClick: () => void };
}

interface ToastContextType {
  showToast: (toast: Omit<Toast, "id">) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
  dismiss: (id: string) => void;
  dismissAll: () => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

// A modal <dialog> sits in the browser's top layer and makes the rest of the page inert, so a toast outside it is
// painted underneath and can't be clicked. While one is open, toasts render inside it (see ToastOutlet).
// `bottom` lifts them clear of the dialog's own footer.
interface ToastHost { element: HTMLElement; bottom?: number }
const ToastHostContext = createContext<((host: ToastHost) => () => void) | null>(null);

// Mount inside a modal <dialog>; while `active`, toasts render in it so they stay on top and clickable.
export function ToastOutlet({ active, bottom }: { active: boolean; bottom?: number }) {
  const register = useContext(ToastHostContext);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active || !register || !ref.current) return;
    return register({ element: ref.current, bottom });
  }, [active, register, bottom]);
  return <div ref={ref} style={{ display: "contents" }} />;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}

const icons: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle className="w-5 h-5 text-green-500" />,
  error: <XCircle className="w-5 h-5 text-red-500" />,
  warning: <AlertTriangle className="w-5 h-5 text-amber-500" />,
  info: <Info className="w-5 h-5 text-blue-500" />,
};

const bgColors: Record<ToastType, string> = {
  success: "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800",
  error: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800",
  warning: "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800",
  info: "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [hosts, setHosts] = useState<ToastHost[]>([]);

  const registerHost = useCallback((host: ToastHost) => {
    setHosts((prev) => [...prev, host]);
    return () => setHosts((prev) => prev.filter((item) => item !== host));
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissAll = useCallback(() => {
    setToasts([]);
  }, []);

  const showToast = useCallback(
    (toast: Omit<Toast, "id">) => {
      const id = Math.random().toString(36).substring(2, 9);
      const newToast = { ...toast, id };
      setToasts((prev) => [...prev, newToast]);

      // Auto dismiss after duration (default 5 seconds)
      const duration = toast.duration || 5000;
      setTimeout(() => {
        dismiss(id);
      }, duration);
    },
    [dismiss]
  );

  const success = useCallback(
    (title: string, message?: string) => {
      showToast({ type: "success", title, message });
    },
    [showToast]
  );

  const error = useCallback(
    (title: string, message?: string) => {
      showToast({ type: "error", title, message, duration: 8000 });
    },
    [showToast]
  );

  const warning = useCallback(
    (title: string, message?: string) => {
      showToast({ type: "warning", title, message });
    },
    [showToast]
  );

  const info = useCallback(
    (title: string, message?: string) => {
      showToast({ type: "info", title, message });
    },
    [showToast]
  );

  // The most recently opened dialog that hosts toasts, if any.
  const host = hosts[hosts.length - 1];
  const container = (
      <div data-toast-container="" className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none" style={host?.bottom !== undefined ? { bottom: host.bottom } : undefined}>
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className={`
                pointer-events-auto
                flex items-start gap-3 p-4 rounded-lg border shadow-lg
                ${bgColors[toast.type]}
              `}
            >
              <div className="flex-shrink-0 mt-0.5">{icons[toast.type]}</div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 dark:text-white">
                  {toast.title}
                </p>
                {toast.message && (
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                    {toast.message}
                  </p>
                )}
                {toast.action && (
                  <button
                    type="button"
                    data-toast-action=""
                    onClick={() => { toast.action?.onClick(); dismiss(toast.id); }}
                    className="mt-2 text-sm font-semibold text-brand-primary underline underline-offset-2"
                  >
                    {toast.action.label}
                  </button>
                )}
              </div>
              <button
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="flex-shrink-0 p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded transition-colors"
              >
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
  );

  return (
    <ToastContext.Provider
      value={{ showToast, success, error, warning, info, dismiss, dismissAll }}
    >
      <ToastHostContext.Provider value={registerHost}>{children}</ToastHostContext.Provider>

      {/* Toast Container */}
      {host ? createPortal(container, host.element) : container}
    </ToastContext.Provider>
  );
}
