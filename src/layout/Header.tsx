import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { LayoutDashboard, LogIn, LogOut, Plus, ShieldUser, Star, User as UserIcon } from "lucide-react";
import { logout, useAuthStore, useIsAdmin } from "@/features/auth/authStore";
import Avatar from "@/ui/Avatar";
import { Glow, buttonClasses } from "@/ui/Button";
import ConfirmDialog from "@/ui/ConfirmDialog";
import Menu from "@/ui/Menu";

const pill = `${buttonClasses} text-sm font-medium`;
const menuItem = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left cursor-pointer transition-colors";

// Acciones arriba a la derecha de la primera vista. No es fijo ni sticky: se va con el scroll.
export default function Header() {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);

  return (
    <header className="absolute inset-x-0 top-0 z-20 flex justify-end px-4 py-4 md:px-8">
      <nav className="flex shrink-0 items-center gap-3">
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
            <button type="button" onClick={() => navigate("/submit")} className={`${menuItem} text-white/80 hover:bg-white/8 hover:text-white`}>
              <Plus size={16} /> Add tool
            </button>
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
