"use client";

import { useCallback, useRef, useState } from "react";
import type { ToastState, ToastTone } from "../lib/types";

/** Small transient toast state shared by editor actions. */
export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const pushToast = useCallback((message: string, tone: ToastTone = "default") => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  return { toast, pushToast };
}
