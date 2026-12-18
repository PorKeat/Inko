"use client";

import { useEffect } from "react";

/** Registers Inko's small offline cache worker in production builds. */
export default function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    // Development runs on the same localhost origin as `pnpm start`. Drop any
    // production worker/caches left behind so stale assets can't be served.
    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((item) => item.unregister())))
        .catch(() => undefined);
      if ("caches" in window) {
        void caches
          .keys()
          .then((keys) => Promise.all(keys.filter((key) => key.startsWith("inko-")).map((key) => caches.delete(key))))
          .catch(() => undefined);
      }
      return;
    }

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((registration) => registration.update())
        .catch(() => {
          // Offline support is an enhancement; the canvas works without it.
        });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
