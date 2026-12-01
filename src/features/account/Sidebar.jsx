import { NavLink, useNavigate, useLocation } from 'react-router';
import { House, LayoutDashboard, Search, ShieldUser } from "lucide-react";
import { useAuthStore, useIsAdmin } from "@/features/auth/authStore";
import Button from "@/ui/Button";
import Avatar from "@/ui/Avatar";

export default function Sidebar() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <aside className="fixed left-0 top-0 h-screen bg-bg border-r border-white/10 rounded-tr-xl rounded-br-xl p-6 flex flex-col items-center justify-between">
        
        <nav className="flex flex-col items-center gap-4">
            <Button
                onClick={() => navigate("/")}
                className={`rounded-full p-2 w-14 h-14`}
            >
                <House size={20} aria-label="Home" />
            </Button>
            <Button
                onClick={() => navigate("/")}
                className={`rounded-full p-2 w-14 h-14`}
            >
                <Search size={20} aria-label="Search" />
            </Button>
            <Button
                onClick={() => navigate("/dashboard/my-posts")}
                className={`rounded-full p-2 w-14 h-14 ${
                    location.pathname === "/dashboard/my-posts"
                        ? "bg-white text-dark"
                        : "text-white"
                }`}
            >
                <LayoutDashboard size={20} aria-label="My posts" />
            </Button>

            {isAdmin && (
                <Button
                    onClick={() => navigate("/dashboard/admin")}
                    className={`rounded-full p-2 w-14 h-14 ${
                        location.pathname === "/dashboard/admin"
                            ? "bg-white text-dark"
                            : "text-white"
                    }`}
                >
                    <ShieldUser size={20} aria-label="Admin" />
                </Button>
            )}
        </nav>

        <footer>
            {user && (
            <NavLink
                to="/dashboard/profile"
                className={({ isActive }) =>`relative block transition-transform rounded-full ${isActive ? "ring-2 ring-offset-2 ring-white/50 ring-offset-bg" : "hover:scale-110 active:scale-95"
                }`
                }
            >
                <Avatar user={user} size={56} className="w-14 h-14 border-2 border-white/20" />
            </NavLink>
            )}

        </footer>
    </aside>
  );
}
