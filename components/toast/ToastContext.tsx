"use client";

import { createContext, useContext, useCallback, useState } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";

type ToastType = "success" | "error" | "info";

type Toast = {
  id: number;
  type: ToastType;
  title: string;
  description?: string;
};

type ToastContextType = {
  showToast: (toast: Omit<Toast, "id">) => void;
};

const ToastContext = createContext<ToastContextType | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((toast: Omit<Toast, "id">) => {
    const id = Date.now();
    setToasts((prev) => [...prev, { ...toast, id }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      <div
        className="fixed top-5 right-5 z-[60] space-y-3"
        role="status"
        aria-live="polite"
      >
        {toasts.map((t) => {
          const Icon = t.type === "success" ? CheckCircle2 : t.type === "error" ? AlertCircle : Info;
          return (
            <div
              key={t.id}
              className="relative flex w-80 gap-3 overflow-hidden rounded-2xl border border-line bg-surface p-4 pl-5 text-ink shadow-pop animate-slideUp"
            >
              <span
                aria-hidden
                className={`absolute inset-y-0 left-0 w-1 ${
                  t.type === "error" ? "bg-accent-red" : "bg-brand"
                }`}
              />
              <Icon
                aria-hidden
                className={`mt-0.5 size-5 shrink-0 ${
                  t.type === "error" ? "text-accent-red" : "text-brand-ink"
                }`}
              />
              <div className="min-w-0">
                <p className="font-bold">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-sm text-ink-2">{t.description}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
