import { Outlet } from "react-router";
import Sidebar from "./Sidebar.jsx";
import Footer from "@/layout/Footer";

// El acceso lo protege <RequireAuth> en el router.
export default function DashboardLayout() {
  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <div className="flex-1 flex flex-col ml-[104px]">
        <Outlet />
        <Footer />
      </div>
    </div>
  );
}
