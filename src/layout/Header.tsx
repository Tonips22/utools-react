import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { LayoutDashboard, LogIn, LogOut, ShieldUser, Star, User as UserIcon } from "lucide-react";
import { logout, useAuthStore, useIsAdmin } from "@/features/auth/authStore";
import Avatar from "@/ui/Avatar";
import Button, { Glow, buttonClasses } from "@/ui/Button";
import ConfirmDialog from "@/ui/ConfirmDialog";
import Menu from "@/ui/Menu";

const pill = `${buttonClasses} text-sm font-medium`;

export default function Header() {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);

  return (
    <header className="absolute top-0 left-0 z-20 w-full flex justify-between items-center py-4 px-4 md:px-8">
      <Link to="/" aria-label="Utools home" className="hover:scale-105 active:scale-95 transition-transform duration-200 ease-in-out">
        <img src="/utools-logo.webp" alt="Utools" width="96" height="24" className="w-24 h-auto" />
      </Link>

      <nav className="flex items-center gap-3">
        <a href="https://github.com/Tonips22/utools-react" target="_blank" rel="noreferrer" className={`hidden md:flex ${pill.replace(/^flex /, "")}`}>
          <Star size={18} className="fill-[#eab308] text-[#eab308]" aria-hidden="true" />
          Star on GitHub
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
                className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-offset-2 ring-offset-bg ring-white/20 cursor-pointer hover:scale-105 active:scale-95 transition-transform duration-200 ease-in-out"
              >
                <Avatar user={user} size={40} className="w-full h-full" />
              </button>
            }
          >
            <div className="px-3 py-2">
              <p className="text-xs text-white/70">Signed in as</p>
              <p className="text-sm truncate">{user.user_metadata.name || user.email}</p>
            </div>
            <hr className="border-white/10" />
            <Button onClick={() => navigate("/dashboard/my-posts")} className="w-full text-sm justify-start">
              <LayoutDashboard size={16} /> My posts
            </Button>
            {isAdmin && (
              <Button onClick={() => navigate("/dashboard/admin")} className="w-full text-sm justify-start">
                <ShieldUser size={16} /> Admin
              </Button>
            )}
            <Button onClick={() => navigate("/dashboard/profile")} className="w-full text-sm justify-start">
              <UserIcon size={16} /> Profile
            </Button>
            <Button onClick={() => setConfirmLogout(true)} type="danger" className="w-full text-sm justify-start">
              <LogOut size={16} /> Sign out
            </Button>
          </Menu>
        ) : (
          status === "ready" && (
            <Link to="/login" className={pill}>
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
