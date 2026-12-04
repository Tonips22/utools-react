import { lazy, Suspense, useSyncExternalStore } from "react";
import { isToasterRequested, subscribeToaster } from "@/lib/toast";

const Toaster = lazy(() => import("./Toaster"));

/** Monta el <Toaster> (y descarga sonner) solo cuando la app pide su primer aviso. */
export default function LazyToaster() {
  const requested = useSyncExternalStore(subscribeToaster, isToasterRequested, () => false);
  if (!requested) return null;
  return (
    <Suspense fallback={null}>
      <Toaster />
    </Suspense>
  );
}
