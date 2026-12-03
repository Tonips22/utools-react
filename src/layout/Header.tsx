import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Bookmark, LogIn, LogOut, Plus, ShieldUser, Star, User as UserIcon } from "lucide-react";
import { logout, useAuthStore, useIsAdmin } from "@/features/auth/authStore";
import Avatar from "@/ui/Avatar";
import Button, { Glow, buttonClasses } from "@/ui/Button";
import ConfirmDialog from "@/ui/ConfirmDialog";
import Menu from "@/ui/Menu";
import { usePendingCount } from "@/features/admin/pendingCount";

const pill = `${buttonClasses} text-sm font-medium`;
const menuItem = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left cursor-pointer transition-colors";

// Acciones arriba a la derecha de la primera vista. No es fijo ni sticky: se va con el scroll.
export default function Header() {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const pending = usePendingCount().data ?? 0;

  // La franja del header ocupa todo el ancho: solo sus botones reciben clics, para no tapar
  // lo que haya debajo (p. ej. "← Utools" en /submit o /account). El diálogo va fuera del
  // <header> porque pointer-events se hereda.
  return (
    <>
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
            <Menu
              position="right"
              width="w-56"
              customButton={
                <button
                  type="button"
                  data-cursor="primary"
                  aria-label={pending > 0 ? `Account menu (${pending} posts waiting for review)` : "Account menu"}
                  className="relative size-10 rounded-full ring-2 ring-offset-2 ring-offset-bg ring-white/20 cursor-pointer hover:scale-105 active:scale-95 transition-transform duration-200 ease-in-out"
                >
                  <span className="block size-full overflow-hidden rounded-full">
                    <Avatar user={user} size={40} className="w-full h-full" />
                  </span>
                  {pending > 0 && (
                    <span aria-hidden="true" className="absolute -right-1 -top-1 size-3.5 rounded-full border-2 border-bg bg-gradient-to-r from-light-blue via-purple to-pink" />
                  )}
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
              <button type="button" onClick={() => navigate("/account")} className={`${menuItem} text-white/80 hover:bg-white/8 hover:text-white`}>
                <UserIcon size={16} /> My account
              </button>
              <button type="button" onClick={() => navigate("/?saved=1")} className={`${menuItem} text-white/80 hover:bg-white/8 hover:text-white`}>
                <Bookmark size={16} /> Saved
              </button>
              {isAdmin && (
                <button type="button" onClick={() => navigate("/admin")} className={`${menuItem} text-white/80 hover:bg-white/8 hover:text-white`}>
                  <ShieldUser size={16} /> Admin
                  {pending > 0 && <span className="ml-auto rounded-full bg-pink/20 px-1.5 text-xs text-pink">{pending}</span>}
                </button>
              )}
              <hr className="border-white/10" />
              <Button variant="danger" onClick={() => setConfirmLogout(true)} className="w-full justify-start rounded-lg! px-3! text-sm text-red-400">
                <LogOut size={16} /> Sign out
              </Button>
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
      </header>

      <ConfirmDialog
        isOpen={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={() => void logout()}
        title="Sign out"
        message="Are you sure you want to sign out?"
        confirmText="Sign out"
        danger
      />
    </>
  );
}
