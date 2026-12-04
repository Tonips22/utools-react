import { useState } from "react";
import { useNavigate } from "react-router";
import type { User } from "@supabase/supabase-js";
import { Bookmark, LogOut, Plus, ShieldUser, User as UserIcon } from "lucide-react";
import { logout, useIsAdmin } from "@/features/auth/authStore";
import { usePendingCount } from "@/features/admin/pendingCount";
import Avatar from "@/ui/Avatar";
import Button from "@/ui/Button";
import ConfirmDialog from "@/ui/ConfirmDialog";
import Menu from "@/ui/Menu";

const menuItem = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left cursor-pointer transition-colors";

// Menú de la cuenta (avatar). Solo lo descarga quien tiene sesión: ver Header.
export default function AccountMenu({ user }: { user: User }) {
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const pending = usePendingCount().data ?? 0;

  return (
    <>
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

      {/* Este componente vive dentro del <header>, con pointer-events: none, que se hereda
          también en el top layer: sin este envoltorio el diálogo no recibiría clics. */}
      <div className="pointer-events-auto">
        <ConfirmDialog
          isOpen={confirmLogout}
          onClose={() => setConfirmLogout(false)}
          onConfirm={() => void logout()}
          title="Sign out"
          message="Are you sure you want to sign out?"
          confirmText="Sign out"
          danger
        />
      </div>
    </>
  );
}
