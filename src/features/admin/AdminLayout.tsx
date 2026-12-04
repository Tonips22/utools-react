import { Suspense } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { ArrowLeft } from "lucide-react";
import Header from "@/layout/Header";
import { usePendingCount } from "./pendingCount";

const tab = ({ isActive }: { isActive: boolean }) =>
  `relative flex items-center gap-1.5 px-1 pb-3 text-sm transition-colors ${
    isActive
      ? "text-white after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-gradient-to-r after:from-light-blue after:via-purple after:to-pink"
      : "text-white/60 hover:text-white"
  }`;

// Marco del panel: cabecera, pestañas y la sección activa. El acceso lo protege <RequireAuth admin>.
export default function AdminLayout() {
  const pending = usePendingCount().data ?? 0;

  return (
    <div className="relative min-h-svh">
      <title>Admin | Utools</title>
      <Header />
      <div className="px-4 py-4 md:px-8">
        <Link to="/" className="inline-flex h-10 items-center gap-2 font-primary text-2xl hover:opacity-80 transition-opacity">
          <ArrowLeft size={18} aria-hidden="true" /> Utools
        </Link>
      </div>
      <div className="mx-auto w-full max-w-6xl px-4 pt-6 pb-20 md:px-8">
        <h1 className="font-primary text-5xl md:text-6xl">Admin</h1>
        <nav aria-label="Admin sections" className="mt-6 mb-8 flex gap-6 border-b border-white/10">
          <NavLink to="/admin" end className={tab}>
            Queue
            {pending > 0 && <span className="rounded-full bg-pink/20 px-1.5 text-xs text-pink">{pending}</span>}
          </NavLink>
          <NavLink to="/admin/posts" className={tab}>
            Posts
          </NavLink>
          <NavLink to="/admin/categories" className={tab}>
            Categories
          </NavLink>
          <NavLink to="/admin/users" className={tab}>
            Users
          </NavLink>
        </nav>
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white/[0.04]" aria-busy="true" />}>
          <Outlet />
        </Suspense>
      </div>
    </div>
  );
}
