import { lazy, Suspense, useEffect, useState } from "react";

// Extras que no hacen falta para la primera vista: se descargan cuando el navegador está libre.
const Analytics = lazy(() => import("@vercel/analytics/react").then((m) => ({ default: m.Analytics })));
// El cursor personalizado solo tiene sentido con ratón (en táctil ni se descarga).
const Cursor = lazy(() => import("@/ui/Cursor"));
const hasFinePointer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

function useIdle() {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    // Safari no tiene requestIdleCallback: un setTimeout corto hace lo mismo tras el primer pintado
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(() => setIdle(true), { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(() => setIdle(true), 200);
    return () => clearTimeout(id);
  }, []);
  return idle;
}

export default function IdleExtras() {
  const idle = useIdle();
  if (!idle) return null;
  return (
    <Suspense fallback={null}>
      {hasFinePointer() && <Cursor />}
      <Analytics />
    </Suspense>
  );
}
