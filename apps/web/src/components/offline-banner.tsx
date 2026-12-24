"use client";

import { useSyncExternalStore } from "react";
import { useT } from "@/i18n/client";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** Shown only while the browser reports no connection. `forceShow` renders it for the state gallery. */
export function OfflineBanner({ forceShow = false }: { forceShow?: boolean }) {
  const t = useT();
  const offline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  );
  if (!offline && !forceShow) return null;
  return (
    <p
      role="status"
      className={`${forceShow ? "" : "sticky top-0 z-50"} border-b-2 border-warn bg-warn-bg px-5 py-3 text-center text-sm font-medium text-warn print:hidden`}
    >
      {t.offline}
    </p>
  );
}
