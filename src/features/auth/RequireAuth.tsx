import { useEffect, type ReactNode } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { consumeReturnPath, useAuthStore } from "./authStore";

// Espera a saber quién es el usuario (y su perfil, si hace falta ser admin)
// antes de decidir: así no se redirige por error mientras carga.
export function RequireAuth({ admin = false, children }: { admin?: boolean; children?: ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const location = useLocation();

  if (status === "loading" || (user && admin && profile === undefined)) {
    return <div className="min-h-[50vh]" aria-busy="true" />;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && !profile?.is_admin) return <Navigate to="/" replace />;

  return children ?? <Outlet />;
}

// Tras un login OAuth el proveedor vuelve a "/": si se venía de una página protegida, volver a ella.
export function ReturnAfterLogin() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  useEffect(() => {
    if (!user) return;
    const path = consumeReturnPath();
    if (path) navigate(path, { replace: true });
  }, [user, navigate]);
  return null;
}
