import { lazy, Suspense } from "react";
import { Link } from "react-router";
import { LogIn, Plus, Star } from "lucide-react";
import { useAuthStore } from "@/features/auth/authStore";
import { Glow, buttonClasses } from "@/ui/Button";

// El menú de la cuenta solo hace falta con sesión: no va en el JS inicial.
const AccountMenu = lazy(() => import("./AccountMenu"));

const pill = `${buttonClasses} text-sm font-medium`;

// Acciones arriba a la derecha de la primera vista. No es fijo ni sticky: se va con el scroll.
export default function Header() {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);

  // La franja del header ocupa todo el ancho: solo sus botones reciben clics, para no tapar
  // lo que haya debajo (p. ej. "← Utools" en /submit o /account).
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-end px-4 py-4 md:px-8">
      <nav className="pointer-events-auto flex shrink-0 items-center gap-3">
        <a
          href="https://github.com/Tonips22/utools-react"
          target="_blank"
          rel="noreferrer"
          data-cursor="primary"
          className={`hidden md:flex ${pill.replace(/^flex /, "")}`}
        >
          <Star size={18} className="fill-[#eab308] text-[#eab308]" aria-hidden="true" />
          Star on GitHub
          <Glow />
        </a>

        {user && (
          <Link to="/submit" data-cursor="primary" aria-label="Add tool" className={pill}>
            <Plus size={18} aria-hidden="true" />
            <span className="hidden sm:inline">Add tool</span>
            <Glow />
          </Link>
        )}

        {user ? (
          // Mientras llega el menú, un hueco del tamaño del avatar (sin saltos)
          <Suspense fallback={<span aria-hidden="true" className="block size-10 rounded-full bg-white/10 ring-2 ring-white/20 ring-offset-2 ring-offset-bg" />}>
            <AccountMenu user={user} />
          </Suspense>
        ) : (
          status === "ready" && (
            <Link to="/login" data-cursor="primary" className={pill}>
              <LogIn size={18} aria-hidden="true" />
              Sign in
              <Glow />
            </Link>
          )
        )}
      </nav>
    </header>
  );
}
