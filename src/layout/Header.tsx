import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { LayoutDashboard, LogIn, LogOut, ShieldUser, Star, User as UserIcon } from "lucide-react";
import { logout, useAuthStore, useIsAdmin } from "@/features/auth/authStore";
import Avatar from "@/ui/Avatar";
import { Glow, buttonClasses } from "@/ui/Button";
import ConfirmDialog from "@/ui/ConfirmDialog";
import Menu from "@/ui/Menu";

const pill = `${buttonClasses} text-sm font-medium`;
const menuItem = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left cursor-pointer transition-colors";

type HeaderProps = {
  /** Buscador que aparece en el header en modo compacto */
  search?: ReactNode;
  /** Modo compacto: fondo difuminado y buscador visible (al salir el hero de la pantalla) */
  compact?: boolean;
};

export default function Header({ search, compact = false }: HeaderProps) {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);

  return (
    <header
      data-compact={compact || undefined}
      className={`fixed inset-x-0 top-0 z-20 flex items-center gap-4 px-4 md:px-8 transition-[background-color,border-color,padding] duration-300 border-b ${
        compact ? "py-2.5 bg-bg/75 backdrop-blur-md border-white/5" : "py-4 bg-transparent border-transparent"
      }`}
    >
      <Link to="/" aria-label="Utools home" className="shrink-0 hover:scale-105 active:scale-95 transition-transform duration-200 ease-in-out">
        <img src="/utools-logo.webp" alt="Utools" width="96" height="24" className="w-20 md:w-24 h-auto" />
      </Link>

      {/* El buscador entra deslizándose al compactarse; fuera de ese modo no es enfocable (inert) */}
      <div className="flex min-w-0 flex-1 justify-center">
        {search && (
          <div
            inert={!compact}
            className={`w-full max-w-md transition-[opacity,transform] duration-300 ease-out ${compact ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2 pointer-events-none"}`}
          >
            {search}
          </div>
        )}
      </div>

      <nav className="flex shrink-0 items-center gap-3">
        <a
          href="https://github.com/Tonips22/utools-react"
          target="_blank"
          rel="noreferrer"
          data-cursor="primary"
          aria-label="Star on GitHub"
          className={`hidden lg:flex ${pill.replace(/^flex /, "")}`}
        >
          <Star size={18} className="fill-[#eab308] text-[#eab308]" aria-hidden="true" />
          {!compact && "Star on GitHub"}
          <Glow />
        </a>

        {user ? (
          <Menu
            position="right"
            width="w-56"
            customButton={
              <button
                type="button"
                aria-label="Account menu"
                className="size-10 rounded-full overflow-hidden ring-2 ring-offset-2 ring-offset-bg ring-white/20 cursor-pointer hover:scale-105 active:scale-95 transition-transform duration-200 ease-in-out"
              >
                <Avatar user={user} size={40} className="w-full h-full" />
              </button>
            }
          >
            <div className="px-3 py-2">
              <p className="text-xs text-white/60">Signed in as</p>
              <p className="text-sm truncate">{user.user_metadata.name || user.email}</p>
            </div>
            <hr className="border-white/10" />
            <button type="button" onClick={() => navigate("/dashboard/my-posts")} className={`${menuItem} text-white/80 hover:bg-white/8 hover:text-white`}>
              <LayoutDashboard size={16} /> My posts
            </button>
            {isAdmin && (
              <button type="button" onClick={() => navigate("/dashboard/admin")} className={`${menuItem} text-white/80 hover:bg-white/8 hover:text-white`}>
                <ShieldUser size={16} /> Admin
              </button>
            )}
            <button type="button" onClick={() => navigate("/dashboard/profile")} className={`${menuItem} text-white/80 hover:bg-white/8 hover:text-white`}>
              <UserIcon size={16} /> Profile
            </button>
            <button type="button" onClick={() => setConfirmLogout(true)} className={`${menuItem} text-red-400 hover:bg-red-500/10 hover:text-red-300`}>
              <LogOut size={16} /> Sign out
            </button>
          </Menu>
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

      <ConfirmDialog
        isOpen={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={() => void logout()}
        title="Sign out"
        message="Are you sure you want to sign out?"
        confirmText="Sign out"
        danger
      />
    </header>
  );
}
