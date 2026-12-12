"use client";

import { useState, useEffect } from "react";

type ToastVariant = "error" | "info" | "success";

interface Toast {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastOptions {
  message: string;
  variant?: ToastVariant;
  duration?: number;
}

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const MAX_TOASTS = 3;

  // Limitar a 3 notificaciones máximo - remover la más antigua al agregar una nueva
  useEffect(() => {
    if (toasts.length > MAX_TOASTS) {
      const sorted = [...toasts].sort(
        (a, b) => Number(a.id.replace("toast-", "")) - Number(b.id.replace("toast-", "")),
      );
      const toRemove = sorted.slice(0, sorted.length - MAX_TOASTS);
      setToasts((prev) => prev.filter((t) => !toRemove.includes(t)));
    }
  }, [toasts]);

  const toast = ({ message, variant = "error", duration = 4000 }: ToastOptions) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    setToasts((prev) => {
      // Si ya existe una con este mensaje y variante, no la agregamos duplicada
      const exists = prev.some(
        (t) => t.message === message && t.variant === variant,
      );
      if (exists) return prev;

      // Agregar nueva notificación
      const newToasts = [...prev, { id, message, variant }];

      // Limitar a 3 máximo (remover la más antigua)
      if (newToasts.length > MAX_TOASTS) {
        // Ordenar por ID (el más antiguo tiene el ID más bajo)
        const sorted = [...newToasts].sort(
          (a, b) => Number(a.id.replace("toast-", "")) - Number(b.id.replace("toast-", "")),
        );
        // Remover la más antigua (la primera después de ordenar)
        const toRemove = sorted[0];
        setToasts((prev) => prev.filter((t) => t.id !== toRemove.id));
        return sorted.slice(1, MAX_TOASTS);
      }
      return newToasts;
    });

    // Auto-cerrar después del tiempo especificado
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);

    return id;
  };

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return { toast, toasts, dismiss };
}