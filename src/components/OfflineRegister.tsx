"use client";

import { useEffect } from "react";
import { flushOfflineQueue } from "@/lib/offline-queue";

export function OfflineRegister() {
  useEffect(() => {
    const indicator = document.getElementById("offline-indicator");
    const updateStatus = () => {
      if (indicator) {
        if (navigator.onLine) {
          indicator.classList.add("hidden");
        } else {
          indicator.classList.remove("hidden");
        }
      }
      if (navigator.onLine) {
        void flushOfflineQueue();
      }
    };

    updateStatus();
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Service worker registration failed silently in unsupported contexts
      });
    }

    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);

  return null;
}

